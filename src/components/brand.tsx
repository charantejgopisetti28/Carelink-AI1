import { Activity } from "lucide-react";

export function Brand({ compact = false }: { compact?: boolean }) {
  return (
    <span className="flex min-w-0 items-center gap-2 font-semibold text-foreground">
      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-primary text-primary-foreground">
        <Activity className="h-4 w-4" />
      </span>
      <span className="truncate">{compact ? "CareLink AI" : "AI-Based Healthcare Assistance Platform"}</span>
    </span>
  );
}
