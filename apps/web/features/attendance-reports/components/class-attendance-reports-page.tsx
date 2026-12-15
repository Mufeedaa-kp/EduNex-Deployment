"use client";

import { useEffect, useMemo, useState } from "react";
import { isAxiosError } from "axios";

import Button from "@/components/ui/button";
import Card from "@/components/ui/card";
import PageLoader from "@/components/ui/page-loader";
import Input from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { ResponsiveDataTable } from "@/components/ui/data-table";
import Select from "@/components/ui/select";
import {
  useAttendanceOverviewQuery,
  useAttendanceSubjectsQuery,
  useStudentAttendanceDetailQuery,
  useStudentAttendanceReportsQuery,
} from "@/features/attendance-reports/api/attendance-reports-query";
import type { AttendanceOverview } from "@/features/attendance-reports/api/attendance-reports";
import { useDepartment } from "@/features/departments/api/department-query";
import { useAccess } from "@/lib/navigation/access";

function getErrorMessage(error: unknown): string {
  if (isAxiosError(error)) {
    const msg = (error.response?.data as { message?: string } | undefined)
      ?.message;
    if (error.response?.status === 401) return "Please sign in to continue.";
    if (typeof msg === "string" && msg) return msg;
    if (error.response?.status === 403) return "You don't have access.";
  }
  return error instanceof Error ? error.message : "Something went wrong.";
}

function InlineBanner({
  message,
  onRetry,
}: {
  message: string;
  onRetry?: () => void;
}) {
  return (
    <div
      role="alert"
      className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
    >
      <span>{message}</span>
      {onRetry && (
        <Button variant="outline" size="sm" onClick={onRetry}>
          Try again
        </Button>
      )}
    </div>
  );
}

function SummaryCards({
  overview,
  isLoading,
  isError,
  error,
  onRetry,
  scopeLabel,
}: {
  overview: AttendanceOverview | undefined;
  isLoading: boolean;
  isError: boolean;
  error: unknown;
  onRetry: () => void;
  scopeLabel: string;
}) {
  if (isError) {
    return <InlineBanner message={getErrorMessage(error)} onRetry={onRetry} />;
  }

  if (isLoading || !overview) {
    return (
      <div className="grid gap-4 sm:grid-cols-3">
        {Array.from({ length: 3 }).map((_, index) => (
          <Card key={index} className="space-y-3">
            <Skeleton className="h-4 w-24" />
            <Skeleton className="h-8 w-16" />
            <Skeleton className="h-3 w-32" />
          </Card>
        ))}
      </div>
    );
  }

  const cards = [
    {
      label: "Students",
      value: overview.students.toLocaleString(),
      hint: overview.departmentName ?? scopeLabel,
    },
    {
      label: "Average attendance",
      value: `${overview.averagePercentage}%`,
      hint: `${overview.attended} of ${overview.total} records attended`,
    },
    {
      label: "Below 75%",
      value: overview.belowThreshold.toLocaleString(),
      hint: "Students under the attendance threshold",
    },
  ];

  return (
    <div className="grid gap-4 sm:grid-cols-3">
      {cards.map((card) => (
        <Card key={card.label}>
          <p className="text-xs font-semibold uppercase text-text-muted">{card.label}</p>
          <p className="mt-2 text-2xl font-semibold text-text">{card.value}</p>
          <p className="mt-1 truncate text-xs text-text-muted">{card.hint}</p>
        </Card>
      ))}
    </div>
  );
}

function StudentDetailDialog({
  studentId,
  semester,
  departmentId,
  onClose,
}: {
  studentId: number | null;
  semester: number | undefined;
  departmentId: number | undefined;
  onClose: () => void;
}) {
  const params = useMemo(() => ({ semester, departmentId }), [semester, departmentId]);
  const { data, isLoading, isError, error, refetch } =
    useStudentAttendanceDetailQuery(studentId, params, studentId !== null);

  if (studentId === null) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="student-report-title"
        className="flex max-h-[85vh] w-full max-w-3xl flex-col rounded-2xl border border-border bg-surface p-6 shadow-xl"
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 id="student-report-title" className="text-xl font-semibold text-text">
              Attendance breakdown
            </h2>
            <p className="mt-1 text-sm text-text-muted">
              {data?.student.name ?? "Loading student details..."}
            </p>
          </div>
          <Button variant="secondary" size="sm" onClick={onClose}>
            Close
          </Button>
        </div>

        <div className="mt-5 min-h-0 flex-1 overflow-y-auto">
          {isLoading ? (
            <div className="space-y-3">
              {Array.from({ length: 4 }).map((_, index) => (
                <Skeleton key={index} className="h-14 w-full" />
              ))}
            </div>
          ) : isError ? (
            <InlineBanner message={getErrorMessage(error)} onRetry={() => void refetch()} />
          ) : !data || data.subjects.length === 0 ? (
            <Card className="text-center">
              <p className="font-medium">No attendance recorded</p>
              <p className="mt-2 text-sm text-text-muted">
                This student has no class attendance for the selected filters.
              </p>
            </Card>
          ) : (
            <>
              <div className="mb-4 flex flex-wrap gap-3 text-sm">
                <span className="rounded-lg bg-secondary px-3 py-2">Roll: {data.student.admissionNumber}</span>
                <span className="rounded-lg bg-secondary px-3 py-2">Semester: {data.student.semester}</span>
                <span className="rounded-lg bg-secondary px-3 py-2">
                  Overall: {data.overall.attended}/{data.overall.total} ({data.overall.percentage}%)
                </span>
              </div>
              <ResponsiveDataTable
                columns={[
                  { header: "Subject", mobilePriority: "primary", cell: (subject) => <span className="font-medium text-text">{subject.subjectName}</span> },
                  { header: "Code", mobilePriority: "secondary", cell: (subject) => <span className="text-text-muted">{subject.subjectCode}</span> },
                  { header: "Sem", mobilePriority: "secondary", cell: (subject) => <span className="text-text-muted">{subject.semester}</span> },
                  { header: "Attended", mobilePriority: "secondary", cell: (subject) => `${subject.attended}/${subject.total}` },
                  {
                    header: "Percentage",
                    mobilePriority: "secondary",
                    cell: (subject) => (
                      <span className={subject.belowThreshold ? "font-semibold text-red-700" : "font-semibold text-text"}>
                        {subject.percentage}%
                      </span>
                    ),
                  },
                ]}
                rows={data.subjects}
                getRowKey={(subject) => subject.subjectId}
                minWidthClassName="min-w-[560px]"
                emptyState="No attendance recorded."
              />
            </>
          )}
        </div>
      </section>
    </div>
  );
}

