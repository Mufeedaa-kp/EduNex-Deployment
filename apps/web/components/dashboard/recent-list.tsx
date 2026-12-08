import type { ReactNode } from "react";
import Card from "@/components/ui/card";
import { DashboardError } from "./dashboard-error";
import { Skeleton } from "@/components/ui/skeleton";

type RecentListProps<T> = {
  title: string;
  description?: string;
  items: T[];
  renderItem: (item: T, index: number) => ReactNode;
  keyExtractor: (item: T, index: number) => string | number;
  loading?: boolean;
  error?: string | null;
  onRetry?: () => void;
  emptyMessage?: string;
  action?: ReactNode;
  className?: string;
};

export function RecentList<T>({
  title,
  description,
  items,
  renderItem,
  keyExtractor,
  loading = false,
  error,
  onRetry,
  emptyMessage = "Nothing to show.",
  action,
  className = "",
}: RecentListProps<T>) {
  return (
    <Card padding="lg" className={className}>
      <div className="mb-4 flex items-start justify-between gap-3">
        <div>
          <h2 className="text-subheading font-bold text-text">{title}</h2>
          {description ? (
            <p className="mt-1 text-caption text-text-muted">{description}</p>
          ) : null}
        </div>
        {action}
      </div>
      {loading ? (
        <div className="space-y-3">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-12 w-full rounded-lg" />
          ))}
        </div>
      ) : error ? (
        <DashboardError message={error} onRetry={onRetry} />
      ) : items.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border bg-secondary-subtle px-4 py-8 text-center text-label text-text-muted">
          {emptyMessage}
        </div>
      ) : (
        <ul className="space-y-3">
          {items.map((item, index) => (
            <li key={keyExtractor(item, index)}>{renderItem(item, index)}</li>
          ))}
        </ul>
      )}
    </Card>
  );
}
