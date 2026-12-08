import {
  and,
  asc,
  count,
  desc,
  eq,
  ilike,
  inArray,
  isNull,
  ne,
  notInArray,
  or,
  sql,
} from "drizzle-orm";

import { db } from "../../config/database.js";
import { user } from "../../db/schema/auth-schema.js";
import { issues, issueResponses } from "../../db/schema/others-schema.js";
import { roles, userRoles } from "../../db/schema/rbac-schema.js";
import { staff } from "../../db/schema/staff-schema.js";
import { StudentProfile } from "../../db/schema/student-profile.js";
import { notifyUser } from "../../lib/notify.js";
import { can, loadAccess, SUPER_ADMIN_SLUG } from "../rbac/rbac.access.js";

import type {
  AddIssueResponseParams,
  CreateIssueParams,
  EscalateIssueParams,
  IssueBox,
  IssueDetail,
  IssueListItem,
  IssuePriority,
  IssueRecipientsResult,
  IssueResponseItem,
  IssueStatus,
  ListIssuesParams,
  ListIssuesResult,
  ReopenIssueParams,
  ResolveIssueParams,
  TransferIssueParams,
  WithdrawIssueParams,
} from "./issues.types.js";

type IssueRow = typeof issues.$inferSelect;
type IssueResponseRow = typeof issueResponses.$inferSelect;

const CLOSED_STATUSES: IssueStatus[] = ["resolved", "rejected", "withdrawn"];
const REOPEN_WINDOW_MS = 7 * 24 * 60 * 60 * 1000;
const ESCALATE_WINDOW_MS = 3 * 24 * 60 * 60 * 1000;

const fail = (code: string): never => {
  throw new Error(code);
};

const safeNotify = async (
  userId: string | null | undefined,
  payload: Parameters<typeof notifyUser>[1],
): Promise<void> => {
  if (!userId) return;
  try {
    await notifyUser(userId, payload);
  } catch (error) {
    console.error("[issues] notification failed", error);
  }
};

const hasSenderProfile = async (userId: string): Promise<boolean> => {
  const [staffRow] = await db
    .select({ userId: staff.userId })
    .from(staff)
    .where(and(eq(staff.userId, userId), eq(staff.isActive, true)))
    .limit(1);
  if (staffRow) return true;

  const [studentRow] = await db
    .select({ userId: StudentProfile.userId })
    .from(StudentProfile)
    .where(
      and(
        eq(StudentProfile.userId, userId),
        eq(StudentProfile.isDeleted, false),
      ),
    )
    .limit(1);
  return !!studentRow;
};

const getNameMap = async (
  ids: Array<string | null | undefined>,
): Promise<Map<string, string>> => {
  const uniqueIds = [...new Set(ids.filter((id): id is string => !!id))];
  if (uniqueIds.length === 0) return new Map();
  const rows = await db
    .select({ id: user.id, name: user.name })
    .from(user)
    .where(inArray(user.id, uniqueIds));
  return new Map(rows.map((row) => [row.id, row.name]));
};

const getSenderDepartmentId = async (userId: string): Promise<number | null> => {
  const [staffRow] = await db
    .select({ departmentId: staff.departmentId })
    .from(staff)
    .where(and(eq(staff.userId, userId), eq(staff.isActive, true)))
    .limit(1);
  if (staffRow?.departmentId != null) return staffRow.departmentId;

  const [studentRow] = await db
    .select({ departmentId: StudentProfile.departmentId })
    .from(StudentProfile)
    .where(
      and(
        eq(StudentProfile.userId, userId),
        eq(StudentProfile.isDeleted, false),
      ),
    )
    .limit(1);
  return studentRow?.departmentId ?? null;
};

