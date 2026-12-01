import type { ReactNode } from "react";
import Card from "@/components/ui/card";
import { DashboardError } from "./dashboard-error";
import { Skeleton } from "@/components/ui/skeleton";

type ChartCardProps = {
  title: string;
  description?: string;
  action?: ReactNode;
  loading?: boolean;
  error?: string | null;
  onRetry?: () => void;
  empty?: boolean;
  emptyMessage?: string;
  children: ReactNode;
  className?: string;
  contentClassName?: string;
};

export function ChartCard({
  title,
  description,
  action,
  loading = false,
  error,
  onRetry,
  empty = false,
  emptyMessage = "No data available.",
  children,
  className = "",
  contentClassName = "",
}: ChartCardProps) {
  return (
    <Card padding="lg" className={className}>
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h2 className="text-subheading font-bold text-text">{title}</h2>
          {description ? (
            <p className="mt-1 text-caption text-text-muted">{description}</p>
          ) : null}
        </div>
        {action ? <div className="shrink-0">{action}</div> : null}
      </div>
      {loading ? (
        <Skeleton className="h-64 w-full rounded-xl" />
      ) : error ? (
        <DashboardError message={error} onRetry={onRetry} />
      ) : empty ? (
        <div className="flex h-64 items-center justify-center rounded-xl border border-dashed border-border bg-secondary-subtle px-4 text-center text-label text-text-muted">
          {emptyMessage}
        </div>
      ) : (
        <div className={contentClassName}>{children}</div>
      )}
    </Card>
  );
}
