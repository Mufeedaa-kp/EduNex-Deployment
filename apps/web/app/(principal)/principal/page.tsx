"use client";

import { useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { Building2, Clock3, GraduationCap, Users } from "lucide-react";
import { authClient } from "@/lib/auth-client";
import { getPrincipalDashboard } from "@/features/principal/api/principal";
import { DashboardBarChart, DashboardError, DashboardSkeleton, DonutChart, RecentList, StatCard } from "@/components/dashboard";
import Card from "@/components/ui/card";
import { ResponsiveDataTable, type DataTableColumn } from "@/components/ui/data-table";

export default function PrincipalDashboardPage() {
  const router = useRouter();
  const { data: session, isPending: checkingSession } = authClient.useSession();

  useEffect(() => {
    if (!checkingSession && !session) router.replace("/login");
  }, [checkingSession, session, router]);

  const { data, isPending, isError, error, refetch } = useQuery({
    queryKey: ["principal", "dashboard"],
    queryFn: getPrincipalDashboard,
    enabled: !!session && !checkingSession,
    retry: false,
  });

  if (checkingSession || isPending) return <DashboardSkeleton stats={4} charts={2} />;
  if (!session) return <p className="py-10 text-text-muted">Redirecting to login...</p>;
  if (isError || !data?.data) {
    return (
      <DashboardError
        message={error instanceof Error ? error.message : "Unable to load overview."}
        onRetry={() => void refetch()}
      />
    );
  }

  const d = data.data;
  const stats = d.stats;

  type DepartmentSummaryRow = (typeof d.departmentSummaries)[number];
  type FacultyOverviewRow = (typeof d.facultyOverview)[number];

  const departmentColumns: DataTableColumn<DepartmentSummaryRow>[] = [
    { header: "Department", mobilePriority: "primary", cell: (row) => <span className="font-medium text-text">{row.departmentName}</span> },
    { header: "HOD", mobilePriority: "secondary", cell: (row) => <span className="text-text-muted">{row.hodName ?? "Unassigned"}</span> },
    { header: "Faculty", mobilePriority: "secondary", cell: (row) => row.facultyCount },
    { header: "Students", mobilePriority: "secondary", cell: (row) => row.studentCount },
  ];

  const facultyColumns: DataTableColumn<FacultyOverviewRow>[] = [
    { header: "Name", mobilePriority: "primary", cell: (row) => <span className="font-medium text-text">{row.name}</span> },
    { header: "Department", mobilePriority: "secondary", cell: (row) => <span className="text-text-muted">{row.departmentName ?? "—"}</span> },
    { header: "Designation", mobilePriority: "secondary", cell: (row) => <span className="text-text-muted">{row.designation ?? "—"}</span> },
    { header: "Role", mobilePriority: "secondary", cell: (row) => <span className="capitalize text-text-muted">{row.role}</span> },
  ];

  return (
    <div className="space-y-6">
      <section>
        <p className="text-caption font-semibold uppercase tracking-wider text-text-muted">Principal Workspace</p>
        <h1 className="mt-1 text-heading font-extrabold text-text">College Overview</h1>
        <p className="mt-1 text-label text-text-muted">
          {d.designation || "Principal"} · Employee ID: {d.employeeId ?? "—"}
        </p>
      </section>

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard title="Total Students" value={stats.totalStudents} icon={<Users size={20} />} tint="primary" />
        <StatCard title="Total Faculty" value={stats.totalFaculty} icon={<GraduationCap size={20} />} tint="accent" />
        <StatCard title="Departments" value={stats.totalDepartments} icon={<Building2 size={20} />} tint="secondary" />
        <StatCard title="Pending Approvals" value={stats.pendingApprovals} icon={<Clock3 size={20} />} tint="neutral" />
      </section>

      <section className="grid gap-6 xl:grid-cols-3">
        <Card padding="lg" className="xl:col-span-2">
          <h2 className="text-subheading font-bold text-text">Students per department</h2>
          <p className="mt-1 text-caption text-text-muted">Enrolled student distribution across departments.</p>
          {d.studentsPerDepartment.length === 0 ? (
            <div className="mt-4 flex h-64 items-center justify-center rounded-xl border border-dashed border-border text-label text-text-muted">No department data.</div>
          ) : (
            <div className="mt-4">
              <DashboardBarChart
                data={d.studentsPerDepartment}
                xKey="name"
                bars={[{ dataKey: "students", name: "Students", color: "var(--color-primary)" }]}
              />
            </div>
          )}
        </Card>

        <Card padding="lg">
          <h2 className="text-subheading font-bold text-text">Faculty by department</h2>
          <p className="mt-1 text-caption text-text-muted">Active HODs and faculty.</p>
          {d.facultyByDepartment.every((x) => x.value === 0) ? (
            <div className="mt-4 flex h-64 items-center justify-center rounded-xl border border-dashed border-border text-label text-text-muted">No faculty data.</div>
          ) : (
            <>
              <DonutChart
                data={d.facultyByDepartment}
                centerValue={stats.totalFaculty}
                centerLabel="Faculty"
              />
              <ul className="mt-2 space-y-1 text-caption text-text-muted">
                {d.facultyByDepartment.map((item) => (
                  <li key={item.name} className="flex items-center justify-between">
                    <span className="truncate">{item.name}</span>
                    <span className="font-medium text-text">{item.value}</span>
                  </li>
                ))}
              </ul>
            </>
          )}
        </Card>
      </section>

      <section className="grid gap-6 xl:grid-cols-3">
        <Card padding="lg" className="xl:col-span-2 min-w-0">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0">
              <h2 className="text-subheading font-bold text-text">Departments</h2>
              <p className="mt-1 text-caption text-text-muted">Department overview and leadership.</p>
            </div>
            <Link href="/principal/departments" className="text-caption font-semibold text-primary hover:underline">View all</Link>
          </div>
          <ResponsiveDataTable
            columns={departmentColumns}
            rows={d.departmentSummaries}
            getRowKey={(row) => row.departmentId}
            minWidthClassName="min-w-[560px]"
            emptyState="No departments found."
          />
        </Card>

        <RecentList
          title="Needs your attention"
          description="Pending approvals and open issues."
          items={[
            ...d.needsAttention.pendingEventApprovals.map((e) => ({ ...e, kind: "event" as const })),
            ...d.needsAttention.openIssues.map((i) => ({ ...i, kind: "issue" as const })),
          ].slice(0, 6)}
          keyExtractor={(item) => `${item.kind}-${item.id}`}
          emptyMessage="No pending items."
          renderItem={(item) => (
            <Link
              href={item.kind === "event" ? "/principal/approvals" : "/principal/issues"}
              className="flex items-start justify-between gap-3 rounded-xl border border-border bg-surface px-3 py-2.5 transition hover:bg-secondary"
            >
              <div className="min-w-0">
                <p className="truncate text-label font-medium text-text">{item.title}</p>
                <p className="text-caption text-text-muted">{item.kind === "event" ? "Event approval" : "Open issue"}</p>
              </div>
              <span className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold ${item.kind === "event" ? "bg-accent-subtle text-accent" : "bg-primary-subtle text-primary"}`}>
                {item.kind === "event" ? "Approval" : "Issue"}
              </span>
            </Link>
          )}
        />
      </section>

      <section>
        <Card padding="lg" className="min-w-0">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0">
              <h2 className="text-subheading font-bold text-text">Faculty overview</h2>
              <p className="mt-1 text-caption text-text-muted">HODs and faculty across the college.</p>
            </div>
            <Link href="/principal/staff" className="text-caption font-semibold text-primary hover:underline">View all</Link>
          </div>
          <ResponsiveDataTable
            columns={facultyColumns}
            rows={d.facultyOverview}
            getRowKey={(row) => row.id}
            minWidthClassName="min-w-[520px]"
            emptyState="No faculty records found."
          />
        </Card>
      </section>
    </div>
  );
}
