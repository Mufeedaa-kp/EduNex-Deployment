
import {
  and,
  asc,
  count,
  desc,
  eq,
  gte,
  ilike,
  inArray,
  or,
  sql,
  type SQL,
} from "drizzle-orm";

import { db } from "../../config/database.js";
import { staff } from "../../db/schema/staff-schema.js";
import { StudentProfile } from "../../db/schema/student-profile.js";
import {
  departments,
  issues,
  resources,
} from "../../db/schema/others-schema.js";
import {
  classAttendance,
  classSessions,
  facultySubjects,
  subjects,
} from "../../db/schema/attendance-schema.js";
import { notifyMany } from "../../lib/notify.js";
import {
  deleteResourceFile,
  uploadResourceFile,
  type UploadedResourceFile,
} from "../../lib/cloudinary.js";

type MaterialInput = {
  title: string;
  description?: string;
  fileUrl: string;
  fileType?: string;
  visibility: "department" | "campus";
  filePublicId?: string;
  fileResourceType?: string;
  fileSize?: number;
  fileName?: string;
};

type TeacherContext = {
  id: string;
  departmentId: number;
  departmentName: string | null;
};

// Get logged-in teacher details
async function getTeacherContext(
  userId: string,
): Promise<TeacherContext> {
  const [teacher] = await db
    .select({
      id: staff.id,
      departmentId: staff.departmentId,
      departmentName: departments.name,
    })
    .from(staff)
    .leftJoin(
      departments,
      eq(staff.departmentId, departments.id),
    )
    .where(
      and(
        eq(staff.userId, userId),
        eq(staff.role, "faculty"),
        eq(staff.isActive, true),
      ),
    )
    .limit(1);

  if (!teacher) {
    throw new Error("TEACHER_NOT_FOUND");
  }

  if (teacher.departmentId === null) {
    throw new Error("TEACHER_DEPARTMENT_NOT_ASSIGNED");
  }

  return {
    id: teacher.id,
    departmentId: teacher.departmentId,
    departmentName: teacher.departmentName,
  };
}

// Dashboard overview
export async function getTeacherDashboard(userId: string) {
  const teacher = await getTeacherContext(userId);

  const [studentCount] = await db
    .select({ total: count() })
    .from(StudentProfile)
    .where(
      and(
        eq(StudentProfile.departmentId, teacher.departmentId),
        eq(StudentProfile.isDeleted, false),
      ),
    );

  const [materialCount] = await db
    .select({ total: count() })
    .from(resources)
    .where(eq(resources.departmentId, teacher.departmentId));

  const [subjectCount] = await db
    .select({ total: count() })
    .from(facultySubjects)
    .where(eq(facultySubjects.staffId, teacher.id));

  const monthStart = new Date();
  monthStart.setDate(1);
  monthStart.setHours(0, 0, 0, 0);
  const monthStartStr = monthStart.toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });

  const [sessionsThisMonth] = await db
    .select({ total: count() })
    .from(classSessions)
    .where(and(eq(classSessions.takenBy, teacher.id), gte(classSessions.sessionDate, monthStartStr)));

  const mySubjects = await db
    .select({
      subjectId: subjects.id,
      name: subjects.name,
      code: subjects.code,
      semester: subjects.semester,
      attended: sql<number>`count(*) filter (where ${classAttendance.status} in ('present','late'))`.mapWith(Number),
      total: count(classAttendance.id).mapWith(Number),
      lastSessionDate: sql<string | null>`max(${classSessions.sessionDate})`,
    })
    .from(facultySubjects)
    .innerJoin(subjects, eq(facultySubjects.subjectId, subjects.id))
    .leftJoin(classSessions, eq(classSessions.subjectId, subjects.id))
    .leftJoin(classAttendance, eq(classAttendance.sessionId, classSessions.id))
    .where(eq(facultySubjects.staffId, teacher.id))
    .groupBy(subjects.id, subjects.name, subjects.code, subjects.semester)
    .orderBy(subjects.semester, subjects.name);

  const thirtyDaysAgo = new Date();
  thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 29);
  const from = thirtyDaysAgo.toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });

  const sessionsByDay = await db
    .select({
      date: classSessions.sessionDate,
      sessions: count().mapWith(Number),
    })
    .from(classSessions)
    .where(and(eq(classSessions.takenBy, teacher.id), gte(classSessions.sessionDate, from)))
    .groupBy(classSessions.sessionDate)
    .orderBy(classSessions.sessionDate);

  const recentMaterials = await db
    .select({
      id: resources.id,
      title: resources.title,
      createdAt: resources.createdAt,
      visibility: resources.visibility,
    })
    .from(resources)
    .where(eq(resources.departmentId, teacher.departmentId))
    .orderBy(desc(resources.createdAt))
    .limit(5);

  const latestIssues = await db
    .select({
      id: issues.id,
      title: issues.title,
      status: issues.status,
      createdAt: issues.createdAt,
    })
    .from(issues)
    .where(and(eq(issues.reportedBy, userId), inArray(issues.status, ["open", "in_progress"])))
    .orderBy(desc(issues.createdAt))
    .limit(5);

  return {
    teacher,
    totalStudents: studentCount.total,
    totalMaterials: materialCount.total,
    totalSemesters: (await getTeacherClasses(userId)).length,
    totalSubjects: subjectCount.total,
    sessionsThisMonth: sessionsThisMonth.total,
    subjects: mySubjects.map((s) => ({
      subjectId: s.subjectId,
      name: s.name,
      code: s.code,
      semester: s.semester,
      attendancePercentage: s.total > 0 ? Math.round((s.attended * 1000) / s.total) / 10 : 0,
      lastSessionDate: s.lastSessionDate,
    })),
    sessionsLast30Days: sessionsByDay,
    recentMaterials,
    latestIssues,
  };
}

