import { Loader2 } from "lucide-react";

type PageLoaderProps = {
  label?: string;
  fullScreen?: boolean;
  className?: string;
};

export default function PageLoader({
  label = "Checking access...",
  fullScreen = false,
  className = "",
}: PageLoaderProps) {
  return (
    <div
      role="status"
      aria-live="polite"
      className={`flex ${fullScreen ? "min-h-screen" : "min-h-[60vh]"} flex-col items-center justify-center gap-3 px-4 text-center ${className}`.trim()}
    >
      <Loader2 aria-hidden="true" className="h-8 w-8 animate-spin text-primary" />
      <p className="text-sm text-text-muted">{label}</p>
    </div>
  );
}