const getAllowedRecipients = async (
  userId: string,
  departmentId: number | null,
): Promise<IssueRecipientsResult> => {
  const groups: IssueRecipientsResult = { hod: [], faculty: [], principal: [] };

  if (departmentId != null) {
    const staffRows = await db
      .select({ id: user.id, name: user.name, role: staff.role })
      .from(staff)
      .innerJoin(user, eq(staff.userId, user.id))
      .where(and(eq(staff.isActive, true), eq(staff.departmentId, departmentId)));

    for (const row of staffRows) {
      if (row.id === userId) continue;
      if (row.role !== "hod" && row.role !== "faculty") continue;
      groups[row.role].push({ id: row.id, name: row.name, role: row.role });
    }
  }

  const principalRows = await db
    .select({ id: user.id, name: user.name })
    .from(userRoles)
    .innerJoin(roles, eq(userRoles.roleId, roles.id))
    .innerJoin(user, eq(userRoles.userId, user.id))
    .innerJoin(staff, eq(staff.userId, userRoles.userId))
    .where(and(eq(staff.isActive, true), eq(roles.slug, SUPER_ADMIN_SLUG)));

  const seen = new Set<string>();
  for (const row of principalRows) {
    if (row.id === userId || seen.has(row.id)) continue;
    seen.add(row.id);
    groups.principal.push({ id: row.id, name: row.name, role: "principal" });
  }
  return groups;
};

const getPrincipalCreateRecipients = async (
  userId: string,
): Promise<IssueRecipientsResult> => {
  const groups: IssueRecipientsResult = { hod: [], faculty: [], principal: [] };
  const hodRows = await db
    .select({ id: user.id, name: user.name })
    .from(staff)
    .innerJoin(user, eq(staff.userId, user.id))
    .where(and(eq(staff.isActive, true), eq(staff.role, "hod")));
  for (const row of hodRows) {
    if (row.id === userId) continue;
    groups.hod.push({ id: row.id, name: row.name, role: "hod" });
  }
  return groups;
};

const findAllowedRecipient = (groups: IssueRecipientsResult, recipientId: string) =>
  [...groups.hod, ...groups.faculty, ...groups.principal].find(
    (recipient) => recipient.id === recipientId,
  );

const isParticipant = (row: IssueRow, userId: string) =>
  row.reportedBy === userId || row.assignedTo === userId;

const getLastReadAt = (row: IssueRow, userId: string): string | null => {
  if (row.reportedBy === userId) return row.senderLastReadAt;
  if (row.assignedTo === userId) return row.recipientLastReadAt;
  return null;
};

const getLatestActivityAt = async (issueId: number, createdAt: string): Promise<string> => {
  const [latest] = await db
    .select({ createdAt: issueResponses.createdAt })
    .from(issueResponses)
    .where(eq(issueResponses.issueId, issueId))
    .orderBy(desc(issueResponses.createdAt))
    .limit(1);
  return latest?.createdAt ?? createdAt;
};

const getLatestOtherActivityAt = async (
  issueId: number,
  viewerId: string,
  createdAt: string,
): Promise<string | null> => {
  const [latest] = await db
    .select({ createdAt: issueResponses.createdAt })
    .from(issueResponses)
    .where(and(eq(issueResponses.issueId, issueId), ne(issueResponses.authorId, viewerId)))
    .orderBy(desc(issueResponses.createdAt))
    .limit(1);
  return latest?.createdAt ?? null;
};

const computeHasUnread = async (row: IssueRow, viewerId: string): Promise<boolean> => {
  if (!isParticipant(row, viewerId)) return false;
  const latestOther = await getLatestOtherActivityAt(row.id, viewerId, row.createdAt);
  if (!latestOther) return false;
  const lastReadAt = getLastReadAt(row, viewerId);
  if (!lastReadAt) return true;
  return new Date(latestOther).getTime() > new Date(lastReadAt).getTime();
};

