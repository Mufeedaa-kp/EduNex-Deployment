

import { and, count, desc, eq, inArray, sql } from "drizzle-orm";
import { db } from "../../config/database.js";
import { auth } from "../../auth.js";
import { user } from "../../db/schema/auth-schema.js";
import { staff } from "../../db/schema/staff-schema.js";
import type { CreateHodInput } from "../hod/hod.validation.js";
import { departments, events, issues } from "../../db/schema/others-schema.js";
import { roles, userRoles } from "../../db/schema/rbac-schema.js";
import { randomBytes } from "node:crypto";
import type { CreateStaffInput } from "../staff/staff.validation.js";
import type { CreateManagedStudentInput } from "../students/student.validation.js";
import { StudentProfile } from "../../db/schema/student-profile.js";


export const getStaffProfile = async (userId: string) => {
  const [profile] = await db
    .select()
    .from(staff)
    .where(and(eq(staff.userId, userId), eq(staff.isActive, true)))
    .limit(1);

  return profile ?? null;
};

export class StaffCreationError extends Error {
  constructor(
    message: string,
    public readonly statusCode: number,
  ) {
    super(message);
    this.name = "StaffCreationError";
  }
}


export const createStaffAccount = async (
  input: CreateStaffInput,
  createdBy: string,
) => {
  const [existingUser] = await db
    .select({ id: user.id })
    .from(user)
    .where(eq(user.email, input.email))
    .limit(1);
  if (existingUser) {
    throw new StaffCreationError("Email is already registered.", 409);
  }

  const [existingStaff] = await db
    .select({ id: staff.id })
    .from(staff)
    .where(eq(staff.employeeId, input.employeeId))
    .limit(1);
  if (existingStaff) {
    throw new StaffCreationError("Employee ID is already registered.", 409);
  }

  const [department] = await db
    .select({ id: departments.id })
    .from(departments)
    .where(eq(departments.id, input.departmentId))
    .limit(1);
  if (!department) {
    throw new StaffCreationError("Selected department was not found.", 400);
  }

  const temporaryPassword = randomBytes(32).toString("base64url");
  let createdUser: { id: string; name: string; email: string } | undefined;

  try {
    
    const result = await auth.api.signUpEmail({
      body: {
        name: input.name,
        email: input.email,
        password: temporaryPassword,
      },
    });

    if (!result.user) {
      throw new Error("Unable to create the staff login account.");
    }
    createdUser = result.user;

    await db.transaction(async (tx) => {
      await tx.insert(staff).values({
        id: crypto.randomUUID(),
        userId: createdUser!.id,
        employeeId: input.employeeId,
        role: input.role,
        departmentId: input.departmentId,
        designation: input.designation,
        phone: input.phone || null,
        isActive: true,
      });

      const [staffRole] = await tx
        .select({ id: roles.id })
        .from(roles)
        .where(eq(roles.slug, input.role))
        .limit(1);
      if (!staffRole) {
        throw new Error(`${input.role.toUpperCase()} role is missing. Run the RBAC seed script.`);
      }

      await tx
        .insert(userRoles)
        .values({
          userId: createdUser!.id,
          roleId: staffRole.id,
          assignedBy: createdBy,
        })
        .onConflictDoNothing();

      const [studentRole] = await tx
        .select({ id: roles.id })
        .from(roles)
        .where(eq(roles.slug, "student"))
        .limit(1);
      if (studentRole) {
        await tx
          .delete(userRoles)
          .where(
            and(
              eq(userRoles.userId, createdUser!.id),
              eq(userRoles.roleId, studentRole.id),
            ),
          );
      }

      await tx
        .update(user)
        .set({ role: input.role })
        .where(eq(user.id, createdUser!.id));
    });

    
    await auth.api.requestPasswordReset({
      body: {
        email: createdUser.email,
        redirectTo: `${process.env.WEB_URL || "http://localhost:3000"}/resetPassword`,
      },
    });
  } catch (error) {
    if (createdUser) {
      
      try {
        await db.delete(user).where(eq(user.id, createdUser.id));
      } catch {
   
      }
    }

    const dbError = error as { code?: string; constraint?: string };
    if (dbError.code === "23505") {
      if (dbError.constraint?.includes("employee")) {
        throw new StaffCreationError("Employee ID is already registered.", 409);
      }
      if (dbError.constraint?.includes("email")) {
        throw new StaffCreationError("Email is already registered.", 409);
      }
    }

    if (error instanceof StaffCreationError) throw error;
    throw new StaffCreationError(
      "Unable to create the staff account or send its password setup email.",
      502,
    );
  }

  return {
    id: createdUser!.id,
    name: createdUser!.name,
    email: createdUser!.email,
    employeeId: input.employeeId,
    role: input.role,
    departmentId: input.departmentId,
    designation: input.designation,
    phone: input.phone || null,
  };
};


