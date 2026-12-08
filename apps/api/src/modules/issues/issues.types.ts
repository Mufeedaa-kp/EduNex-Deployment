export const ISSUE_CATEGORIES = [
  "academic",
  "facility",
  "technical",
  "other",
] as const;

export const ISSUE_STATUSES = [
  "open",
  "in_progress",
  "resolved",
  "rejected",
  "withdrawn",
] as const;

export const ISSUE_PRIORITIES = ["low", "normal", "high"] as const;
export const ISSUE_RESPONSE_KINDS = ["message", "system"] as const;

export type IssueCategory = (typeof ISSUE_CATEGORIES)[number];
export type IssueStatus = (typeof ISSUE_STATUSES)[number];
export type IssuePriority = (typeof ISSUE_PRIORITIES)[number];
export type IssueResponseKind = (typeof ISSUE_RESPONSE_KINDS)[number];
export type IssueBox = "sent" | "received" | "department" | "all";
export type IssueRecipientGroup = "hod" | "faculty" | "principal";

export interface IssueRecipient {
  id: string;
  name: string;
  role: IssueRecipientGroup;
}

export interface IssueRecipientsResult {
  hod: IssueRecipient[];
  faculty: IssueRecipient[];
  principal: IssueRecipient[];
}

export interface IssueListItem {
  id: number;
  title: string;
  description: string;
  category: string | null;
  priority: IssuePriority;
  status: IssueStatus;
  reportedBy: string;
  assignedTo: string | null;
  departmentId: number | null;
  counterpartyName: string | null;
  senderName: string | null;
  recipientName: string | null;
  isSender: boolean;
  isRecipient: boolean;
  isParticipant: boolean;
  hasUnread: boolean;
  unassigned: boolean;
  createdAt: string;
  updatedAt: string;
  resolvedAt: string | null;
}

export interface IssueDetail extends IssueListItem {
  resolvedBy: string | null;
  canWithdraw: boolean;
  canReopen: boolean;
  canTransfer: boolean;
  canEscalate: boolean;
}

export interface IssueResponseItem {
  id: number;
  issueId: number;
  authorId: string;
  authorName: string | null;
  body: string;
  kind: IssueResponseKind;
  createdAt: string;
  isMine: boolean;
}

export interface IssuePagination {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface ListIssuesResult {
  issues: IssueListItem[];
  pagination: IssuePagination;
}

export interface ListIssuesParams {
  viewerId: string;
  box: IssueBox;
  status?: IssueStatus;
  search?: string;
  page: number;
  limit: number;
}

export interface CreateIssueParams {
  viewerId: string;
  title: string;
  description: string;
  category: IssueCategory;
  priority: IssuePriority;
  recipientId: string;
}

export interface AddIssueResponseParams {
  issueId: number;
  viewerId: string;
  body: string;
}

export interface ResolveIssueParams {
  issueId: number;
  viewerId: string;
  status: "resolved" | "rejected";
  note?: string;
}

export interface WithdrawIssueParams {
  issueId: number;
  viewerId: string;
}

export interface ReopenIssueParams {
  issueId: number;
  viewerId: string;
  reason: string;
}

export interface TransferIssueParams {
  issueId: number;
  viewerId: string;
  recipientId: string;
  note?: string;
}

export interface EscalateIssueParams {
  issueId: number;
  viewerId: string;
  recipientId: string;
  reason: string;
}
