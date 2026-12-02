import type { IssueCategory, IssuePriority, IssueStatus } from "../api/issues.types";

export const ISSUE_CATEGORY_LABELS: Record<IssueCategory, string> = {
  academic: "Academic",
  facility: "Facility",
  technical: "Technical",
  other: "Other",
};

export const ISSUE_STATUS_LABELS: Record<IssueStatus, string> = {
  open: "Open",
  in_progress: "In progress",
  resolved: "Resolved",
  rejected: "Rejected",
  withdrawn: "Withdrawn",
};

export const ISSUE_PRIORITY_LABELS: Record<IssuePriority, string> = {
  low: "Low",
  normal: "Normal",
  high: "High",
};

export function isIssueClosed(status: IssueStatus): boolean {
  return status === "resolved" || status === "rejected" || status === "withdrawn";
}

export function canReopenIssue(status: IssueStatus, resolvedAt: string | null): boolean {
  if (status !== "resolved" && status !== "rejected") return false;
  if (!resolvedAt) return false;
  const age = Date.now() - new Date(resolvedAt).getTime();
  return age <= 7 * 24 * 60 * 60 * 1000;
}

export function formatIssueDate(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
}

export function formatIssueDateTime(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

export function issueStatusBadgeClass(status: IssueStatus): string {
  switch (status) {
    case "open":
      return "border-blue-500/30 bg-blue-500/10 text-blue-700 dark:text-blue-300";
    case "in_progress":
      return "border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300";
    case "resolved":
      return "border-green-500/30 bg-green-500/10 text-green-700 dark:text-green-300";
    case "withdrawn":
      return "border-zinc-500/30 bg-zinc-500/10 text-zinc-700 dark:text-zinc-300";
    default:
      return "border-red-500/30 bg-red-500/10 text-red-700 dark:text-red-300";
  }
}

export function issueStatusAccentClass(status: IssueStatus): string {
  switch (status) {
    case "open":
      return "bg-blue-500";
    case "in_progress":
      return "bg-amber-500";
    case "resolved":
      return "bg-green-500";
    case "withdrawn":
      return "bg-zinc-500";
    default:
      return "bg-red-500";
  }
}

export function issueCategoryChipClass(category: string | null): string {
  switch (category) {
    case "academic":
      return "border-indigo-500/30 bg-indigo-500/10 text-indigo-700 dark:text-indigo-300";
    case "facility":
      return "border-teal-500/30 bg-teal-500/10 text-teal-700 dark:text-teal-300";
    case "technical":
      return "border-violet-500/30 bg-violet-500/10 text-violet-700 dark:text-violet-300";
    default:
      return "border-border bg-secondary text-text-muted";
  }
}

export function issuePriorityBadgeClass(priority: IssuePriority): string {
  switch (priority) {
    case "high":
      return "border-red-500/30 bg-red-500/10 text-red-700 dark:text-red-300";
    case "low":
      return "border-slate-500/30 bg-slate-500/10 text-slate-700 dark:text-slate-300";
    default:
      return "border-sky-500/30 bg-sky-500/10 text-sky-700 dark:text-sky-300";
  }
}

export function getInitials(name: string | null | undefined): string {
  const parts = (name ?? "").trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] ?? ""}${parts[1][0] ?? ""}`.toUpperCase();
}

export function formatRelativeTime(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const diffMs = Date.now() - date.getTime();
  const diffSec = Math.round(diffMs / 1000);
  const rtf = new Intl.RelativeTimeFormat("en", { numeric: "auto" });
  if (Math.abs(diffSec) < 60) return rtf.format(-diffSec, "second");
  const diffMin = Math.round(diffSec / 60);
  if (Math.abs(diffMin) < 60) return rtf.format(-diffMin, "minute");
  const diffHr = Math.round(diffMin / 60);
  if (Math.abs(diffHr) < 24) return rtf.format(-diffHr, "hour");
  const diffDay = Math.round(diffHr / 24);
  if (Math.abs(diffDay) < 30) return rtf.format(-diffDay, "day");
  const diffMonth = Math.round(diffDay / 30);
  if (Math.abs(diffMonth) < 12) return rtf.format(-diffMonth, "month");
  return rtf.format(-Math.round(diffMonth / 12), "year");
}