import Button from "@/components/ui/button";

type DashboardErrorProps = {
  message: string;
  onRetry?: () => void;
};

export function DashboardError({ message, onRetry }: DashboardErrorProps) {
  return (
    <div className="flex min-h-40 flex-col items-center justify-center rounded-xl border border-dashed border-border bg-secondary-subtle px-4 py-6 text-center">
      <p className="text-label font-medium text-text">Unable to load data</p>
      <p className="mt-1 text-caption text-text-muted">{message}</p>
      {onRetry ? (
        <Button variant="outline" size="sm" className="mt-4" onClick={onRetry}>
          Retry
        </Button>
      ) : null}
    </div>
  );
}
