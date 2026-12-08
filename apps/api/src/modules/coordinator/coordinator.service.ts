
import { and, count, desc, eq, ilike, inArray, sql } from "drizzle-orm";

import { db } from "../../config/database.js";
import { StudentProfile } from "../../db/schema/student-profile.js";
import { coordinatorAssignments } from "../../db/schema/coordinator-schema.js";
import { clubMemberships, clubs, events } from "../../db/schema/others-schema.js";

export const getCoordinatorStatus = async (
  userId: string,
  search = "",
  page = 1,
  limit = 10,
) => {
  const [student] = await db
    .select({
      id: StudentProfile.id,
    })
    .from(StudentProfile)
    .where(and(
      eq(StudentProfile.userId, userId),
      eq(StudentProfile.isDeleted, false),
    ))
    .limit(1);

  if (!student) {
    return {
      isCoordinator: false,
      assignments: [],
      pagination: {
        page,
        limit,
        total: 0,
        totalPages: 0,
      },
    };
  }

  const conditions = [
    eq(coordinatorAssignments.studentId, student.id),
  ];

  if (search) {
    conditions.push(
      ilike(clubs.name, `%${search}%`),
    );
  }

  const whereCondition = and(...conditions);

  const [assignments, totalResult] = await Promise.all([
    db
      .select({
        id: coordinatorAssignments.id,
        studentId: coordinatorAssignments.studentId,
        clubId: coordinatorAssignments.clubId,
        clubName: clubs.name,
        clubDescription: clubs.description,
        appointedBy: coordinatorAssignments.appointedBy,
        createdAt: coordinatorAssignments.createdAt,
      })
      .from(coordinatorAssignments)
      .innerJoin(
        clubs,
        eq(coordinatorAssignments.clubId, clubs.id),
      )
      .where(whereCondition)
      .orderBy(desc(coordinatorAssignments.createdAt))
      .limit(limit)
      .offset((page - 1) * limit),

    db
      .select({
        total: count(),
      })
      .from(coordinatorAssignments)
      .innerJoin(
        clubs,
        eq(coordinatorAssignments.clubId, clubs.id),
      )
      .where(whereCondition),
  ]);

  const total = totalResult[0]?.total ?? 0;

  return {
    isCoordinator: total > 0,
    assignments,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    },
  };
};

export const getCoordinatorDashboard = async (userId: string) => {
  const [student] = await db
    .select({ id: StudentProfile.id })
    .from(StudentProfile)
    .where(and(eq(StudentProfile.userId, userId), eq(StudentProfile.isDeleted, false)))
    .limit(1);

  if (!student) {
    return {
      clubs: [],
      selectedClubId: null,
      stats: { pendingMembershipRequests: 0, pendingEventRequests: 0, memberCount: 0 },
      membersJoinedPerMonth: [],
      upcomingEvents: [],
      eventsByStatus: [],
    };
  }

  const coordinatedClubs = await db
    .select({ id: clubs.id, name: clubs.name })
    .from(coordinatorAssignments)
    .innerJoin(clubs, eq(coordinatorAssignments.clubId, clubs.id))
    .where(eq(coordinatorAssignments.studentId, student.id))
    .orderBy(clubs.name);

  const clubIds = coordinatedClubs.map((c) => c.id);
  if (clubIds.length === 0) {
    return {
      clubs: [],
      selectedClubId: null,
      stats: { pendingMembershipRequests: 0, pendingEventRequests: 0, memberCount: 0 },
      membersJoinedPerMonth: [],
      upcomingEvents: [],
      eventsByStatus: [],
    };
  }

  const [pendingMembers] = await db
    .select({ total: count() })
    .from(clubMemberships)
    .where(and(inArray(clubMemberships.clubId, clubIds), eq(clubMemberships.status, "pending")));

  const [memberCount] = await db
    .select({ total: count() })
    .from(clubMemberships)
    .where(and(inArray(clubMemberships.clubId, clubIds), eq(clubMemberships.status, "approved")));

  const [pendingEvents] = await db
    .select({ total: count() })
    .from(events)
    .where(and(inArray(events.clubId, clubIds), eq(events.status, "pending")));

  const membersJoinedPerMonth = await db
    .select({
      month: sql<string>`to_char(date_trunc('month', ${clubMemberships.requestedAt}), 'YYYY-MM')`,
      members: count().mapWith(Number),
    })
    .from(clubMemberships)
    .where(and(inArray(clubMemberships.clubId, clubIds), eq(clubMemberships.status, "approved")))
    .groupBy(sql`date_trunc('month', ${clubMemberships.requestedAt})`)
    .orderBy(sql`date_trunc('month', ${clubMemberships.requestedAt})`)
    .limit(12);

  const upcomingEvents = await db
    .select({
      id: events.id,
      title: events.title,
      status: events.status,
      startTime: events.startTime,
      clubName: clubs.name,
    })
    .from(events)
    .innerJoin(clubs, eq(events.clubId, clubs.id))
    .where(and(inArray(events.clubId, clubIds), inArray(events.status, ["approved", "pending", "published"])))
    .orderBy(events.startTime)
    .limit(6);

  const eventsByStatusRows = await db
    .select({ status: events.status, value: count().mapWith(Number) })
    .from(events)
    .where(inArray(events.clubId, clubIds))
    .groupBy(events.status);

  return {
    clubs: coordinatedClubs,
    selectedClubId: clubIds[0],
    stats: {
      pendingMembershipRequests: pendingMembers.total,
      pendingEventRequests: pendingEvents.total,
      memberCount: memberCount.total,
    },
    membersJoinedPerMonth,
    upcomingEvents,
    eventsByStatus: eventsByStatusRows.map((r) => ({ name: r.status, value: r.value })),
  };
};