export function ClassAttendanceReportsPage({
  showDepartmentFilter = false,
  description,
}: {
  showDepartmentFilter?: boolean;
  description: string;
}) {
  const { can, isPending: accessPending } = useAccess();
  const canView = can("class_attendance", "report");

  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [semester, setSemester] = useState("");
  const [departmentId, setDepartmentId] = useState("");
  const [subjectId, setSubjectId] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [belowThreshold, setBelowThreshold] = useState(false);
  const [page, setPage] = useState(1);
  const [selectedStudentId, setSelectedStudentId] = useState<number | null>(null);

  const departmentsQuery = useDepartment(showDepartmentFilter && canView);

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(search.trim()), 300);
    return () => clearTimeout(timer);
  }, [search]);

  const selectedDepartmentId = showDepartmentFilter && departmentId ? Number(departmentId) : undefined;
  const overviewParams = useMemo(
    () => ({ semester: semester ? Number(semester) : undefined, departmentId: selectedDepartmentId }),
    [semester, selectedDepartmentId],
  );
  const subjectParams = useMemo(
    () => ({
      semester: semester ? Number(semester) : undefined,
      departmentId: selectedDepartmentId,
      from: from || undefined,
      to: to || undefined,
    }),
    [semester, selectedDepartmentId, from, to],
  );
  const overviewQuery = useAttendanceOverviewQuery(overviewParams, canView);
  const subjectsQuery = useAttendanceSubjectsQuery(subjectParams, canView);

  const effectiveSubjectId = useMemo(
    () =>
      subjectId && subjectsQuery.data && !subjectsQuery.data.some((s) => String(s.subjectId) === subjectId)
        ? ""
        : subjectId,
    [subjectId, subjectsQuery.data],
  );

  const studentParams = useMemo(
    () => ({
      search: debouncedSearch || undefined,
      semester: semester ? Number(semester) : undefined,
      departmentId: selectedDepartmentId,
      subjectId: effectiveSubjectId ? Number(effectiveSubjectId) : undefined,
      from: from || undefined,
      to: to || undefined,
      belowThreshold,
      sort: "percentage" as const,
      order: "desc" as const,
      page,
      limit: 10,
    }),
    [debouncedSearch, semester, selectedDepartmentId, effectiveSubjectId, from, to, belowThreshold, page],
  );

  const studentsQuery = useStudentAttendanceReportsQuery(studentParams, canView);

  const clearFilters = () => {
    setSearch("");
    setSemester("");
    setDepartmentId("");
    setSubjectId("");
    setFrom("");
    setTo("");
    setBelowThreshold(false);
    setPage(1);
  };

  if (accessPending) return <PageLoader />;

  if (!canView) {
    return (
      <Card className="p-6">
        <h1 className="text-xl font-semibold">Class Attendance Reports</h1>
        <p className="mt-2 text-text-muted">You don&apos;t have access.</p>
      </Card>
    );
  }

  const students = studentsQuery.data?.students ?? [];
  const pagination = studentsQuery.data?.pagination;

  return (
    <div className="mx-auto w-full max-w-6xl space-y-6 p-4 sm:p-6">
      <div className="min-w-0">
        <h1 className="text-2xl font-semibold text-text">Class Attendance Reports</h1>
        <p className="mt-1 text-sm text-text-muted">{description}</p>
      </div>

      <SummaryCards
        overview={overviewQuery.data}
        isLoading={overviewQuery.isLoading}
        isError={overviewQuery.isError}
        error={overviewQuery.error}
        onRetry={() => void overviewQuery.refetch()}
        scopeLabel={showDepartmentFilter ? "All departments" : "Your department"}
      />

      <Card className="space-y-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <Input
            type="search"
            value={search}
            onChange={(event) => { setSearch(event.target.value); setPage(1); }}
            placeholder="Search by name or roll number"
            aria-label="Search students"
            className="w-full min-w-0"
          />
          {showDepartmentFilter && (
            <select
              value={departmentId}
              onChange={(event) => { setDepartmentId(event.target.value); setSubjectId(""); setPage(1); }}
              aria-label="Filter by department"
              className="h-10 w-full appearance-none truncate rounded-lg border border-border bg-surface pl-3 pr-10 text-sm outline-none focus:border-primary"
            >
              <option value="">All departments</option>
              {(departmentsQuery.data ?? []).map((dept) => (
                <option key={dept.id} value={dept.id}>{dept.name}</option>
              ))}
            </select>
          )}
          <select
            value={semester}
            onChange={(event) => { setSemester(event.target.value); setPage(1); }}
            aria-label="Filter by semester"
           className="h-10 w-full appearance-none truncate rounded-lg border border-border bg-surface pl-3 pr-10 text-sm outline-none focus:border-primary"
          >
            <option value="">All semesters</option>
            {Array.from({ length: 12 }, (_, index) => index + 1).map((value) => (
              <option key={value} value={value}>Semester {value}</option>
            ))}
          </select>
          <select
            value={effectiveSubjectId}
            onChange={(event) => { setSubjectId(event.target.value); setPage(1); }}
            aria-label="Filter by subject"
className="h-10 w-full appearance-none truncate rounded-lg border border-border bg-surface pl-3 pr-10 text-sm outline-none focus:border-primary"
>
            <option value="">All subjects</option>
            {subjectsQuery.data?.map((subject) => (
              <option key={subject.subjectId} value={subject.subjectId}>
                {subject.subjectCode} - {subject.subjectName}
              </option>
            ))}
          </select>
          <Input type="date" value={from} onChange={(event) => { setFrom(event.target.value); setPage(1); }} aria-label="Attendance from date" className="w-full min-w-0" />
          <Input type="date" value={to} onChange={(event) => { setTo(event.target.value); setPage(1); }} aria-label="Attendance to date" className="w-full min-w-0" />
          <label className="flex min-h-10 items-center gap-2 text-sm text-text">
            <input
              type="checkbox"
              checked={belowThreshold}
              onChange={(event) => { setBelowThreshold(event.target.checked); setPage(1); }}
              className="h-4 w-4 rounded border-border"
            />
            <span>Below 75% only</span>
          </label>
        </div>

        {subjectsQuery.isError && (
          <InlineBanner message={getErrorMessage(subjectsQuery.error)} onRetry={() => void subjectsQuery.refetch()} />
        )}
        {subjectsQuery.isLoading && (
          <div className="grid gap-2 sm:grid-cols-3">
            {Array.from({ length: 3 }).map((_, index) => <Skeleton key={index} className="h-10 w-full" />)}
          </div>
        )}
        <Button variant="secondary" size="sm" onClick={clearFilters} className="w-full sm:w-auto">Clear filters</Button>
      </Card>

      {studentsQuery.isError ? (
        <InlineBanner message={getErrorMessage(studentsQuery.error)} onRetry={() => void studentsQuery.refetch()} />
      ) : (
        <ResponsiveDataTable
          columns={[
            { header: "Student", mobilePriority: "primary", cell: (student) => <span className="font-medium text-text">{student.name}</span> },
            { header: "Roll number", mobilePriority: "secondary", cell: (student) => <span className="text-text-muted">{student.admissionNumber}</span> },
            { header: "Semester", mobilePriority: "secondary", cell: (student) => <span className="text-text-muted">{student.semester}</span> },
            { header: "Attended", mobilePriority: "secondary", cell: (student) => `${student.attended}/${student.total}` },
            {
              header: "Percentage",
              mobilePriority: "secondary",
              cell: (student) => (
                <span className={student.belowThreshold ? "font-semibold text-red-700" : "font-semibold text-text"}>
                  {student.percentage}%
                </span>
              ),
            },
          ]}
          rows={students}
          loading={studentsQuery.isLoading}
          getRowKey={(student) => student.studentId}
          minWidthClassName="min-w-[720px]"
          emptyState="No students found. Try a different search or filter combination."
          rowActions={() => [
            { label: "View details", onClick: (row) => setSelectedStudentId(row.studentId) },
          ]}
        />
      )}

      {pagination && pagination.totalPages > 1 && (
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm text-text-muted">Page {pagination.page} of {pagination.totalPages} · {pagination.total} total</p>
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" size="sm" disabled={page <= 1} onClick={() => setPage((current) => current - 1)}>Previous</Button>
            <Button variant="secondary" size="sm" disabled={page >= pagination.totalPages} onClick={() => setPage((current) => current + 1)}>Next</Button>
          </div>
        </div>
      )}

      <StudentDetailDialog
        studentId={selectedStudentId}
        semester={overviewParams.semester}
        departmentId={overviewParams.departmentId}
        onClose={() => setSelectedStudentId(null)}
      />
    </div>
  );
}