const buildListItem = async (
  row: IssueRow,
  viewerId: string,
  names: Map<string, string>,
  assigneeActive?: boolean | null,
): Promise<IssueListItem> => {
  const sender = row.reportedBy === viewerId;
  const recipient = row.assignedTo === viewerId;
  const participant = sender || recipient;
  const counterpartyId = sender ? row.assignedTo : row.reportedBy;
  const hasUnread = await computeHasUnread(row, viewerId);
  const unassigned = row.assignedTo == null || assigneeActive === false;

  return {
    id: row.id,
    title: row.title,
    description: row.description,
    category: row.category,
    priority: (row.priority as IssuePriority) ?? "normal",
    status: row.status as IssueStatus,
    reportedBy: row.reportedBy,
    assignedTo: row.assignedTo,
    departmentId: row.departmentId,
    counterpartyName: counterpartyId ? names.get(counterpartyId) ?? null : null,
    senderName: names.get(row.reportedBy) ?? null,
    recipientName: row.assignedTo ? names.get(row.assignedTo) ?? null : null,
    isSender: sender,
    isRecipient: recipient,
    isParticipant: participant,
    hasUnread,
    unassigned,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    resolvedAt: row.resolvedAt,
  };
};

const canReopen = (row: IssueRow): boolean =>
  (row.status === "resolved" || row.status === "rejected") &&
  !!row.resolvedAt &&
  Date.now() - new Date(row.resolvedAt).getTime() <= REOPEN_WINDOW_MS;

const canEscalate = async (row: IssueRow): Promise<boolean> => {
  if (row.status !== "open" && row.status !== "in_progress") return false;
  const [lastRecipientMsg] = await db
    .select({ createdAt: issueResponses.createdAt })
    .from(issueResponses)
    .where(
      and(
        eq(issueResponses.issueId, row.id),
        eq(issueResponses.authorId, row.assignedTo ?? ""),
        eq(issueResponses.kind, "message"),
      ),
    )
    .orderBy(desc(issueResponses.createdAt))
    .limit(1);
  const last = lastRecipientMsg?.createdAt ?? row.createdAt;
  return Date.now() - new Date(last).getTime() >= ESCALATE_WINDOW_MS;
};

const buildDetail = async (
  row: IssueRow,
  viewerId: string,
  names: Map<string, string>,
  assigneeActive?: boolean | null,
): Promise<IssueDetail> => {
  const base = await buildListItem(row, viewerId, names, assigneeActive);
  const isSender = row.reportedBy === viewerId;
  const isRecipient = row.assignedTo === viewerId;
  return {
    ...base,
    resolvedBy: row.resolvedBy,
    canWithdraw: isSender && (row.status === "open" || row.status === "in_progress"),
    canReopen: isSender && canReopen(row),
    canTransfer: isRecipient && (row.status === "open" || row.status === "in_progress"),
    canEscalate: isSender && (await canEscalate(row)),
  };
};

const buildResponseItem = (
  row: IssueResponseRow,
  names: Map<string, string>,
  viewerId: string,
): IssueResponseItem => ({
  id: row.id,
  issueId: row.issueId,
  authorId: row.authorId,
  authorName: names.get(row.authorId) ?? null,
  body: row.body,
  kind: (row.kind as IssueResponseItem["kind"]) ?? "message",
  createdAt: row.createdAt,
  isMine: row.authorId === viewerId,
});

const assertParticipant = (row: IssueRow, viewerId: string) => {
  if (!isParticipant(row, viewerId)) fail("ISSUE_NOT_FOUND");
};

const markRead = async (row: IssueRow, viewerId: string): Promise<void> => {
  if (row.reportedBy === viewerId) {
    await db
      .update(issues)
      .set({ senderLastReadAt: new Date().toISOString() })
      .where(eq(issues.id, row.id));
  } else if (row.assignedTo === viewerId) {
    await db
      .update(issues)
      .set({ recipientLastReadAt: new Date().toISOString() })
      .where(eq(issues.id, row.id));
  }
};

const loadIssue = async (issueId: number): Promise<IssueRow> => {
  const [row] = await db.select().from(issues).where(eq(issues.id, issueId)).limit(1);
  if (!row) fail("ISSUE_NOT_FOUND");
  return row;
};

const canViewDepartment = (access: Awaited<ReturnType<typeof loadAccess>>) =>
  !!access && can(access, "issue", "view_department");
const canViewAll = (access: Awaited<ReturnType<typeof loadAccess>>) =>
  !!access && can(access, "issue", "view_all");