export const createHod = async (
  input: CreateHodInput,
  createdBy: string,
) => {
  const created = await createStaffAccount(
    {
      ...input,
      role: "hod",
      departmentId: Number(input.departmentId),
    },
    createdBy,
  );

  return { ...created, departmentId: input.departmentId, role: "hod" as const };
};

export const createStudentAccount = async (
  input: CreateManagedStudentInput,
) => {
  const [existingAccount] = await db
    .select({ id: user.id })
    .from(user)
    .where(eq(user.email, input.email))
    .limit(1);
  if (existingAccount) {
    throw new StaffCreationError("Email is already registered.", 409);
  }

  const [existingAdmission] = await db
    .select({ id: StudentProfile.id })
    .from(StudentProfile)
    .where(eq(StudentProfile.admissionNumber, input.admissionNumber))
    .limit(1);
  if (existingAdmission) {
    throw new StaffCreationError("Admission number is already registered.", 409);
  }

  const [department] = await db
    .select({ id: departments.id })
    .from(departments)
    .where(eq(departments.id, input.departmentId))
    .limit(1);
  if (!department) {
    throw new StaffCreationError("Selected department was not found.", 400);
  }

  let createdUser: { id: string; name: string; email: string } | undefined;
  let createdProfileId: number | undefined;
  try {
  
    const result = await auth.api.signUpEmail({
      body: {
        name: input.name,
        email: input.email,
        password: randomBytes(32).toString("base64url"),
      },
    });
    if (!result.user) throw new Error("Unable to create the student login account.");
    createdUser = result.user;

    const [createdProfile] = await db.insert(StudentProfile).values({
      userId: createdUser.id,
      name: input.name,
      admissionNumber: input.admissionNumber,
      departmentId: input.departmentId,
      semester: input.semester,
      phone: input.phone || null,
    }).returning({ id: StudentProfile.id });
    createdProfileId = createdProfile?.id;

    
    await auth.api.requestPasswordReset({
      body: {
        email: createdUser.email,
        redirectTo: `${process.env.WEB_URL || "http://localhost:3000"}/resetPassword`,
      },
    });
  } catch (error) {
    if (createdUser) {
      try {
        await db.delete(user).where(eq(user.id, createdUser.id));
      } catch {
        
      }
    }

    const dbError = error as { code?: string; constraint?: string };
    if (dbError.code === "23505") {
      if (dbError.constraint?.toLowerCase().includes("admission")) {
        throw new StaffCreationError("Admission number is already registered.", 409);
      }
      if (dbError.constraint?.toLowerCase().includes("email")) {
        throw new StaffCreationError("Email is already registered.", 409);
      }
    }
    if (error instanceof StaffCreationError) throw error;
    throw new StaffCreationError(
      "Unable to create the student account or send its password setup email.",
      502,
    );
  }

  return {
    id: createdProfileId!,
    name: createdUser!.name,
    email: createdUser!.email,
    admissionNumber: input.admissionNumber,
    departmentId: input.departmentId,
    semester: input.semester,
    phone: input.phone || null,
  };
};

export const getDepartments = async () => {
  return await db
    .select({
      id: departments.id,
      name: departments.name,
      code: departments.code,
    })
    .from(departments)
    .orderBy(departments.name);
};

