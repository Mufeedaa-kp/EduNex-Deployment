import type { ReactNode } from "react";
import Card from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

type Tint = "primary" | "accent" | "secondary" | "neutral";

const tintStyles: Record<Tint, string> = {
  primary: "bg-primary-subtle text-primary",
  accent: "bg-accent-subtle text-accent",
  secondary: "bg-secondary text-secondary-foreground",
  neutral: "bg-background text-text-muted",
};

type StatCardProps = {
  title: string;
  value: ReactNode;
  icon?: ReactNode;
  tint?: Tint;
  description?: string;
  loading?: boolean;
  className?: string;
};

export function StatCard({
  title,
  value,
  icon,
  tint = "primary",
  description,
  loading = false,
  className = "",
}: StatCardProps) {
  return (
    <Card padding="md" className={className}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-caption font-medium text-text-muted">{title}</p>
          {loading ? (
            <Skeleton className="mt-2 h-8 w-20" />
          ) : (
            <p className="mt-1 text-heading-sm font-extrabold text-text">{value}</p>
          )}
          {description ? (
            <p className="mt-1 text-caption text-text-muted">{description}</p>
          ) : null}
        </div>
        {icon ? (
          <div
            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${tintStyles[tint]}`}
          >
            {icon}
          </div>
        ) : null}
      </div>
    </Card>
  );
}
