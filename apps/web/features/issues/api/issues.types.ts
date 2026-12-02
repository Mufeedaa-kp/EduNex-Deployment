export type IssueCategory = "academic" | "facility" | "technical" | "other";

export type IssueStatus =
  | "open"
  | "in_progress"
  | "resolved"
  | "rejected"
  | "withdrawn";

export type IssuePriority = "low" | "normal" | "high";

export type IssueResponseKind = "message" | "system";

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