const getAssigneeActiveMap = async (
  ids: Array<string | null | undefined>,
): Promise<Map<string, boolean>> => {
  const uniqueIds = [...new Set(ids.filter((id): id is string => !!id))];
  if (uniqueIds.length === 0) return new Map();
  const rows = await db
    .select({ userId: staff.userId, isActive: staff.isActive })
    .from(staff)
    .where(inArray(staff.userId, uniqueIds));
  return new Map(rows.map((r) => [r.userId, r.isActive]));
};

const loadVisibleIssue = async (
  issueId: number,
  viewerId: string,
): Promise<{ row: IssueRow; readOnly: boolean }> => {
  const row = await loadIssue(issueId);
  if (isParticipant(row, viewerId)) return { row, readOnly: false };

  const access = await loadAccess(viewerId);
  if (!access) fail("UNAUTHORIZED");

  if (canViewAll(access)) return { row, readOnly: true };

  if (canViewDepartment(access)) {
    const deptId = await getSenderDepartmentId(viewerId);
    if (deptId != null && row.departmentId === deptId) return { row, readOnly: true };
  }

  return fail("ISSUE_NOT_FOUND");
};

const loadIssueDetail = async (issueId: number, viewerId: string): Promise<IssueDetail> => {
  const { row } = await loadVisibleIssue(issueId, viewerId);
  const names = await getNameMap([row.reportedBy, row.assignedTo, row.resolvedBy]);
  const activeMap = await getAssigneeActiveMap([row.assignedTo]);
  return buildDetail(row, viewerId, names, row.assignedTo ? activeMap.get(row.assignedTo) : undefined);
};

const insertSystemMessage = async (
  tx: any,
  issueId: number,
  actorId: string,
  body: string,
  createdAt: string,
) => {
  await tx.insert(issueResponses).values({
    issueId,
    authorId: actorId,
    body,
    kind: "system",
    createdAt,
  });
};

export const getIssueRecipients = async (userId: string): Promise<IssueRecipientsResult> => {
  const access = await loadAccess(userId);
  if (!access) fail("UNAUTHORIZED");
  if (access!.isSuperAdmin) return getPrincipalCreateRecipients(userId);
  const departmentId = await getSenderDepartmentId(userId);
  return getAllowedRecipients(userId, departmentId);
};

export const createIssue = async ({
  viewerId,
  title,
  description,
  category,
  priority,
  recipientId,
}: CreateIssueParams): Promise<IssueDetail> => {
  const access = await loadAccess(viewerId);
  if (!access) fail("UNAUTHORIZED");
  const a = access!;

  const isSuper = a.isSuperAdmin;
  if (!isSuper && !(await hasSenderProfile(viewerId))) {
    fail("ISSUE_SENDER_NOT_ALLOWED");
  }

  let groups: IssueRecipientsResult;
  let departmentId: number | null = null;
  if (isSuper) {
    groups = await getPrincipalCreateRecipients(viewerId);
  } else {
    departmentId = await getSenderDepartmentId(viewerId);
    groups = await getAllowedRecipients(viewerId, departmentId);
  }

  if (!findAllowedRecipient(groups, recipientId)) {
    fail("ISSUE_RECIPIENT_INVALID");
  }

  const [created] = await db
    .insert(issues)
    .values({
      title,
      description,
      category,
      priority: priority ?? "normal",
      status: "open",
      reportedBy: viewerId,
      assignedTo: recipientId,
      departmentId,
    })
    .returning();

  await safeNotify(recipientId, {
    title: "New issue assigned to you",
    message: `A new issue was raised: ${created.title}`,
    notificationType: "issue_created",
    referenceType: "issue",
    referenceId: created.id,
  });

  return loadIssueDetail(created.id, viewerId);
};

