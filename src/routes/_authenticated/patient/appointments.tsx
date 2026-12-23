import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { RouteError, RouteNotFound, RoutePending } from "@/components/route-states";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { formatDateTime } from "@/lib/dates";
import { appointmentsQuery } from "@/lib/extra-queries";
import { pageMeta } from "@/lib/seo";

export const Route = createFileRoute("/_authenticated/patient/appointments")({
  head: () => pageMeta("Appointments", "Your upcoming and past appointments with your doctor."),
  loader: ({ context }) => context.queryClient.ensureQueryData(appointmentsQuery()),
  component: PatientAppointments,
  errorComponent: RouteError,
  notFoundComponent: RouteNotFound,
  pendingComponent: RoutePending,
});

function PatientAppointments() {
  const { data: all } = useSuspenseQuery(appointmentsQuery());
  const now = Date.now();
  const upcoming = all.filter((a) => a.status === "scheduled" && new Date(a.scheduled_at).getTime() >= now).reverse();
  const past = all.filter((a) => !upcoming.includes(a));

  const list = (items: typeof all, empty: string) =>
    items.length === 0 ? (
      <p className="text-sm text-muted-foreground">{empty}</p>
    ) : (
      <ul className="divide-y">
        {items.map((a) => (
          <li key={a.id} className="flex flex-wrap items-start justify-between gap-2 py-3">
            <div className="min-w-0">
              <p className="font-medium">{formatDateTime(a.scheduled_at)}</p>
              <p className="text-sm text-muted-foreground">
                {a.duration_minutes} minutes{a.reason ? ` · ${a.reason}` : ""}
              </p>
            </div>
            <Badge variant={a.status === "scheduled" ? "default" : "outline"} className="capitalize">
              {a.status}
            </Badge>
          </li>
        ))}
      </ul>
    );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Appointments</h1>
        <p className="text-sm text-muted-foreground">Your doctor books and changes appointments. To change one, contact your doctor.</p>
      </div>
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Upcoming</CardTitle>
          <CardDescription>Times are shown in your own time zone.</CardDescription>
        </CardHeader>
        <CardContent>{list(upcoming, "No upcoming appointments.")}</CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Earlier and cancelled</CardTitle>
        </CardHeader>
        <CardContent>{list(past, "Nothing here yet.")}</CardContent>
      </Card>
    </div>
  );
}
