"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { CalendarDays, ClipboardList, Users } from "lucide-react";
import { useCoordinatorDashboardQuery } from "@/features/coordinator/api/coordinator-query";
import { DashboardBarChart, DashboardError, DashboardSkeleton, DonutChart, RecentList, StatCard } from "@/components/dashboard";
import Card from "@/components/ui/card";

export default function CoordinatorDashboardPage() {
  const { data, isLoading, isError, error, refetch } = useCoordinatorDashboardQuery();
  const [clubId, setClubId] = useState<number | "all">("all");

  const filteredEvents = useMemo(() => {
    const events = data?.upcomingEvents ?? [];
    return clubId === "all" ? events : events.filter((e) => e.clubName === data?.clubs.find((c) => c.id === clubId)?.name);
  }, [data, clubId]);

  if (isLoading) return <DashboardSkeleton stats={3} charts={2} />;
  if (isError || !data) {
    return <DashboardError message={error instanceof Error ? error.message : "Unable to load dashboard."} onRetry={() => void refetch()} />;
  }

  const selectedClub = clubId === "all" ? null : data.clubs.find((c) => c.id === clubId);
  const title = selectedClub ? selectedClub.name : data.clubs.length === 1 ? data.clubs[0].name : "My Clubs";

  return (
    <div className="space-y-6">
      <Card padding="lg">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-caption font-semibold uppercase tracking-wider text-text-muted">Club Coordinator</p>
            <h1 className="text-heading font-extrabold text-text">{title}</h1>
            <p className="text-label text-text-muted">{data.stats.memberCount} approved members across coordinated clubs</p>
          </div>
          {data.clubs.length > 1 ? (
            <select
              value={clubId}
              onChange={(e) => setClubId(e.target.value === "all" ? "all" : Number(e.target.value))}
              className="rounded-lg border border-border bg-surface px-3 py-2 text-label text-text"
              aria-label="Select club"
            >
              <option value="all">All clubs</option>
              {data.clubs.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          ) : null}
        </div>
      </Card>

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <Link href="/club-coordinator/membership-requests" className="block">
          <StatCard title="Pending Membership Requests" value={data.stats.pendingMembershipRequests} icon={<Users size={20} />} tint="accent" description="Needs action" />
        </Link>
        <Link href="/club-coordinator/request-event" className="block">
          <StatCard title="Pending Event Requests" value={data.stats.pendingEventRequests} icon={<ClipboardList size={20} />} tint="primary" description="Needs action" />
        </Link>
        <StatCard title="Club Members" value={data.stats.memberCount} icon={<CalendarDays size={20} />} tint="secondary" description="Approved members" />
      </section>

      <section className="grid gap-6 xl:grid-cols-3">
        <Card padding="lg" className="xl:col-span-2">
          <h2 className="text-subheading font-bold text-text">Members joined per month</h2>
          <p className="mt-1 text-caption text-text-muted">Approved memberships over time.</p>
          {data.membersJoinedPerMonth.length === 0 ? (
            <div className="mt-4 flex h-64 items-center justify-center rounded-xl border border-dashed border-border text-label text-text-muted">No membership data yet.</div>
          ) : (
            <div className="mt-4">
              <DashboardBarChart
                data={data.membersJoinedPerMonth}
                xKey="month"
                bars={[{ dataKey: "members", name: "Members joined", color: "var(--color-primary)" }]}
              />
            </div>
          )}
        </Card>

        <Card padding="lg">
          <h2 className="text-subheading font-bold text-text">My events by status</h2>
          <p className="mt-1 text-caption text-text-muted">All events for coordinated clubs.</p>
          {data.eventsByStatus.length === 0 ? (
            <div className="mt-4 flex h-64 items-center justify-center rounded-xl border border-dashed border-border text-label text-text-muted">No events yet.</div>
          ) : (
            <DonutChart data={data.eventsByStatus} centerValue={data.eventsByStatus.reduce((s, d) => s + d.value, 0)} centerLabel="Events" />
          )}
        </Card>
      </section>

      <section>
        <RecentList
          title="Upcoming events"
          description="Pending, approved, and published events."
          action={<Link href="/club-coordinator/events" className="text-caption font-semibold text-primary hover:underline">View all</Link>}
          items={filteredEvents}
          keyExtractor={(e) => e.id}
          emptyMessage="No upcoming events."
          renderItem={(e) => (
            <Link href="/club-coordinator/events" className="flex items-center justify-between gap-3 rounded-xl border border-border bg-surface px-3 py-2.5 transition hover:bg-secondary">
              <div className="min-w-0">
                <p className="truncate text-label font-medium text-text">{e.title}</p>
                <p className="text-caption text-text-muted">{e.clubName} · {new Date(e.startTime).toLocaleDateString()}</p>
              </div>
              <span className="shrink-0 rounded-full bg-primary-subtle px-2 py-0.5 text-[11px] font-semibold capitalize text-primary">{e.status}</span>
            </Link>
          )}
        />
      </section>
    </div>
  );
}
