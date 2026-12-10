"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  getPrincipalAllEvents,
  type PrincipalEvent,
} from "@/features/principal/api/principal";
import { usePublishPrincipalEvent } from "@/features/principal/api/principal-event-query";
import { ResponsiveDataTable, type DataTableColumn } from "@/components/ui/data-table";
import Badge from "@/components/ui/badge";
import Button from "@/components/ui/button";

const statusTone: Record<string, "neutral" | "success" | "warning" | "danger" | "info"> = {
  pending: "warning",
  approved: "info",
  rejected: "danger",
  published: "success",
  cancelled: "neutral",
  completed: "info",
  draft: "neutral",
};

export default function PrincipalEventsPage() {
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);

  const publishMutation = usePublishPrincipalEvent();

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ["principal-all-events", page, search],
    queryFn: () => getPrincipalAllEvents(page, 10, search),
  });

  const events: PrincipalEvent[] = data?.data ?? [];
  const pagination = data?.pagination;

  const formatDate = (date: string) => new Date(date).toLocaleString();

  const handlePublish = (event: PrincipalEvent) => {
    const confirmed = window.confirm(
      `Are you sure you want to publish "${event.title}"? Students will be able to see this event.`,
    );
    if (!confirmed) return;
    publishMutation.mutate(event.id);
  };

  const columns: DataTableColumn<PrincipalEvent>[] = [
    {
      header: "Event",
      mobilePriority: "primary",
      cell: (event) => (
        <div className="min-w-0">
          <p className="font-medium text-text">{event.title}</p>
          <p className="mt-1 max-w-[260px] truncate text-xs text-text-muted">
            {event.description || "No description"}
          </p>
        </div>
      ),
      mobileRenderer: (event) => (
        <div className="min-w-0">
          <p className="font-semibold text-text">{event.title}</p>
          <p className="mt-1 line-clamp-2 text-xs text-text-muted">
            {event.description || "No description"}
          </p>
        </div>
      ),
    },
    { header: "Club", mobilePriority: "secondary", cell: (event) => event.clubName },
    {
      header: "Location",
      mobilePriority: "secondary",
      cell: (event) => event.location || "Not specified",
    },
    {
      header: "Start Date",
      mobilePriority: "secondary",
      cell: (event) => <span className="whitespace-nowrap">{formatDate(event.startTime)}</span>,
    },
    {
      header: "End Date",
      mobilePriority: "secondary",
      hidePriority: "medium",
      cell: (event) => <span className="whitespace-nowrap">{formatDate(event.endTime)}</span>,
    },
    {
      header: "Status",
      mobilePriority: "secondary",
      mobileIsStatus: true,
      cell: (event) => (
        <Badge tone={statusTone[event.status] ?? "neutral"}>
          {event.status.charAt(0).toUpperCase() + event.status.slice(1)}
        </Badge>
      ),
    },
    {
      header: "Action",
      mobilePriority: "hidden",
      cell: (event) =>
        event.status === "approved" ? (
          <Button
            size="sm"
            onClick={(e) => {
              e.stopPropagation();
              handlePublish(event);
            }}
            disabled={publishMutation.isPending}
            className="bg-green-600 text-white hover:bg-green-700"
          >
            {publishMutation.isPending && publishMutation.variables === event.id
              ? "Publishing..."
              : "Publish"}
          </Button>
        ) : (
          <span className="text-text-muted">—</span>
        ),
    },
  ];

  return (
    <section className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-text sm:text-3xl">College Events</h1>
        <p className="mt-1 text-sm text-text-muted">
          View all events from every department and track their status.
        </p>
      </div>

      <div className="flex flex-col gap-3 sm:flex-row">
        <input
          type="text"
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setPage(1);
            publishMutation.reset();
          }}
          placeholder="Search by event name, description or location..."
          className="w-full min-w-0 rounded-lg border border-border bg-surface px-4 py-2.5 text-sm outline-none focus:border-primary"
        />
        <Button variant="outline" onClick={() => void refetch()} className="shrink-0">
          Refresh
        </Button>
      </div>

      {publishMutation.isSuccess && (
        <p className="rounded-lg bg-green-50 px-4 py-3 text-sm text-green-700">
          Event published successfully.
        </p>
      )}
      {publishMutation.isError && (
        <p className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">
          {publishMutation.error instanceof Error
            ? publishMutation.error.message
            : "Unable to publish event. Please try again."}
        </p>
      )}
      {isError && !isLoading && (
        <p className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">
          Unable to load college events.{" "}
          <button onClick={() => void refetch()} className="underline">
            Try again
          </button>
        </p>
      )}

      <ResponsiveDataTable
        columns={columns}
        rows={events}
        loading={isLoading}
        getRowKey={(event) => event.id}
        minWidthClassName="min-w-[980px]"
        emptyState="No college events found."
        rowActions={(event) =>
          event.status === "approved"
            ? [
                {
                  label:
                    publishMutation.isPending && publishMutation.variables === event.id
                      ? "Publishing..."
                      : "Publish",
                  onClick: (row) => handlePublish(row),
                  disabled: publishMutation.isPending,
                  className: "border-green-600 text-green-700 hover:bg-green-50",
                },
              ]
            : []
        }
      />

      {pagination && (
        <div className="flex flex-col items-center justify-between gap-3 sm:flex-row">
          <p className="text-sm text-text-muted">
            Showing {events.length} of {pagination.total} events
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3">
            <Button
              variant="outline"
              size="sm"
              disabled={page <= 1 || isLoading}
              onClick={() => setPage((current) => current - 1)}
            >
              Previous
            </Button>
            <span className="text-sm text-text-muted">
              Page {pagination.page} of {Math.max(pagination.totalPages, 1)}
            </span>
            <Button
              variant="outline"
              size="sm"
              disabled={page >= pagination.totalPages || isLoading}
              onClick={() => setPage((current) => current + 1)}
            >
              Next
            </Button>
          </div>
        </div>
      )}
    </section>
  );
}
