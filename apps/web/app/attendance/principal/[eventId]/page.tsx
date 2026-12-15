"use client";

import { useState } from "react";
import { useParams, useRouter } from "next/navigation";
import {
  ArrowLeft,
  CalendarDays,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Search,
  Users,
  XCircle,
  type LucideIcon,
} from "lucide-react";

import {
  useEventAttendance,
  useSaveEventAttendance,
} from "@/features/attendence/api/attendance-query";
import type { AttendanceStatus } from "@/features/attendence/api/attendance";
import Card from "@/components/ui/card";
import PageHeader from "@/components/ui/page-header";
import Button from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { ResponsiveDataTable } from "@/components/ui/data-table";
// Adjust these paths to wherever your shared components live.


type StatusMap = Record<number, AttendanceStatus>;

const LIMIT = 10;

export default function PrincipalEventAttendancePage() {
  const params = useParams();
  const router = useRouter();
  const eventId = Number(params.eventId);

  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");

  const [local, setLocal] = useState<StatusMap>({});
  const [savedOverrides, setSavedOverrides] = useState<StatusMap>({});

  const { data, isLoading, isError, error, isFetching } = useEventAttendance(
    eventId,
    { page, limit: LIMIT, search },
  );

  const saveMutation = useSaveEventAttendance(eventId);

  const server: StatusMap = {};
  data?.members.forEach((member) => {
    const override = savedOverrides[member.studentId];
    if (override) server[member.studentId] = override;
    else if (member.status) server[member.studentId] = member.status;
  });

  const getStatus = (studentId: number) => local[studentId] ?? server[studentId];

  const changes = (data?.members ?? [])
    .filter((member) => {
      const status = getStatus(member.studentId);
      return status && status !== server[member.studentId];
    })
    .map((member) => ({ studentId: member.studentId, status: getStatus(member.studentId)! }));

  const handleStatusChange = (studentId: number, status: AttendanceStatus) => {
    setLocal((prev) => ({ ...prev, [studentId]: status }));
  };

  const handleMarkAllPresent = () => {
    if (!data) return;
    setLocal((prev) => {
      const next = { ...prev };
      data.members.forEach((m) => {
        next[m.studentId] = "present";
      });
      return next;
    });
  };

  const handleDiscard = () => {
    setLocal((prev) => {
      const next = { ...prev };
      (data?.members ?? []).forEach((m) => {
        delete next[m.studentId];
      });
      return next;
    });
  };

  const handleSave = async () => {
    if (changes.length === 0) return;
    try {
      await saveMutation.mutateAsync({ attendance: changes });
      setSavedOverrides((prev) => {
        const next = { ...prev };
        changes.forEach((c) => {
          next[c.studentId] = c.status;
        });
        return next;
      });
      setLocal((prev) => {
        const next = { ...prev };
        changes.forEach((c) => {
          delete next[c.studentId];
        });
        return next;
      });
    } catch {
      // Error is displayed below.
    }
  };

  const handleSearch = (value: string) => {
    setSearch(value);
    setPage(1);
  };

  if (isLoading) {
    return (
      <div className="w-full space-y-6" aria-busy="true" role="status" aria-label="Loading attendance">
        <Skeleton className="h-5 w-52" />
        <div className="space-y-2">
          <Skeleton className="h-9 w-64" />
          <Skeleton className="h-4 w-80 max-w-full" />
        </div>
        <div className="rounded-3xl border border-border bg-surface p-6 sm:p-8 space-y-5">
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-center gap-4">
              <Skeleton className="h-16 w-16 rounded-2xl" />
              <div className="space-y-2"><Skeleton className="h-4 w-24" /><Skeleton className="h-8 w-56" /><Skeleton className="h-4 w-48" /></div>
            </div>
            <Skeleton className="h-10 w-16" />
          </div>
          <Skeleton className="h-3 w-full rounded-full" />
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-20 w-full rounded-2xl" />)}
          </div>
        </div>
        <div className="rounded-2xl border border-border bg-surface p-5 space-y-3">
          <div className="flex justify-between gap-3"><Skeleton className="h-6 w-28" /><Skeleton className="h-9 w-72 max-w-full rounded-lg" /></div>
          {Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-14 w-full" />)}
        </div>
      </div>
    );
  }

  if (isError || !data) {
    return (
      <div className="w-full space-y-4">
        <BackLink onClick={() => router.push("/attendance/principal")} />
        <Card padding="lg" className="border-red-200 bg-red-50">
          <p className="font-semibold text-red-700">
            Couldn&apos;t load attendance
          </p>
          <p className="mt-1 text-label text-red-600">
            {error instanceof Error ? error.message : "Event not found."}
          </p>
        </Card>
      </div>
    );
  }

  const { event, members, summary, pagination } = data;
  const start = new Date(event.startTime);

  const total = Math.max(summary.total, 1);
  const presentPct = (summary.present / total) * 100;
  const absentPct = (summary.absent / total) * 100;

  const startItem =
    pagination.total === 0 ? 0 : (pagination.page - 1) * pagination.limit + 1;
  const endItem = Math.min(pagination.page * pagination.limit, pagination.total);

  return (
    <div className="w-full space-y-6">
      <div>
        <BackLink onClick={() => router.push("/attendance/principal")} />
        <PageHeader
          title="Event attendance"
          description="View and manage attendance across all departments."
        />
      </div>

      {saveMutation.isSuccess && changes.length === 0 && (
        <div
          role="status"
          className="flex items-center gap-2 rounded-xl border border-green-200 bg-green-50 px-4 py-3 text-label font-medium text-green-700"
        >
          <CheckCircle2 className="h-4 w-4" />
          Attendance saved.
        </div>
      )}
      {saveMutation.isError && (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-label text-red-700"
        >
          {saveMutation.error instanceof Error
            ? saveMutation.error.message
            : "Couldn't save attendance. Try again."}
        </div>
      )}

      {/* Event hero */}
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-primary via-primary to-primary-hover p-6 text-primary-foreground shadow-lg sm:p-8">
        <div
          aria-hidden
          className="pointer-events-none absolute -right-16 -top-20 h-64 w-64 rounded-full border-[28px] border-white/5"
        />
        <div
          aria-hidden
          className="pointer-events-none absolute -bottom-24 left-1/3 h-56 w-56 rounded-full bg-white/5"
        />

        <div className="relative">
          <div className="flex flex-wrap items-start justify-between gap-5">
            <div className="flex min-w-0 items-center gap-4">
              <div className="flex h-16 w-16 shrink-0 flex-col items-center justify-center rounded-2xl bg-white text-primary shadow-md">
                <span className="text-caption font-semibold leading-none">
                  {start.toLocaleDateString(undefined, { month: "short" })}
                </span>
                <span className="mt-0.5 text-heading font-extrabold leading-none tabular-nums">
                  {start.getDate()}
                </span>
              </div>

              <div className="min-w-0">
                <p className="text-label font-medium text-white/75">
                  {event.clubName}
                </p>
                <h2 className="mt-0.5 text-heading font-bold leading-tight">
                  {event.title}
                </h2>
                <p className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-caption text-white/75">
                  <span className="inline-flex items-center gap-1.5">
                    <CalendarDays className="h-3.5 w-3.5" />
                    {start.toLocaleDateString(undefined, {
                      weekday: "long",
                      day: "numeric",
                      month: "long",
                      year: "numeric",
                    })}
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <Clock className="h-3.5 w-3.5" />
                    {start.toLocaleTimeString(undefined, {
                      hour: "numeric",
                      minute: "2-digit",
                    })}
                  </span>
                </p>
              </div>
            </div>

            <div className="text-right">
              <p className="text-display-sm font-extrabold leading-none tabular-nums">
                {summary.percentage}%
              </p>
              <p className="mt-1 text-caption text-white/70">attendance</p>
            </div>
          </div>

          {/* Segmented bar */}
          <div
            className="mt-6 flex h-2.5 overflow-hidden rounded-full bg-white/15"
            role="img"
            aria-label={`${summary.present} present, ${summary.absent} absent, ${summary.unmarked} not marked`}
          >
            <div
              className="bg-green-400 transition-all duration-500"
              style={{ width: `${presentPct}%` }}
            />
            <div
              className="bg-accent transition-all duration-500"
              style={{ width: `${absentPct}%` }}
            />
          </div>

          <div className="mt-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
            <StatTile icon={Users} label="Approved members" value={summary.total} />
            <StatTile
              icon={CheckCircle2}
              label="Present"
              value={summary.present}
              tone="text-green-300"
            />
            <StatTile
              icon={XCircle}
              label="Absent"
              value={summary.absent}
              tone="text-orange-300"
            />
            <StatTile icon={Clock} label="Not marked" value={summary.unmarked} />
          </div>
        </div>
      </section>

      {/* Student list */}
      <Card padding="sm" className="overflow-hidden !p-0">
        <div className="flex flex-col gap-4 border-b border-border-subtle p-5 md:flex-row md:items-center md:justify-between md:px-6">
          <div className="min-w-0">
            <h2 className="text-subheading font-bold text-text">Students</h2>
            <p className="mt-0.5 text-caption text-text-muted">
              Mark or update attendance for approved club members.
            </p>
          </div>

          <div className="flex w-full flex-col gap-3 sm:w-auto sm:flex-row sm:items-center">
            <Button
              variant="outline"
              size="sm"
              onClick={handleMarkAllPresent}
              disabled={members.length === 0}
              className="w-full sm:w-auto"
            >
              Mark all on page present
            </Button>

            <div className="relative w-full sm:w-72">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-text-subtle" />
              <input
                type="search"
                value={search}
                onChange={(e) => handleSearch(e.target.value)}
                placeholder="Search by name or admission no."
                aria-label="Search students"
                className="w-full rounded-lg border border-border bg-secondary-subtle py-2 pl-9 pr-3 text-label text-text outline-none transition placeholder:text-text-subtle focus:border-primary focus:bg-surface focus:ring-4 focus:ring-primary/10"
              />
            </div>
          </div>
        </div>

        <div className={isFetching ? "opacity-60 transition-opacity" : "transition-opacity"}>
          <ResponsiveDataTable
            columns={[
              {
                header: "#",
                mobilePriority: "secondary",
                hidePriority: "low",
                cell: (_member, index) => (
                  <span className="text-caption tabular-nums text-text-subtle">
                    {(page - 1) * LIMIT + index + 1}
                  </span>
                ),
              },
              {
                header: "Student",
                mobilePriority: "primary",
                cell: (member) => (
                  <div className="flex min-w-0 items-center gap-3">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary-subtle text-label font-bold text-primary">
                      {member.name.charAt(0).toUpperCase()}
                    </div>
                    <span className="truncate font-semibold text-text">{member.name}</span>
                  </div>
                ),
                mobileRenderer: (member) => (
                  <div className="flex min-w-0 items-center gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary-subtle text-label font-bold text-primary">
                      {member.name.charAt(0).toUpperCase()}
                    </div>
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-text">{member.name}</p>
                      <p className="truncate text-caption text-text-muted">{member.admissionNumber}</p>
                    </div>
                  </div>
                ),
              },
              {
                header: "Admission no.",
                mobilePriority: "secondary",
                cell: (member) => (
                  <span className="text-label tabular-nums text-text-muted">{member.admissionNumber}</span>
                ),
              },
              {
                header: "Status",
                mobilePriority: "secondary",
                mobileLabel: "Attendance",
                cell: (member) => {
                  const status = local[member.studentId];
                  return (
                    <div
                      role="group"
                      aria-label={`Attendance for ${member.name}`}
                      className="inline-flex w-fit rounded-lg border border-border bg-secondary p-0.5"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <SegmentButton
                        active={status === "present"}
                        tone="present"
                        onClick={() => handleStatusChange(member.studentId, "present")}
                      >
                        Present
                      </SegmentButton>
                      <SegmentButton
                        active={status === "absent"}
                        tone="absent"
                        onClick={() => handleStatusChange(member.studentId, "absent")}
                      >
                        Absent
                      </SegmentButton>
                    </div>
                  );
                },
                mobileRenderer: (member) => {
                  const status = local[member.studentId];
                  return (
                    <div
                      role="group"
                      aria-label={`Attendance for ${member.name}`}
                      className="inline-flex w-full rounded-lg border border-border bg-secondary p-0.5"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <SegmentButton
                        active={status === "present"}
                        tone="present"
                        onClick={() => handleStatusChange(member.studentId, "present")}
                      >
                        Present
                      </SegmentButton>
                      <SegmentButton
                        active={status === "absent"}
                        tone="absent"
                        onClick={() => handleStatusChange(member.studentId, "absent")}
                      >
                        Absent
                      </SegmentButton>
                    </div>
                  );
                },
              },
              {
                header: "Marked at",
                mobilePriority: "secondary",
                cell: (member) => (
                  <span className="text-caption tabular-nums text-text-subtle">
                    {member.markedAt
                      ? new Date(member.markedAt).toLocaleString(undefined, {
                          day: "numeric",
                          month: "short",
                          hour: "numeric",
                          minute: "2-digit",
                        })
                      : "Not marked"}
                  </span>
                ),
              },
            ]}
            rows={members}
            getRowKey={(member) => member.studentId}
            minWidthClassName="min-w-[760px]"
            emptyState={
              search
                ? "No students found. Try a different name or admission number."
                : "No students found. This club has no approved members yet."
            }
          />
        </div>

        {pagination.total > 0 && (
          <div className="flex flex-col gap-3 border-t border-border-subtle px-5 py-4 sm:flex-row sm:items-center sm:justify-between md:px-6">
            <p className="text-label text-text-muted">
              Showing{" "}
              <span className="font-semibold text-text">
                {startItem}-{endItem}
              </span>{" "}
              of{" "}
              <span className="font-semibold text-text">{pagination.total}</span>{" "}
              students
            </p>

            <div className="flex flex-wrap items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setPage((p) => p - 1)}
                disabled={!pagination.hasPreviousPage || isFetching}
              >
                <ChevronLeft className="h-4 w-4" />
                Previous
              </Button>
              <span className="px-2 text-label tabular-nums text-text-muted">
                {pagination.page} of {pagination.totalPages}
              </span>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setPage((p) => p + 1)}
                disabled={!pagination.hasNextPage || isFetching}
              >
                Next
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          </div>
        )}
      </Card>

      {/* Sticky save bar: appears only when there are unsaved changes */}
      {changes.length > 0 && (
        <div
          role="region"
          aria-label="Unsaved changes"
          className="sticky bottom-4 z-20 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-surface px-5 py-3.5 shadow-lg"
        >
          <p className="flex items-center gap-2.5 text-label font-semibold text-text">
            <span className="h-2.5 w-2.5 rounded-full bg-accent" />
            {changes.length} unsaved {changes.length === 1 ? "change" : "changes"}
          </p>

          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              onClick={handleDiscard}
              disabled={saveMutation.isPending}
            >
              Discard
            </Button>
            <Button onClick={handleSave} disabled={saveMutation.isPending}>
              {saveMutation.isPending ? (
                <>
                  <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />
                  Saving…
                </>
              ) : (
                "Save attendance"
              )}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

function BackLink({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="mb-4 inline-flex items-center gap-1.5 text-label font-medium text-text-muted transition-colors hover:text-primary"
    >
      <ArrowLeft className="h-4 w-4" />
      Back to attendance reports
    </button>
  );
}

function StatTile({
  icon: Icon,
  label,
  value,
  tone = "text-white",
}: {
  icon: LucideIcon;
  label: string;
  value: number;
  tone?: string;
}) {
  return (
    <div className="flex items-center gap-3 rounded-2xl border border-white/15 bg-white/10 p-4 backdrop-blur-sm">
      <div
        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/10 ${tone}`}
      >
        <Icon className="h-5 w-5" />
      </div>
      <div>
        <p className="text-heading font-extrabold leading-none tabular-nums">
          {value}
        </p>
        <p className="mt-1 text-caption text-white/70">{label}</p>
      </div>
    </div>
  );
}

function SegmentButton({
  active,
  tone,
  onClick,
  children,
}: {
  active: boolean;
  tone: "present" | "absent";
  onClick: () => void;
  children: React.ReactNode;
}) {
  const activeStyle =
    tone === "present"
      ? "bg-green-600 text-white shadow-sm"
      : "bg-red-600 text-white shadow-sm";

  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`min-w-0 flex-1 rounded-md px-4 py-2 text-caption font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30 ${
        active ? activeStyle : "text-text-muted hover:text-text"
      }`}
    >
      {children}
    </button>
  );
}
