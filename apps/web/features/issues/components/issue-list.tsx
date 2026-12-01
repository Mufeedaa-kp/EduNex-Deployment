"use client";

import { useEffect, useState, type KeyboardEvent } from "react";
import Link from "next/link";
import { AlertCircle, ChevronRight, Inbox } from "lucide-react";

import Button from "@/components/ui/button";
import Card from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

import {
  getIssueErrorMessage,
  useIssuesQuery,
  type IssueBox,
  type IssueStatus,
} from "../api/issues-query";
import type { IssuePortal } from "../portal";
import {
  formatRelativeTime,
  getInitials,
  ISSUE_STATUS_LABELS,
  issueCategoryChipClass,
  issueStatusAccentClass,
  issueStatusBadgeClass,
} from "../utils/issue-ui";

const focusRing =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30";
const STATUSES: Array<IssueStatus | ""> = ["", "open", "in_progress", "resolved", "rejected"];
const BOX_TAB_LABELS: Record<IssueBox, string> = { received: "Received", sent: "Sent" };
const SINGLE_BOX_LABELS: Record<IssueBox, string> = { received: "Received", sent: "My Issues" };
const EMPTY_STATES: Record<IssueBox, { title: string; description: string }> = {
  sent: { title: "You haven't raised any issues yet", description: "Issues you raise will appear here." },
  received: { title: "No issues assigned to you", description: "Issues sent to you will appear here." },
};
const PAGE_SIZE = 10;

