import { eq, and, count, countDistinct, desc, ilike, or, inArray, sql } from "drizzle-orm";
import type { SQL } from "drizzle-orm";

import { db } from "../../config/database.js";
import { staff } from "../../db/schema/staff-schema.js";
import { StudentProfile } from "../../db/schema/student-profile.js";
import {
  departments,
  clubs,
  events,
  eventApprovals,
  issues,
} from "../../db/schema/others-schema.js";
import { user } from "../../db/schema/auth-schema.js";
import { coordinatorAssignments } from "../../db/schema/coordinator-schema.js";
import { classAttendance, classSessions, subjects } from "../../db/schema/attendance-schema.js";
import { notifyUser } from "../../lib/notify.js";

// departmentId is optional everywhere below:
//   a number   -> only that department (HOD)
//   undefined  -> every department (Super Admin)
// The controller decides which one applies, using resolveDepartmentScope().

// Get the active HOD account.
export const getActiveHod = async (userId: string) => {
  const [hod] = await db
    .select()
    .from(staff)
    .where(
      and(
        eq(staff.userId, userId),
        eq(staff.role, "hod"),
        eq(staff.isActive, true),
      ),
    )
    .limit(1);

  return hod ?? null;
};

// Staff record of the logged-in user, if they have one.
// A Super Admin may not be a HOD but usually still has a staff row.
export const getStaffByUserId = async (userId: string) => {
  const [row] = await db
    .select()
    .from(staff)
    .where(eq(staff.userId, userId))
    .limit(1);

  return row ?? null;
};

// Get dashboard statistics (one department, or all of them).
export const getHodDashboardStats = async (
  departmentId?: number,
) => {
  const [
    studentResult,
    staffResult,
    coordinatorResult,
    approvalResult,
  ] = await Promise.all([
    db
      .select({ total: count() })
      .from(StudentProfile)
      .where(
        and(
          eq(StudentProfile.isDeleted, false),
          departmentId !== undefined
            ? eq(StudentProfile.departmentId, departmentId)
            : undefined,
        ),
      ),

    db
      .select({ total: count() })
      .from(staff)
      .where(
        and(
          eq(staff.isActive, true),
          departmentId !== undefined
            ? eq(staff.departmentId, departmentId)
            : undefined,
        ),
      ),

    db
      .select({ total: count() })
      .from(coordinatorAssignments)
      .innerJoin(
        StudentProfile,
        eq(coordinatorAssignments.studentId, StudentProfile.id),
      )
      .innerJoin(
        clubs,
        eq(coordinatorAssignments.clubId, clubs.id),
      )
      .where(
        and(
          eq(StudentProfile.isDeleted, false),
          departmentId !== undefined
            ? eq(clubs.departmentId, departmentId)
            : undefined,
        ),
      ),

    db
      .select({ total: count() })
      .from(events)
      .innerJoin(
        clubs,
        eq(events.clubId, clubs.id),
      )
      .where(
        and(
          eq(events.status, "pending"),
          departmentId !== undefined
            ? eq(clubs.departmentId, departmentId)
            : undefined,
        ),
      ),
  ]);

  // Get the assigned department details.
  const departmentResult =
    departmentId !== undefined
      ? await db
          .select({
            id: departments.id,
            name: departments.name,
            code: departments.code,
          })
          .from(departments)
          .where(eq(departments.id, departmentId))
          .limit(1)
      : [];

  const attendanceConditions: SQL[] = [];
  if (departmentId !== undefined) {
    attendanceConditions.push(eq(subjects.departmentId, departmentId));
  }
  const attendanceWhere = attendanceConditions.length ? and(...attendanceConditions) : undefined;

  const attendanceRows = await db
    .select({
      subjectId: subjects.id,
      subjectName: subjects.name,
      semester: subjects.semester,
      attended: sql<number>`count(*) filter (where ${classAttendance.status} in ('present','late'))`.mapWith(Number),
      total: count().mapWith(Number),
    })
    .from(classAttendance)
    .innerJoin(classSessions, eq(classAttendance.sessionId, classSessions.id))
    .innerJoin(subjects, eq(classSessions.subjectId, subjects.id))
    .where(attendanceWhere)
    .groupBy(subjects.id, subjects.name, subjects.semester)
    .orderBy(subjects.semester, subjects.name);

  const attendanceBySubject = attendanceRows.map((r) => {
    const percentage = r.total > 0 ? Math.round((r.attended * 1000) / r.total) / 10 : 0;
    return {
      subjectId: r.subjectId,
      subjectName: r.subjectName,
      semester: r.semester,
      percentage,
      attended: r.attended,
      total: r.total,
    };
  });

  const lowAttendance = attendanceBySubject.filter((r) => r.total > 0 && r.percentage < 75);

  const pendingEvents = await db
    .select({
      id: events.id,
      title: events.title,
      clubName: clubs.name,
      startTime: events.startTime,
    })
    .from(events)
    .innerJoin(clubs, eq(events.clubId, clubs.id))
    .where(
      and(
        eq(events.status, "pending"),
        departmentId !== undefined ? eq(clubs.departmentId, departmentId) : undefined,
      ),
    )
    .orderBy(desc(events.createdAt))
    .limit(5);

  const latestIssues = await db
    .select({
      id: issues.id,
      title: issues.title,
      status: issues.status,
      createdAt: issues.createdAt,
    })
    .from(issues)
    .where(
      and(
        inArray(issues.status, ["open", "in_progress"]),
        departmentId !== undefined ? eq(issues.departmentId, departmentId) : undefined,
      ),
    )
    .orderBy(desc(issues.createdAt))
    .limit(5);

  return {
    department: departmentResult[0] ?? null,
    totalStudents: studentResult[0].total,
    totalStaff: staffResult[0].total,
    totalCoordinators: coordinatorResult[0].total,
    pendingApprovals: approvalResult[0].total,
    attendanceBySubject,
    lowAttendance,
    pendingEvents,
    latestIssues,
  };
};

