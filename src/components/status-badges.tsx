import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

export function DoseBadge({ status }: { status: string | null | undefined }) {
  const map: Record<string, string> = {
    taken: "bg-success text-success-foreground",
    delayed: "bg-warning text-warning-foreground",
    missed: "bg-destructive text-destructive-foreground",
  };
  if (!status) return <Badge variant="outline">No entry</Badge>;
  return <Badge className={cn("border-transparent capitalize", map[status])}>{status}</Badge>;
}

export function SeverityBadge({ severity }: { severity: "high" | "medium" | "low" }) {
  const map = {
    high: "bg-destructive text-destructive-foreground",
    medium: "bg-warning text-warning-foreground",
    low: "bg-secondary text-secondary-foreground",
  } as const;
  return <Badge className={cn("border-transparent capitalize", map[severity])}>{severity}</Badge>;
}
