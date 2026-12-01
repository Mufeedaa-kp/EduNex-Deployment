"use client";

import Link from "next/link";
import { useTeacherDashboardQuery } from "@/features/teacher/api/teacher-query";
import { DashboardBarChart, DashboardError, DashboardSkeleton, ProgressBar, RecentList, StatCard } from "@/components/dashboard";
import Card from "@/components/ui/card";

export default function TeacherDashboardPage() {
  const { data, isLoading, isError, error, refetch } = useTeacherDashboardQuery();

  if (isLoading) return <DashboardSkeleton stats={4} charts={1} />;
  if (isError || !data) {
    return <DashboardError message={error instanceof Error ? error.message : "Unable to load dashboard."} onRetry={() => void refetch()} />;
  }

  const sessions = (data.sessionsLast30Days ?? []).map((d) => ({ date: d.date.slice(5), sessions: d.sessions }));

  return (
    <div className="space-y-6">
      <section>
        <p className="text-caption font-semibold uppercase tracking-wider text-text-muted">Teacher Workspace</p>
        <h1 className="mt-1 text-heading font-extrabold text-text">Welcome back</h1>
        <p className="mt-1 text-label text-text-muted">{data.teacher.departmentName ?? "Department not available"}</p>
      </section>

      <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard title="My Students" value={data.totalStudents} tint="primary" />
        <StatCard title="My Subjects" value={data.totalSubjects ?? 0} tint="secondary" />
        <StatCard title="Study Materials" value={data.totalMaterials} tint="accent" />
        <StatCard title="Sessions This Month" value={data.sessionsThisMonth ?? 0} tint="neutral" />
      </section>

      <section className="grid gap-6 xl:grid-cols-3">
        <Card padding="lg" className="xl:col-span-2">
          <div className="mb-4 flex items-center justify-between gap-3">
            <div>
              <h2 className="text-subheading font-bold text-text">My subjects</h2>
              <p className="mt-1 text-caption text-text-muted">Attendance health and last session.</p>
            </div>
            <Link href="/teacher/class-attendance" className="text-caption font-semibold text-primary hover:underline">View all</Link>
          </div>
          {(data.subjects ?? []).length === 0 ? (
            <div className="rounded-xl border border-dashed border-border px-4 py-10 text-center text-label text-text-muted">No subjects assigned.</div>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2">
              {(data.subjects ?? []).map((s) => (
                <div key={s.subjectId} className="rounded-xl border border-border bg-surface p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-text">{s.name}</p>
                      <p className="text-caption text-text-muted">{s.code} · Sem {s.semester}</p>
                    </div>
                    <span className="shrink-0 text-caption text-text-muted">{s.lastSessionDate ? s.lastSessionDate : "No session"}</span>
                  </div>
                  <ProgressBar
                    className="mt-3"
                    value={s.attendancePercentage}
                    label="Attendance"
                    tone={s.attendancePercentage < 75 ? "danger" : "primary"}
                  />
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card padding="lg">
          <h2 className="text-subheading font-bold text-text">Sessions (30 days)</h2>
          <p className="mt-1 text-caption text-text-muted">Your class sessions per day.</p>
          {sessions.length === 0 ? (
            <div className="mt-4 flex h-56 items-center justify-center rounded-xl border border-dashed border-border text-label text-text-muted">No sessions in last 30 days.</div>
          ) : (
            <div className="mt-4">
              <DashboardBarChart
                data={sessions}
                xKey="date"
                height={240}
                bars={[{ dataKey: "sessions", name: "Sessions", color: "var(--color-accent)" }]}
              />
            </div>
          )}
        </Card>
      </section>

      <section className="grid gap-6 xl:grid-cols-2">
        <RecentList
          title="Recent study materials"
          description="Latest materials in your department."
          action={<Link href="/teacher/study-materials" className="text-caption font-semibold text-primary hover:underline">View all</Link>}
          items={data.recentMaterials ?? []}
          keyExtractor={(m) => m.id}
          emptyMessage="No study materials yet."
          renderItem={(m) => (
            <Link href="/teacher/study-materials" className="flex items-center justify-between gap-3 rounded-xl border border-border bg-surface px-3 py-2.5 transition hover:bg-secondary">
              <span className="truncate text-label font-medium text-text">{m.title}</span>
              <span className="shrink-0 text-caption text-text-muted capitalize">{m.visibility}</span>
            </Link>
          )}
        />
        <RecentList
          title="Latest issues"
          description="Issues you reported."
          action={<Link href="/teacher/issues" className="text-caption font-semibold text-primary hover:underline">View all</Link>}
          items={data.latestIssues ?? []}
          keyExtractor={(i) => i.id}
          emptyMessage="No open issues."
          renderItem={(i) => (
            <Link href="/teacher/issues" className="flex items-center justify-between gap-3 rounded-xl border border-border bg-surface px-3 py-2.5 transition hover:bg-secondary">
              <span className="truncate text-label font-medium text-text">{i.title}</span>
              <span className="shrink-0 rounded-full bg-primary-subtle px-2 py-0.5 text-[11px] font-semibold text-primary capitalize">{i.status.replace("_", " ")}</span>
            </Link>
          )}
        />
      </section>
    </div>
  );
}