// My Classes
// Currently, semesters are used as classes because
// separate class and faculty-assignment tables do not exist.
export async function getTeacherClasses(userId: string) {
  const teacher = await getTeacherContext(userId);

  return db
    .selectDistinct({
      semester: StudentProfile.semester,
    })
    .from(StudentProfile)
    .where(
      and(
        eq(StudentProfile.departmentId, teacher.departmentId),
        eq(StudentProfile.isDeleted, false),
      ),
    )
    .orderBy(asc(StudentProfile.semester));
}

// My Students
export async function getTeacherStudents(
  userId: string,
  semester?: number,
  search = "",
  page = 1,
  limit = 10,
) {
  const teacher = await getTeacherContext(userId);

  const conditions: SQL[] = [
    eq(StudentProfile.departmentId, teacher.departmentId),
    eq(StudentProfile.isDeleted, false),
  ];

  if (semester !== undefined) {
    conditions.push(
      eq(StudentProfile.semester, semester),
    );
  }

  if (search.trim()) {
    const searchTerm = `%${search.trim()}%`;

    const searchCondition = or(
      ilike(StudentProfile.name, searchTerm),
      ilike(StudentProfile.admissionNumber, searchTerm),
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
        semester: StudentProfile.semester,
        phone: StudentProfile.phone,
      })
      .from(StudentProfile)
      .where(whereCondition)
      .orderBy(asc(StudentProfile.name))
      .limit(limit)
      .offset(offset),

    db
      .select({ total: count() })
      .from(StudentProfile)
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
}

// List study materials
export async function getTeacherMaterials(userId: string) {
  const teacher = await getTeacherContext(userId);

  return db
    .select({
      id: resources.id,
      title: resources.title,
      description: resources.description,
      fileUrl: resources.fileUrl,
      fileType: resources.fileType,
      filePublicId: resources.filePublicId,
      fileResourceType: resources.fileResourceType,
      fileSize: resources.fileSize,
      fileName: resources.fileName,
      visibility: resources.visibility,
      createdAt: resources.createdAt,
    })
    .from(resources)
    .where(
      eq(resources.departmentId, teacher.departmentId),
    )
    .orderBy(desc(resources.createdAt));
}