export const listIssues = async ({
  viewerId,
  box,
  status,
  search,
  page,
  limit,
}: ListIssuesParams): Promise<ListIssuesResult> => {
  const access = await loadAccess(viewerId);
  if (!access) fail("UNAUTHORIZED");
  const a = access!;

  const canCreate = can(a, "issue", "create");
  const canRespond = can(a, "issue", "respond");
  const deptView = canViewDepartment(a);
  const allView = canViewAll(a);

  let effectiveBox: IssueBox = box;
  if (box === "department" && !deptView) fail("ISSUE_NOT_FOUND");
  if (box === "all" && !allView) fail("ISSUE_NOT_FOUND");
  if (box === "sent" && !canCreate && !a.isSuperAdmin) effectiveBox = "received";
  if (box === "received" && !canRespond && !deptView && !allView) effectiveBox = "sent";

  const conditions: any[] = [];

  if (effectiveBox === "sent") {
    conditions.push(eq(issues.reportedBy, viewerId));
  } else if (effectiveBox === "received") {
    conditions.push(eq(issues.assignedTo, viewerId));
  } else if (effectiveBox === "department") {
    const deptId = await getSenderDepartmentId(viewerId);
    if (deptId == null) fail("ISSUE_NOT_FOUND");
    conditions.push(eq(issues.departmentId, deptId as number));
  } else if (effectiveBox === "all") {
    // all issues; optionally include unassigned/assignee-inactive - all means all
  }

  if (status) conditions.push(eq(issues.status, status));
  if (search) {
    const pattern = `%${search}%`;
    conditions.push(or(ilike(issues.title, pattern), ilike(issues.description, pattern))!);
  }

  const where = conditions.length > 0 ? and(...conditions) : undefined;
  const offset = (page - 1) * limit;

  const [rows, totalResult] = await Promise.all([
    db.select().from(issues).where(where).orderBy(desc(issues.createdAt)).limit(limit).offset(offset),
    db.select({ total: count() }).from(issues).where(where),
  ]);

  const names = await getNameMap(rows.flatMap((row) => [row.reportedBy, row.assignedTo, row.resolvedBy]));
  const activeMap = await getAssigneeActiveMap(rows.map((r) => r.assignedTo));
  const total = totalResult[0]?.total ?? 0;

  const items = await Promise.all(
    rows.map((row) => buildListItem(row, viewerId, names, row.assignedTo ? activeMap.get(row.assignedTo) : undefined)),
  );

  return {
    issues: items,
    pagination: { total, page, limit, totalPages: Math.ceil(total / limit) },
  };
};

export const getIssueById = async (
  issueId: number,
  viewerId: string,
): Promise<{ issue: IssueDetail; responses: IssueResponseItem[] }> => {
  const { row } = await loadVisibleIssue(issueId, viewerId);
  await markRead(row, viewerId);

  const responseRows = await db
    .select()
    .from(issueResponses)
    .where(eq(issueResponses.issueId, issueId))
    .orderBy(asc(issueResponses.createdAt));

  const names = await getNameMap([
    row.reportedBy,
    row.assignedTo,
    row.resolvedBy,
    ...responseRows.map((r) => r.authorId),
  ]);
  const activeMap = await getAssigneeActiveMap([row.assignedTo]);
  const detail = await buildDetail(row, viewerId, names, row.assignedTo ? activeMap.get(row.assignedTo) : undefined);
  // after markRead, hasUnread for viewer should become false in returned detail
  detail.hasUnread = false;

  return {
    issue: detail,
    responses: responseRows.map((response) => buildResponseItem(response, names, viewerId)),
  };
};