export const getPrincipalDashboardOverview = async (userId: string) => {
  const profile = await getStaffProfile(userId);

  const [studentCount] = await db
    .select({ total: count() })
    .from(StudentProfile)
    .where(eq(StudentProfile.isDeleted, false));

  const [facultyCount] = await db
    .select({ total: count() })
    .from(staff)
    .where(and(eq(staff.isActive, true), inArray(staff.role, ["faculty", "hod"])));

  const [departmentCount] = await db
    .select({ total: count() })
    .from(departments);

  const [pendingApprovalsCount] = await db
    .select({ total: count() })
    .from(events)
    .where(eq(events.status, "pending"));

  const studentsByDept = await db
    .select({
      departmentId: departments.id,
      departmentName: departments.name,
      students: count(StudentProfile.id),
    })
    .from(departments)
    .leftJoin(
      StudentProfile,
      and(
        eq(StudentProfile.departmentId, departments.id),
        eq(StudentProfile.isDeleted, false),
      ),
    )
    .groupBy(departments.id, departments.name)
    .orderBy(departments.name);

  const facultyByDept = await db
    .select({
      departmentId: departments.id,
      departmentName: departments.name,
      faculty: count(staff.id),
    })
    .from(departments)
    .leftJoin(
      staff,
      and(
        eq(staff.departmentId, departments.id),
        eq(staff.isActive, true),
        inArray(staff.role, ["faculty", "hod"]),
      ),
    )
    .groupBy(departments.id, departments.name)
    .orderBy(departments.name);

  const hodByDept = await db
    .select({
      departmentId: departments.id,
      hodName: user.name,
    })
    .from(departments)
    .leftJoin(
      staff,
      and(
        eq(staff.departmentId, departments.id),
        eq(staff.isActive, true),
        eq(staff.role, "hod"),
      ),
    )
    .leftJoin(user, eq(staff.userId, user.id));

  const hodMap = new Map<number, string>();
                            for (const row of hodByDept) {
    if (row.hodName && !hodMap.has(row.departmentId)) {
      hodMap.set(row.departmentId, row.hodName);
    }
  }

  const facultyMap = new Map(facultyByDept.map((r) => [r.departmentId, r.faculty]));
  const studentMap = new Map(studentsByDept.map((r) => [r.departmentId, r.students]));

  const departmentSummaries = studentsByDept.map((d) => ({
    departmentId: d.departmentId,
    departmentName: d.departmentName,
    hodName: hodMap.get(d.departmentId) ?? null,
    facultyCount: facultyMap.get(d.departmentId) ?? 0,
    studentCount: studentMap.get(d.departmentId) ?? 0,
  }));

  const pendingEvents = await db
    .select({
      id: events.id,
      title: events.title,
      createdAt: events.createdAt,
    })
    .from(events)
    .where(eq(events.status, "pending"))
    .orderBy(desc(events.createdAt))
    .limit(5);

  const openIssues = await db
    .select({
      id: issues.id,
      title: issues.title,
      createdAt: issues.createdAt,
    })
    .from(issues)
    .where(inArray(issues.status, ["open", "in_progress"]))
    .orderBy(desc(issues.createdAt))
    .limit(5);

  const facultyOverview = await db
    .select({
      id: staff.id,
      name: user.name,
      departmentName: departments.name,
      designation: staff.designation,
      role: staff.role,
    })
    .from(staff)
    .innerJoin(user, eq(staff.userId, user.id))
    .leftJoin(departments, eq(staff.departmentId, departments.id))
    .where(and(eq(staff.isActive, true), inArray(staff.role, ["faculty", "hod"])))
    .orderBy(user.name)
    .limit(8);

  return {
    staffId: profile?.id ?? null,
    employeeId: profile?.employeeId ?? null,
    role: profile?.role ?? "super-admin",
    designation: profile?.designation ?? "Super Admin",
    stats: {
      totalStudents: studentCount.total,
      totalFaculty: facultyCount.total,
      totalDepartments: departmentCount.total,
      pendingApprovals: pendingApprovalsCount.total,
    },
    studentsPerDepartment: departmentSummaries.map((d) => ({
      name: d.departmentName,
      students: d.studentCount,
    })),
    facultyByDepartment: departmentSummaries.map((d) => ({
      name: d.departmentName,
      value: d.facultyCount,
    })),
    departmentSummaries,
    needsAttention: {
      pendingEventApprovals: pendingEvents.map((e) => ({
        id: e.id,
        title: e.title,
        createdAt: e.createdAt,
      })),
      openIssues: openIssues.map((i) => ({
        id: i.id,
        title: i.title,
        createdAt: i.createdAt,
      })),
    },
    facultyOverview: facultyOverview.map((f) => ({
      id: f.id,
      name: f.name,
      departmentName: f.departmentName,
      designation: f.designation,
      role: f.role,
    })),
  };
};