// Get students with department filtering, search, and pagination.
export const getHodStudents = async (
  departmentId?: number,
  semester?: number,
  search?: string,
  page = 1,
  limit = 50,
) => {
  // Soft-deleted students must never show up.
  const conditions: SQL[] = [eq(StudentProfile.isDeleted, false)];

  if (departmentId !== undefined) {
    conditions.push(
      eq(StudentProfile.departmentId, departmentId),
    );
  }

  if (semester !== undefined) {
    conditions.push(
      eq(StudentProfile.semester, semester),
    );
  }

  if (search?.trim()) {
    const searchTerm = `%${search.trim()}%`;

    const searchCondition = or(
      ilike(StudentProfile.name, searchTerm),
      ilike(StudentProfile.admissionNumber, searchTerm),
      ilike(user.email, searchTerm),
    );

    if (searchCondition) {
      conditions.push(searchCondition);
    }
  }

  const whereCondition = and(...conditions);
  const offset = (page - 1) * limit;

  const [students, totalResult] = await Promise.all([
    db
      .select({
        id: StudentProfile.id,
        name: StudentProfile.name,
        admissionNumber: StudentProfile.admissionNumber,
        departmentId: StudentProfile.departmentId,
        departmentName: departments.name,
        departmentCode: departments.code,
        semester: StudentProfile.semester,
        phone: StudentProfile.phone,
        userId: StudentProfile.userId,
        email: user.email,
      })
      .from(StudentProfile)
      .innerJoin(
        departments,
        eq(StudentProfile.departmentId, departments.id),
      )
      .innerJoin(
        user,
        eq(StudentProfile.userId, user.id),
      )
      .where(whereCondition)
      .limit(limit)
      .offset(offset),

    db
      .select({ total: count() })
      .from(StudentProfile)
      .innerJoin(
        user,
        eq(StudentProfile.userId, user.id),
      )
      .where(whereCondition),
  ]);

  const total = totalResult[0].total;

  return {
    students,
    pagination: {
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    },
  };
};

// Get pending events (one department, or all of them).
export const getPendingEvents = async (
  departmentId?: number,
  search = "",
  page = 1,
  limit = 10,
) => {
  const conditions: SQL[] = [eq(events.status, "pending")];

  if (departmentId !== undefined) {
    conditions.push(eq(clubs.departmentId, departmentId));
  }

  if (search.trim()) {
    const searchTerm = `%${search.trim()}%`;

    const searchCondition = or(
      ilike(events.title, searchTerm),
      ilike(events.description, searchTerm),
      ilike(events.location, searchTerm),
      ilike(clubs.name, searchTerm),
    );

    if (searchCondition) {
      conditions.push(searchCondition);
    }
  }

  const whereCondition = and(...conditions);
  const offset = (page - 1) * limit;

  const [eventList, totalResult] = await Promise.all([
    db
      .select({
        id: events.id,
        title: events.title,
        description: events.description,
        location: events.location,
        startTime: events.startTime,
        endTime: events.endTime,
        status: events.status,
        clubId: clubs.id,
        clubName: clubs.name,
      })
      .from(events)
      .innerJoin(
        clubs,
        eq(events.clubId, clubs.id),
      )
      .where(whereCondition)
      .limit(limit)
      .offset(offset),

    db
      .select({ total: count() })
      .from(events)
      .innerJoin(
        clubs,
        eq(events.clubId, clubs.id),
      )
      .where(whereCondition),
  ]);

  const total = totalResult[0].total;

  return {
    events: eventList,
    pagination: {
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    },
  };
};

// Approve or reject a pending event as the Principal.
// departmentId undefined = Super Admin (any department).
export const reviewEvent = async (
  eventId: number,
  reviewerId: string,
  departmentId: number | undefined,
  decision: "approved" | "rejected",
  comments?: string,
) => {
  const result = await db.transaction(async (tx) => {
    const updatedEvents = await tx
      .update(events)
      .set({
        status: decision,
        updatedAt: new Date().toISOString(),
      })
      .where(
        and(
          eq(events.id, eventId),
          eq(events.status, "pending"),
          departmentId !== undefined
            ? inArray(
                events.clubId,
                tx
                  .select({ id: clubs.id })
                  .from(clubs)
                  .where(eq(clubs.departmentId, departmentId)),
              )
            : undefined,
        ),
      )
      .returning({
        id: events.id,
        title: events.title,
        requestedBy: events.requestedBy,
      });

    if (updatedEvents.length === 0) {
      throw new Error("EVENT_NOT_PENDING_OR_FORBIDDEN");
    }

    await tx.insert(eventApprovals).values({
      eventId,
      reviewerId,
      reviewerRole: "principal",
      decision,
      comments: comments || null,
      reviewedAt: new Date().toISOString(),
    });

    return updatedEvents[0];
  });

  // Notify the person who requested the event (after the save succeeded).
  // A failed notification must never fail the approval.
  try {
    if (result.requestedBy) {
      const approved = decision === "approved";

      await notifyUser(result.requestedBy, {
        title: approved ? "Event approved" : "Event rejected",
        message: approved
          ? `Your event "${result.title}" was approved.`
          : `Your event "${result.title}" was rejected.${comments ? ` Reason: ${comments}` : ""}`,
        notificationType: approved ? "event_approved" : "event_rejected",
        referenceType: "event",
        referenceId: result.id,
      });
    }
  } catch (err) {
    console.error("Failed to send event review notification", err);
  }

  return {
    id: eventId,
    status: decision,
  };
};