export const addIssueResponse = async ({
  issueId,
  viewerId,
  body,
}: AddIssueResponseParams): Promise<{ response: IssueResponseItem; issue: IssueDetail }> => {
  const row = await loadIssue(issueId);
  assertParticipant(row, viewerId);
  if (CLOSED_STATUSES.includes(row.status as IssueStatus)) fail("ISSUE_CLOSED");

  const now = new Date().toISOString();
  const isRecipient = row.assignedTo === viewerId;
  const nextStatus: IssueStatus =
    isRecipient && row.status === "open" ? "in_progress" : (row.status as IssueStatus);
  const otherPartyId = row.reportedBy === viewerId ? row.assignedTo : row.reportedBy;

  const saved = await db.transaction(async (tx) => {
    const [updated] = await tx
      .update(issues)
      .set({ status: nextStatus, updatedAt: now })
      .where(and(eq(issues.id, issueId), notInArray(issues.status, CLOSED_STATUSES)))
      .returning();
    if (!updated) fail("ISSUE_CLOSED");

    const [response] = await tx
      .insert(issueResponses)
      .values({ issueId, authorId: viewerId, body, kind: "message", createdAt: now })
      .returning();
    return response;
  });

  await safeNotify(otherPartyId, {
    title: "New reply on an issue",
    message: `A new reply was added to: ${row.title}`,
    notificationType: "issue_replied",
    referenceType: "issue",
    referenceId: issueId,
  });

  const names = await getNameMap([viewerId, row.reportedBy, row.assignedTo, row.resolvedBy]);
  return {
    response: buildResponseItem(saved, names, viewerId),
    issue: await loadIssueDetail(issueId, viewerId),
  };
};

export const resolveIssue = async ({
  issueId,
  viewerId,
  status,
  note,
}: ResolveIssueParams): Promise<IssueDetail> => {
  const row = await loadIssue(issueId);
  assertParticipant(row, viewerId);
  if (row.assignedTo !== viewerId) fail("ISSUE_RESOLUTION_FORBIDDEN");

  const now = new Date().toISOString();
  await db.transaction(async (tx) => {
    const [updated] = await tx
      .update(issues)
      .set({ status, resolvedBy: viewerId, resolvedAt: now, updatedAt: now })
      .where(
        and(
          eq(issues.id, issueId),
          eq(issues.assignedTo, viewerId),
          notInArray(issues.status, CLOSED_STATUSES),
        ),
      )
      .returning();
    if (!updated) fail("ISSUE_CLOSED");

    if (note) {
      await tx.insert(issueResponses).values({
        issueId,
        authorId: viewerId,
        body: note,
        kind: "message",
        createdAt: now,
      });
    }
  });

  await safeNotify(row.reportedBy, {
    title: status === "resolved" ? "Issue resolved" : "Issue rejected",
    message: `Your issue was ${status}: ${row.title}`,
    notificationType: status === "resolved" ? "issue_resolved" : "issue_rejected",
    referenceType: "issue",
    referenceId: issueId,
  });

  return loadIssueDetail(issueId, viewerId);
};

export const withdrawIssue = async ({ issueId, viewerId }: WithdrawIssueParams): Promise<IssueDetail> => {
  const row = await loadIssue(issueId);
  assertParticipant(row, viewerId);
  if (row.reportedBy !== viewerId) fail("ISSUE_WITHDRAW_FORBIDDEN");
  if (row.status !== "open" && row.status !== "in_progress") fail("ISSUE_INVALID_STATE");

  const now = new Date().toISOString();
  await db.transaction(async (tx) => {
    const [updated] = await tx
      .update(issues)
      .set({ status: "withdrawn", resolvedAt: now, resolvedBy: viewerId, updatedAt: now })
      .where(and(eq(issues.id, issueId), inArray(issues.status, ["open", "in_progress"])))
      .returning();
    if (!updated) fail("ISSUE_INVALID_STATE");
    await insertSystemMessage(tx, issueId, viewerId, "Issue withdrawn by sender", now);
  });

  await safeNotify(row.assignedTo, {
    title: "Issue withdrawn",
    message: `The sender withdrew: ${row.title}`,
    notificationType: "issue_withdrawn",
    referenceType: "issue",
    referenceId: issueId,
  });

  return loadIssueDetail(issueId, viewerId);
};