export default function IssueList({
  portal,
  allowedBoxes,
  defaultBox,
  canCreate,
  isReady,
  search: controlledSearch,
  onSearchChange,
  showSearchInput = false,
}: {
  portal: IssuePortal;
  allowedBoxes: IssueBox[];
  defaultBox: IssueBox;
  canCreate: boolean;
  isReady: boolean;
  search?: string;
  onSearchChange?: (value: string) => void;
  showSearchInput?: boolean;
}) {
  const [selectedBox, setSelectedBox] = useState<IssueBox | null>(null);
  const box = selectedBox && allowedBoxes.includes(selectedBox) ? selectedBox : defaultBox;
  const [status, setStatus] = useState<IssueStatus | "">("");
  const [internalSearch, setInternalSearch] = useState("");
  const search = controlledSearch ?? internalSearch;
  const setSearch = onSearchChange ?? setInternalSearch;
  const [page, setPage] = useState(1);

  const query = useIssuesQuery({
    box,
    status: status || undefined,
    search: search.trim() || undefined,
    page,
    limit: PAGE_SIZE,
  });

  const { data } = query;
  const pagination = data?.pagination;
  const emptyState = EMPTY_STATES[box];
  const hasTabs = allowedBoxes.length > 1;
  const tabId = (value: IssueBox) => `issue-tab-${value}`;

  useEffect(() => {
    if (pagination && page > pagination.totalPages) {
      setPage(Math.max(1, pagination.totalPages));
    }
  }, [pagination, page]);

  const handleTabKeyDown = (event: KeyboardEvent<HTMLButtonElement>, current: IssueBox) => {
    const currentIndex = allowedBoxes.indexOf(current);
    let nextIndex: number | null = null;
    if (event.key === "ArrowRight") nextIndex = (currentIndex + 1) % allowedBoxes.length;
    else if (event.key === "ArrowLeft") nextIndex = (currentIndex - 1 + allowedBoxes.length) % allowedBoxes.length;
    else if (event.key === "Home") nextIndex = 0;
    else if (event.key === "End") nextIndex = allowedBoxes.length - 1;
    if (nextIndex === null) return;
    event.preventDefault();
    const nextBox = allowedBoxes[nextIndex];
    setSelectedBox(nextBox);
    setPage(1);
    document.getElementById(tabId(nextBox))?.focus();
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        {allowedBoxes.length > 1 ? (
          <div role="tablist" aria-label="Issue box" className="inline-flex w-fit rounded-xl border border-border bg-surface p-1">
            {allowedBoxes.map((value) => (
              <button
                key={value}
                id={tabId(value)}
                type="button"
                role="tab"
                aria-controls="issue-box-panel"
                aria-selected={box === value}
                tabIndex={box === value ? 0 : -1}
                onClick={() => { setSelectedBox(value); setPage(1); }}
                onKeyDown={(event) => handleTabKeyDown(event, value)}
                className={`rounded-lg px-4 py-2 text-sm font-medium transition ${focusRing} ${box === value ? "bg-primary text-primary-foreground" : "text-text-muted hover:text-text"}`}
              >
                {BOX_TAB_LABELS[value]}
              </button>
            ))}
          </div>
        ) : (
          <div className="w-fit rounded-xl border border-border bg-surface px-4 py-2 text-sm font-medium text-text">
            {SINGLE_BOX_LABELS[box]}
          </div>
        )}

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex flex-wrap gap-2" role="group" aria-label="Filter by status">
            {STATUSES.map((value) => {
              const active = status === value;
              return (
                <button
                  key={value || "all"}
                  type="button"
                  aria-pressed={active}
                  onClick={() => { setStatus(value); setPage(1); }}
                  className={`min-h-11 rounded-full border px-4 py-2 text-sm font-medium transition ${focusRing} ${active ? "border-primary bg-primary-subtle text-primary" : "border-border bg-surface text-text-muted hover:text-text"}`}
                >
                  {value ? ISSUE_STATUS_LABELS[value] : "All"}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      <div role={hasTabs ? "tabpanel" : undefined} id={hasTabs ? "issue-box-panel" : undefined} aria-labelledby={hasTabs ? tabId(box) : undefined}>
        {!isReady || query.isLoading ? (
          <div className="space-y-3">
            {Array.from({ length: 6 }).map((_, index) => (
              <Card key={index} padding="sm" className="overflow-hidden p-0">
                <div className="flex items-stretch">
                  <Skeleton className="w-1.5 rounded-none" />
                  <div className="flex min-w-0 flex-1 items-center gap-4 p-4">
                    <Skeleton className="hidden h-11 w-11 shrink-0 rounded-full sm:block" />
                    <div className="min-w-0 flex-1 space-y-2">
                      <Skeleton className="h-5 w-2/3" />
                      <Skeleton className="h-4 w-full" />
                      <Skeleton className="h-4 w-1/2" />
                    </div>
                  </div>
                </div>
              </Card>
            ))}
          </div>
        ) : query.isError ? (
          <div role="alert" className="flex flex-col gap-3 rounded-2xl border border-red-500/30 bg-red-500/10 p-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <AlertCircle aria-hidden="true" className="mt-0.5 h-5 w-5 shrink-0 text-red-600 dark:text-red-400" />
              <div>
                <p className="font-semibold text-text">We couldn&apos;t load your issues</p>
                <p className="mt-1 text-sm text-text-muted">{getIssueErrorMessage(query.error, "Please try again.")}</p>
              </div>
            </div>
            <Button variant="outline" size="sm" onClick={() => void query.refetch()} className={focusRing}>Try again</Button>
          </div>
        ) : !data?.issues.length ? (
          <Card padding="lg" className="text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-primary-subtle text-primary">
              <Inbox aria-hidden="true" className="h-6 w-6" />
            </div>
            <h2 className="mt-4 text-body-lg font-bold text-text">{emptyState.title}</h2>
            <p className="mt-2 text-sm text-text-muted">{emptyState.description}</p>
            {box === "sent" && canCreate && (
              <Link href={`/${portal}/issues/new`} className={`mt-4 inline-flex items-center justify-center rounded-lg bg-primary px-4 py-2 text-label font-semibold text-primary-foreground transition hover:bg-primary-hover ${focusRing}`}>
                New Issue
              </Link>
            )}
          </Card>
        ) : (
          <>
            <div className="space-y-3">
              {data.issues.map((issue) => (
                <Link
                  key={issue.id}
                  href={`/${portal}/issues/${issue.id}`}
                  className={`group flex overflow-hidden rounded-2xl border border-border bg-surface transition hover:border-primary/40 hover:shadow-sm ${focusRing}`}
                >
                  <div className={`w-1.5 shrink-0 ${issueStatusAccentClass(issue.status)}`} aria-hidden="true" />
                  <div className="flex min-w-0 flex-1 items-center gap-4 p-4">
                    <div className="hidden h-11 w-11 shrink-0 items-center justify-center rounded-full bg-primary-subtle text-sm font-semibold text-primary sm:flex" aria-hidden="true">
                      {getInitials(issue.counterpartyName)}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="truncate text-sm font-semibold text-text sm:text-base">{issue.title}</h2>
                        <span className={`shrink-0 rounded-md border px-2 py-0.5 text-xs font-semibold ${issueStatusBadgeClass(issue.status)}`}>
                          {ISSUE_STATUS_LABELS[issue.status]}
                        </span>
                      </div>
                      <p className="mt-1 line-clamp-2 text-sm text-text-muted">{issue.description}</p>
                      <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-text-muted">
                        {issue.category && (
                          <span className={`rounded-md border px-2 py-0.5 font-medium ${issueCategoryChipClass(issue.category)}`}>
                            {issue.category}
                          </span>
                        )}
                        <span>{box === "sent" ? "To" : "From"} <span className="font-medium text-text">{issue.counterpartyName ?? "Unknown"}</span></span>
                        <span>{formatRelativeTime(issue.updatedAt)}</span>
                      </div>
                    </div>
                    <ChevronRight aria-hidden="true" className="h-5 w-5 shrink-0 text-text-muted transition group-hover:text-text" />
                  </div>
                </Link>
              ))}
            </div>

            {pagination && pagination.totalPages > 1 && (
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                <p className="text-sm text-text-muted">
                  Page {pagination.page} of {pagination.totalPages} · {pagination.total} issues
                </p>
                <div className="flex gap-2">
                  <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage((c) => Math.max(1, c - 1))} className={focusRing}>Previous</Button>
                  <Button variant="outline" size="sm" disabled={page >= pagination.totalPages} onClick={() => setPage((c) => c + 1)} className={focusRing}>Next</Button>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