// Create study material record
export async function createTeacherMaterial(
  userId: string,
  input: MaterialInput,
) {
  const teacher = await getTeacherContext(userId);

  const [material] = await db
    .insert(resources)
    .values({
      title: input.title,
      description: input.description,
      fileUrl: input.fileUrl,
      fileType: input.fileType,
      filePublicId: input.filePublicId,
      fileResourceType: input.fileResourceType,
      fileSize: input.fileSize,
      fileName: input.fileName,
      departmentId: teacher.departmentId,
      uploadedBy: teacher.id,
      visibility: input.visibility,
    })
    .returning();

      try {
    const students = await db
      .select({ userId: StudentProfile.userId })
      .from(StudentProfile)
      .where(
        and(
          eq(StudentProfile.isDeleted, false),
          input.visibility === "department"
            ? eq(StudentProfile.departmentId, teacher.departmentId)
            : undefined,
        ),
      );

    await notifyMany(
      students.map((s) => s.userId),
      {
        title: "New study material",
        message: `"${material.title}" was added.`,
        notificationType: "resource_added",
        referenceType: "resource",
        referenceId: material.id,
      },
    );
  } catch (err) {
    console.error("Failed to send study material notification", err);
  }

  return material;

}

export function getFileExtension(fileName: string): string {
  const parts = fileName.toLowerCase().split(".");
  return parts.length > 1 ? parts[parts.length - 1] : "";
}

export async function createUploadedTeacherMaterial(
  userId: string,
  input: Omit<MaterialInput, "fileUrl" | "fileType">,
  file: UploadedResourceFile,
) {
  const stored = await uploadResourceFile(file);

  return createTeacherMaterial(userId, {
    ...input,
    fileUrl: stored.secureUrl,
    fileType: getFileExtension(file.originalname).toUpperCase(),
    filePublicId: stored.publicId,
    fileResourceType: stored.resourceType,
    fileSize: stored.bytes,
    fileName: file.originalname,
  });
}

export async function updateTeacherMaterial(
  userId: string,
  materialId: number,
  input: Partial<MaterialInput>,
) {
  const teacher = await getTeacherContext(userId);

  const [existing] = await db
    .select({
      filePublicId: resources.filePublicId,
    })
    .from(resources)
    .where(
      and(
        eq(resources.id, materialId),
        eq(resources.departmentId, teacher.departmentId),
        eq(resources.uploadedBy, teacher.id),
      ),
    )
    .limit(1);

  if (!existing) {
    throw new Error("MATERIAL_NOT_FOUND_OR_FORBIDDEN");
  }

  const values: Partial<typeof resources.$inferInsert> = {};

  if (input.title !== undefined) values.title = input.title;
  if (input.description !== undefined) values.description = input.description;
  if (input.fileUrl !== undefined) values.fileUrl = input.fileUrl;
  if (input.fileType !== undefined) values.fileType = input.fileType;
  if (input.filePublicId !== undefined) {
    values.filePublicId = input.filePublicId;
  }
  if (input.fileResourceType !== undefined) {
    values.fileResourceType = input.fileResourceType;
  }
  if (input.fileSize !== undefined) values.fileSize = input.fileSize;
  if (input.fileName !== undefined) values.fileName = input.fileName;
  if (input.visibility !== undefined) values.visibility = input.visibility;
  values.updatedAt = new Date().toISOString();

  const [updated] = await db
    .update(resources)
    .set(values)
    .where(
      and(
        eq(resources.id, materialId),
        eq(resources.departmentId, teacher.departmentId),
        eq(resources.uploadedBy, teacher.id),
      ),
    )
    .returning();

  if (
    existing.filePublicId &&
    input.filePublicId &&
    existing.filePublicId !== input.filePublicId
  ) {
    try {
      await deleteResourceFile(
        existing.filePublicId,
        input.fileResourceType ?? "image",
      );
    } catch (error) {
      console.error("Failed to delete replaced Cloudinary file", error);
    }
  }

  return updated;
}

// Delete only materials uploaded by this teacher
export async function deleteTeacherMaterial(
  userId: string,
  materialId: number,
) {
  const teacher = await getTeacherContext(userId);

  const [deleted] = await db
    .delete(resources)
    .where(
      and(
        eq(resources.id, materialId),
        eq(resources.departmentId, teacher.departmentId),
        eq(resources.uploadedBy, teacher.id),
      ),
    )
    .returning({
      id: resources.id,
      filePublicId: resources.filePublicId,
      fileResourceType: resources.fileResourceType,
    });

  if (!deleted) {
    throw new Error("MATERIAL_NOT_FOUND_OR_FORBIDDEN");
  }

  if (deleted.filePublicId) {
    try {
      await deleteResourceFile(
        deleted.filePublicId,
        deleted.fileResourceType ?? "image",
      );
    } catch (error) {
      console.error("Failed to delete Cloudinary file", error);
    }
  }

  return { id: deleted.id };
}
  