export const reopenIssue = async ({ issueId, viewerId, reason }: ReopenIssueParams): Promise<IssueDetail> => {
  const row = await loadIssue(issueId);
  assertParticipant(row, viewerId);
  if (row.reportedBy !== viewerId) fail("ISSUE_REOPEN_FORBIDDEN");
  if (row.status === "withdrawn") fail("ISSUE_REOPEN_NOT_ALLOWED");
  if (row.status !== "resolved" && row.status !== "rejected") fail("ISSUE_INVALID_STATE");
  const resolvedAt = row.resolvedAt;
  if (!resolvedAt) fail("ISSUE_INVALID_STATE");
  if (Date.now() - new Date(String(resolvedAt)).getTime() > REOPEN_WINDOW_MS) fail("ISSUE_REOPEN_WINDOW_EXPIRED");

  const now = new Date().toISOString();
  await db.transaction(async (tx) => {
    const [updated] = await tx
      .update(issues)
      .set({ status: "open", resolvedAt: null, resolvedBy: null, updatedAt: now })
      .where(and(eq(issues.id, issueId), inArray(issues.status, ["resolved", "rejected"])))
      .returning();
    if (!updated) fail("ISSUE_INVALID_STATE");
    await insertSystemMessage(tx, issueId, viewerId, "Issue reopened by sender", now);
    await tx.insert(issueResponses).values({
      issueId,
      authorId: viewerId,
      body: reason,
      kind: "message",
      createdAt: now,
    });
  });

  await safeNotify(row.assignedTo, {
    title: "Issue reopened",
    message: `The sender reopened: ${row.title}`,
    notificationType: "issue_reopened",
    referenceType: "issue",
    referenceId: issueId,
  });

  return loadIssueDetail(issueId, viewerId);
};

const getTransferTargets = async (issue: IssueRow, _actorId: string): Promise<IssueRecipientsResult> => {
  const groups = await getAllowedRecipients(_actorId, issue.departmentId);
  groups.hod = groups.hod.filter((r) => r.id !== issue.reportedBy && r.id !== issue.assignedTo);
  groups.faculty = groups.faculty.filter((r) => r.id !== issue.reportedBy && r.id !== issue.assignedTo);
  groups.principal = groups.principal.filter((r) => r.id !== issue.reportedBy && r.id !== issue.assignedTo);
  return groups;
};

export const transferIssue = async ({
  issueId,
  viewerId,
  recipientId,
  note,
}: TransferIssueParams): Promise<IssueDetail> => {
  const row = await loadIssue(issueId);
  assertParticipant(row, viewerId);
  if (row.assignedTo !== viewerId) fail("ISSUE_TRANSFER_FORBIDDEN");
  if (row.status !== "open" && row.status !== "in_progress") fail("ISSUE_INVALID_STATE");

  const targets = await getTransferTargets(row, viewerId);
  const target = findAllowedRecipient(targets, recipientId);
  if (!target) fail("ISSUE_RECIPIENT_INVALID");

  const names = await getNameMap([viewerId, recipientId]);
  const now = new Date().toISOString();
  const oldRecipient = row.assignedTo;

  await db.transaction(async (tx) => {
    const [updated] = await tx
      .update(issues)
      .set({ assignedTo: recipientId, status: "open", updatedAt: now })
      .where(and(eq(issues.id, issueId), eq(issues.assignedTo, viewerId), inArray(issues.status, ["open", "in_progress"])))
      .returning();
    if (!updated) fail("ISSUE_INVALID_STATE");
    await insertSystemMessage(
      tx,
      issueId,
      viewerId,
      `Transferred from ${names.get(viewerId) ?? "recipient"} to ${names.get(recipientId) ?? "recipient"}${note ? `: ${note}` : ""}`,
      now,
    );
  });

  await Promise.all([
    safeNotify(recipientId, {
      title: "Issue transferred to you",
      message: `An issue was transferred to you: ${row.title}`,
      notificationType: "issue_transferred",
      referenceType: "issue",
      referenceId: issueId,
    }),
    safeNotify(row.reportedBy, {
      title: "Issue transferred",
      message: `Your issue was transferred: ${row.title}`,
      notificationType: "issue_transferred",
      referenceType: "issue",
      referenceId: issueId,
    }),
    safeNotify(oldRecipient, {
      title: "Issue transferred",
      message: `You transferred an issue: ${row.title}`,
      notificationType: "issue_transferred",
      referenceType: "issue",
      referenceId: issueId,
    }),
  ]);

  return loadIssueDetail(issueId, viewerId);
};

