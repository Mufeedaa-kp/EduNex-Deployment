"use client";

import { useState } from "react";
import Link from "next/link";
import { AlertCircle, Check, Send, X } from "lucide-react";

import Button from "@/components/ui/button";
import Card from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

import {
  getIssueErrorMessage,
  useIssueQuery,
  useReplyIssueMutation,
  useResolveIssueMutation,
} from "../api/issues-query";
import type { IssuePortal } from "../portal";
import {
  formatIssueDateTime,
  formatRelativeTime,
  getInitials,
  isIssueClosed,
  ISSUE_STATUS_LABELS,
  issueCategoryChipClass,
  issueStatusAccentClass,
  issueStatusBadgeClass,
} from "../utils/issue-ui";

const focusRing =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30";

export default function IssueThread({
  issueId,
  portal,
  canRespond,
}: {
  issueId: number;
  portal: IssuePortal;
  canRespond: boolean;
}) {
  const query = useIssueQuery(issueId);
  const replyMutation = useReplyIssueMutation();
  const resolveMutation = useResolveIssueMutation();

  const [reply, setReply] = useState("");
  const [resolution, setResolution] = useState<"resolved" | "rejected">("resolved");
  const [closingNote, setClosingNote] = useState("");
  const [actionError, setActionError] = useState("");

  if (!Number.isInteger(issueId) || issueId <= 0) {
    return (
      <div role="alert" className="flex flex-col gap-3 rounded-2xl border border-border bg-surface p-5">
        <p className="font-semibold text-text">Issue not found</p>
        <Link href={`/${portal}/issues`} className={`text-sm font-medium text-primary hover:underline ${focusRing}`}>
          ← Back to issues
        </Link>
      </div>
    );
  }

  if (query.isLoading) {
    return (
      <div className="space-y-5">
        <Skeleton className="h-8 w-48" />
        <Card padding="sm" className="overflow-hidden p-0">
          <Skeleton className="h-1.5 w-full rounded-none" />
          <div className="space-y-4 p-6">
            <Skeleton className="h-6 w-2/3" />
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-4/5" />
          </div>
        </Card>
      </div>
    );
  }

  if (query.isError || !query.data) {
    return (
      <div role="alert" className="flex flex-col gap-3 rounded-2xl border border-red-500/30 bg-red-500/10 p-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <AlertCircle aria-hidden="true" className="mt-0.5 h-5 w-5 shrink-0 text-red-600 dark:text-red-400" />
          <div>
            <p className="font-semibold text-text">We couldn&apos;t load this issue</p>
            <p className="mt-1 text-sm text-text-muted">{getIssueErrorMessage(query.error, "Please try again.")}</p>
          </div>
        </div>
        <Button variant="outline" size="sm" onClick={() => void query.refetch()} className={focusRing}>Try again</Button>
      </div>
    );
  }

  const { issue, responses } = query.data;
  const closed = isIssueClosed(issue.status);
  const counterparty = issue.counterpartyName ?? (issue.isSender ? issue.recipientName : issue.senderName) ?? "Unknown";

  function handleReply() {
    setActionError("");
    const body = reply.trim();
    if (!body) { setActionError("Please enter a reply before sending it."); return; }
    replyMutation.mutate(
      { id: issueId, input: { body } },
      {
        onSuccess: () => setReply(""),
        onError: (error) => setActionError(getIssueErrorMessage(error, "Could not send your reply.")),
      },
    );
  }

  function handleResolve() {
    setActionError("");
    resolveMutation.mutate(
      { id: issueId, input: { status: resolution, note: closingNote.trim() || undefined } },
      {
        onSuccess: () => setClosingNote(""),
        onError: (error) => setActionError(getIssueErrorMessage(error, "Could not update the issue.")),
      },
    );
  }

  return (
    <div className="space-y-5">
      <Link href={`/${portal}/issues`} className={`inline-flex items-center text-sm font-medium text-primary hover:underline ${focusRing}`}>
        ← Back to issues
      </Link>

      {actionError && (
        <div role="alert" className="flex items-start gap-3 rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-700 dark:text-red-300">
          <AlertCircle aria-hidden="true" className="mt-0.5 h-4 w-4" />
          <span>{actionError}</span>
        </div>
      )}

      <Card padding="sm" className="overflow-hidden p-0">
        <div className={`h-1.5 w-full ${issueStatusAccentClass(issue.status)}`} aria-hidden="true" />
        <div className="space-y-4 p-5 sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex min-w-0 items-center gap-3">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-primary-subtle text-sm font-semibold text-primary" aria-hidden="true">
                {getInitials(counterparty)}
              </div>
              <div className="min-w-0">
                <p className="text-sm text-text-muted">
                  {issue.isSender ? "To" : "From"} <span className="font-medium text-text">{counterparty}</span>
                </p>
                <p className="text-xs text-text-muted">{formatIssueDateTime(issue.createdAt)}</p>
              </div>
            </div>
            <span className={`shrink-0 rounded-md border px-2 py-1 text-xs font-semibold ${issueStatusBadgeClass(issue.status)}`}>
              {ISSUE_STATUS_LABELS[issue.status]}
            </span>
          </div>

          <h2 className="break-words text-lg font-bold text-text sm:text-xl">{issue.title}</h2>
          <p className="whitespace-pre-wrap text-sm leading-relaxed text-text-muted">{issue.description}</p>

          <div className="flex flex-wrap gap-2 text-xs text-text-muted">
            {issue.category && (
              <span className={`rounded-md border px-2 py-1 font-medium ${issueCategoryChipClass(issue.category)}`}>{issue.category}</span>
            )}
            <span className="rounded-md border border-border bg-secondary px-2 py-1">Updated {formatIssueDateTime(issue.updatedAt)}</span>
            {issue.resolvedAt && (
              <span className="rounded-md border border-border bg-secondary px-2 py-1">Closed {formatIssueDateTime(issue.resolvedAt)}</span>
            )}
          </div>
        </div>
      </Card>

      <div>
        <h3 className="text-base font-semibold text-text">Conversation</h3>
        <div className="mt-3 space-y-3">
          {responses.length === 0 ? (
            <Card padding="lg" className="text-center text-sm text-text-muted">No replies yet. Start the conversation below.</Card>
          ) : (
            responses.map((response) => {
              const mine = response.isMine;
              return (
                <div key={response.id} className={`flex ${mine ? "justify-end" : "justify-start"}`}>
                  <div className={`flex max-w-[85%] gap-3 sm:max-w-[75%] ${mine ? "flex-row-reverse" : ""}`}>
                    <div className={`mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-semibold ${mine ? "bg-primary text-primary-foreground" : "bg-secondary text-text"}`} aria-hidden="true">
                      {mine ? "Y" : getInitials(response.authorName)}
                    </div>
                    <div className={`rounded-2xl border px-4 py-3 ${mine ? "border-primary/20 bg-primary-subtle text-text" : "border-border bg-surface text-text"}`}>
                      <div className={`flex flex-wrap items-center gap-x-2 gap-y-1 text-xs ${mine ? "justify-end" : ""}`}>
                        <span className="font-semibold">{mine ? "You" : response.authorName ?? "Unknown"}</span>
                        <span className="text-text-muted" title={formatIssueDateTime(response.createdAt)}>{formatRelativeTime(response.createdAt)}</span>
                      </div>
                      <p className="mt-1 whitespace-pre-wrap text-sm leading-relaxed">{response.body}</p>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      {closed ? (
        <div role="status" className="flex items-center gap-3 rounded-xl border border-border bg-secondary p-5 text-sm text-text-muted">
          {issue.status === "resolved" ? <Check className="h-5 w-5 text-green-600 dark:text-green-400" aria-hidden="true" /> : <X className="h-5 w-5 text-red-600 dark:text-red-400" aria-hidden="true" />}
          <span>This issue is {ISSUE_STATUS_LABELS[issue.status].toLowerCase()} and read-only.</span>
        </div>
      ) : (
        <Card padding="lg" className="space-y-4">
          <div className="space-y-2">
            <label htmlFor="issue-reply" className="text-sm font-medium text-text">Add a reply</label>
            <textarea
              id="issue-reply"
              value={reply}
              onChange={(event) => setReply(event.target.value)}
              rows={4}
              maxLength={2000}
              placeholder="Write a reply…"
              className={`w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm text-text outline-none transition hover:border-primary/50 focus:border-primary focus:ring-2 focus:ring-primary/20 ${focusRing}`}
            />
            <div className="flex items-center justify-between text-xs text-text-muted">
              <span>{reply.trim().length === 0 ? "Enter a reply to send." : " "}</span>
              <span>{reply.length}/2000</span>
            </div>
          </div>
          <div className="flex justify-end">
            <Button onClick={handleReply} disabled={replyMutation.isPending || !reply.trim()} className={focusRing}>
              <Send className="mr-2 h-4 w-4" aria-hidden="true" />
              {replyMutation.isPending ? "Sending…" : "Send reply"}
            </Button>
          </div>

          {canRespond && issue.isRecipient && (
            <div className="space-y-4 border-t border-border pt-4">
              <h3 className="text-sm font-semibold text-text">Resolve this issue</h3>
              <div className="inline-flex rounded-xl border border-border bg-surface p-1" role="group" aria-label="Resolution">
                {(["resolved", "rejected"] as const).map((value) => {
                  const active = resolution === value;
                  const activeClass = value === "resolved"
                    ? "bg-green-500/15 text-green-700 dark:text-green-300"
                    : "bg-red-500/15 text-red-700 dark:text-red-300";
                  return (
                    <button
                      key={value}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setResolution(value)}
                      className={`min-h-10 rounded-lg px-4 py-2 text-sm font-medium transition ${focusRing} ${active ? activeClass : "text-text-muted hover:text-text"}`}
                    >
                      {value === "resolved" ? "Resolve" : "Reject"}
                    </button>
                  );
                })}
              </div>
              <div className="space-y-2">
                <label htmlFor="closing-note" className="text-sm font-medium text-text">Optional closing note</label>
                <textarea
                  id="closing-note"
                  value={closingNote}
                  onChange={(event) => setClosingNote(event.target.value)}
                  rows={3}
                  maxLength={2000}
                  placeholder="Add context for the decision…"
                  className={`w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm text-text outline-none transition hover:border-primary/50 focus:border-primary focus:ring-2 focus:ring-primary/20 ${focusRing}`}
                />
              </div>
              <Button variant="accent" onClick={handleResolve} disabled={resolveMutation.isPending} className={focusRing}>
                {resolveMutation.isPending ? "Updating…" : `Confirm ${resolution === "resolved" ? "resolution" : "rejection"}`}
              </Button>
            </div>
          )}
        </Card>
      )}
    </div>
  );
}
