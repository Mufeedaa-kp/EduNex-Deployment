"use client";

import { useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Building2, CalendarCheck, GraduationCap, UserCheck, Users } from "lucide-react";
import { authClient } from "@/lib/auth-client";
import Card from "@/components/ui/card";
import { useHodDashboard } from "@/features/hod/api/hod-query";
import { DashboardBarChart, DashboardError, DashboardSkeleton, RecentList, StatCard } from "@/components/dashboard";

export default function HodDashboardPage() {
  const router = useRouter();
  const { data: session, isPending: checkingSession } = authClient.useSession();
  const { data: dashboard, isPending, isError, error, refetch } = useHodDashboard(!!session && !checkingSession);

  useEffect(() => {
    if (!checkingSession && !session?.user) router.replace("/login");
  }, [checkingSession, session, router]);

  if (checkingSession || isPending) return <DashboardSkeleton stats={4} charts={1} />;
  if (!session?.user) return <p className="py-10 text-text-muted">Redirecting to login...</p>;
  if (isError || !dashboard) {
    return <DashboardError message={error instanceof Error ? error.message : "Unable to load overview."} onRetry={() => void refetch()} />;
  }

  const attendance = (dashboard.attendanceBySubject ?? []).map((r) => ({
    name: `S${r.semester} ${r.subjectName.length > 14 ? `${r.subjectName.slice(0, 14)}…` : r.subjectName}`,
    percentage: r.percentage,
  }));

  return (
    <div className="space-y-6">
      <Card padding="lg">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-4">
            <div className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-primary-subtle text-primary">
              <Building2 size={24} />
            </div>
            <div>
              <p className="text-caption font-semibold uppercase tracking-wider text-text-muted">HOD Workspace</p>
              <h1 className="text-heading font-extrabold text-text">{dashboard.department?.name ?? "Department not assigned"}</h1>
              <p className="text-label text-text-muted">
                Code: {dashboard.department?.code ?? "—"} · {dashboard.totalStudents} students · {dashboard.totalStaff} staff · {dashboard.pendingApprovals} pending approvals
              </p>
            </div>
          </div>
        </div>
      </Card>

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard title="Students" value={dashboard.totalStudents} icon={<Users size={20} />} tint="primary" />
        <StatCard title="Faculty" value={dashboard.totalStaff} icon={<GraduationCap size={20} />} tint="secondary" />
        <StatCard title="Coordinators" value={dashboard.totalCoordinators} icon={<UserCheck size={20} />} tint="accent" />
        <StatCard title="Pending Approvals" value={dashboard.pendingApprovals} icon={<CalendarCheck size={20} />} tint="neutral" />
      </section>

      <section className="grid gap-6 xl:grid-cols-3">
        <Card padding="lg" className="xl:col-span-2">
          <h2 className="text-subheading font-bold text-text">Class attendance by subject</h2>
          <p className="mt-1 text-caption text-text-muted">Average attendance percentage per subject/semester.</p>
          {attendance.length === 0 ? (
            <div className="mt-4 flex h-64 items-center justify-center rounded-xl border border-dashed border-border text-label text-text-muted">No attendance records yet.</div>
          ) : (
            <div className="mt-4">
              <DashboardBarChart
                data={attendance}
                xKey="name"
                yDomain={[0, 100]}
                bars={[{ dataKey: "percentage", name: "Attendance %", color: "var(--color-primary)" }]}
              />
            </div>
          )}
        </Card>

        <RecentList
          title="Low attendance"
          description="Subjects/semesters below 75%."
          items={dashboard.lowAttendance ?? []}
          keyExtractor={(i) => `${i.subjectId}-${i.semester}`}
          emptyMessage="No low-attendance subjects."
          renderItem={(i) => (
            <div className="flex items-center justify-between gap-3 rounded-xl border border-border bg-surface px-3 py-2.5">
              <div className="min-w-0">
                <p className="truncate text-label font-medium text-text">{i.subjectName}</p>
                <p className="text-caption text-text-muted">Semester {i.semester} · {i.attended}/{i.total}</p>
              </div>
              <span className="rounded-full bg-accent-subtle px-2 py-0.5 text-caption font-semibold text-accent">{i.percentage}%</span>
            </div>
          )}
        />
      </section>

      <section className="grid gap-6 xl:grid-cols-2">
        <RecentList
          title="Pending event approvals"
          description="Events waiting for review."
          action={<Link href="/hod/approvals" className="text-caption font-semibold text-primary hover:underline">Review</Link>}
          items={dashboard.pendingEvents ?? []}
          keyExtractor={(e) => e.id}
          emptyMessage="No pending event approvals."
          renderItem={(e) => (
            <Link href="/hod/approvals" className="block rounded-xl border border-border bg-surface px-3 py-2.5 transition hover:bg-secondary">
              <p className="truncate text-label font-medium text-text">{e.title}</p>
              <p className="text-caption text-text-muted">{e.clubName}</p>
            </Link>
          )}
        />
        <RecentList
          title="Latest issues"
          description="Open or in-progress department issues."
          action={<Link href="/hod/issues" className="text-caption font-semibold text-primary hover:underline">View all</Link>}
          items={dashboard.latestIssues ?? []}
          keyExtractor={(i) => i.id}
          emptyMessage="No open issues."
          renderItem={(i) => (
            <Link href="/hod/issues" className="flex items-center justify-between gap-3 rounded-xl border border-border bg-surface px-3 py-2.5 transition hover:bg-secondary">
              <span className="truncate text-label font-medium text-text">{i.title}</span>
              <span className="shrink-0 rounded-full bg-primary-subtle px-2 py-0.5 text-[11px] font-semibold text-primary capitalize">{i.status.replace("_", " ")}</span>
            </Link>
          )}
        />
      </section>
    </div>
  );
}