export const escalateIssue = async ({
  issueId,
  viewerId,
  recipientId,
  reason,
}: EscalateIssueParams): Promise<IssueDetail> => {
  const row = await loadIssue(issueId);
  assertParticipant(row, viewerId);
  if (row.reportedBy !== viewerId) fail("ISSUE_ESCALATE_FORBIDDEN");
  if (row.status !== "open" && row.status !== "in_progress") fail("ISSUE_INVALID_STATE");

  const [lastRecipientMsg] = await db
    .select({ createdAt: issueResponses.createdAt })
    .from(issueResponses)
    .where(
      and(
        eq(issueResponses.issueId, issueId),
        eq(issueResponses.authorId, row.assignedTo ?? ""),
        eq(issueResponses.kind, "message"),
      ),
    )
    .orderBy(desc(issueResponses.createdAt))
    .limit(1);

  const lastRecipientActivity = lastRecipientMsg?.createdAt ?? row.createdAt;
  if (Date.now() - new Date(lastRecipientActivity).getTime() < ESCALATE_WINDOW_MS) {
    fail("ISSUE_ESCALATE_NOT_ELIGIBLE");
  }

  // targets: HOD of issue.departmentId or a principal
  const targets: IssueRecipientsResult = { hod: [], faculty: [], principal: [] };
  if (row.departmentId != null) {
    const hodRows = await db
      .select({ id: user.id, name: user.name })
      .from(staff)
      .innerJoin(user, eq(staff.userId, user.id))
      .where(and(eq(staff.isActive, true), eq(staff.role, "hod"), eq(staff.departmentId, row.departmentId)));
    for (const h of hodRows) {
      if (h.id !== row.reportedBy && h.id !== row.assignedTo) targets.hod.push({ id: h.id, name: h.name, role: "hod" });
    }
  }
  const principalRows = await db
    .select({ id: user.id, name: user.name })
    .from(userRoles)
    .innerJoin(roles, eq(userRoles.roleId, roles.id))
    .innerJoin(user, eq(userRoles.userId, user.id))
    .innerJoin(staff, eq(staff.userId, userRoles.userId))
    .where(and(eq(staff.isActive, true), eq(roles.slug, SUPER_ADMIN_SLUG)));
  for (const p of principalRows) {
    if (p.id !== row.reportedBy && p.id !== row.assignedTo) targets.principal.push({ id: p.id, name: p.name, role: "principal" });
  }

  const target = findAllowedRecipient(targets, recipientId);
  if (!target) fail("ISSUE_RECIPIENT_INVALID");

  const names = await getNameMap([viewerId, recipientId, row.assignedTo]);
  const now = new Date().toISOString();
  const oldRecipient = row.assignedTo;

  await db.transaction(async (tx) => {
    const [updated] = await tx
      .update(issues)
      .set({ assignedTo: recipientId, status: "open", updatedAt: now })
      .where(and(eq(issues.id, issueId), eq(issues.reportedBy, viewerId), inArray(issues.status, ["open", "in_progress"])))
      .returning();
    if (!updated) fail("ISSUE_INVALID_STATE");
    await insertSystemMessage(
      tx,
      issueId,
      viewerId,
      `Escalated from ${names.get(oldRecipient ?? "") ?? "recipient"} to ${names.get(recipientId) ?? "recipient"}: ${reason}`,
      now,
    );
  });

  await Promise.all([
    safeNotify(recipientId, {
      title: "Issue escalated to you",
      message: `An issue was escalated to you: ${row.title}`,
      notificationType: "issue_escalated",
      referenceType: "issue",
      referenceId: issueId,
    }),
    safeNotify(oldRecipient, {
      title: "Issue escalated",
      message: `An issue you were handling was escalated: ${row.title}`,
      notificationType: "issue_escalated",
      referenceType: "issue",
      referenceId: issueId,
    }),
  ]);

  return loadIssueDetail(issueId, viewerId);
};
