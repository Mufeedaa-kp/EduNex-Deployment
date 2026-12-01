type ProgressBarProps = {
  value: number;
  max?: number;
  label?: string;
  showValue?: boolean;
  tone?: "primary" | "accent" | "danger" | "success";
  className?: string;
};

const toneStyles = {
  primary: "bg-primary",
  accent: "bg-accent",
  danger: "bg-red-500",
  success: "bg-emerald-500",
} as const;

export function ProgressBar({
  value,
  max = 100,
  label,
  showValue = true,
  tone = "primary",
  className = "",
}: ProgressBarProps) {
  const safeMax = max <= 0 ? 100 : max;
  const pct = Math.max(0, Math.min(100, (value / safeMax) * 100));
  return (
    <div className={className}>
      {(label || showValue) && (
        <div className="mb-1 flex items-center justify-between gap-2 text-caption text-text-muted">
          <span className="truncate">{label}</span>
          {showValue ? <span className="shrink-0 font-medium text-text">{Math.round(pct)}%</span> : null}
        </div>
      )}
      <div
        role="progressbar"
        aria-valuenow={Math.round(pct)}
        aria-valuemin={0}
        aria-valuemax={100}
        className="h-2.5 w-full overflow-hidden rounded-full bg-secondary"
      >
        <div
          className={`h-full rounded-full transition-[width] ${toneStyles[tone]}`}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}
