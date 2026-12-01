import Card from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

type DashboardSkeletonProps = {
  stats?: number;
  charts?: number;
};

export function DashboardSkeleton({ stats = 4, charts = 2 }: DashboardSkeletonProps) {
  return (
    <div className="space-y-6" aria-hidden="true">
      <div className="space-y-2">
        <Skeleton className="h-4 w-32" />
        <Skeleton className="h-8 w-64 max-w-full" />
        <Skeleton className="h-4 w-80 max-w-full" />
      </div>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: stats }).map((_, i) => (
          <Card key={i} padding="md">
            <Skeleton className="h-4 w-24" />
            <Skeleton className="mt-3 h-8 w-16" />
          </Card>
        ))}
      </div>
      <div className="grid gap-6 xl:grid-cols-2">
        {Array.from({ length: charts }).map((_, i) => (
          <Card key={i} padding="lg">
            <Skeleton className="h-5 w-40" />
            <Skeleton className="mt-2 h-4 w-56 max-w-full" />
            <Skeleton className="mt-6 h-64 w-full rounded-xl" />
          </Card>
        ))}
      </div>
    </div>
  );
}
