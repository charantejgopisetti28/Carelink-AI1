import { useSuspenseQuery } from "@tanstack/react-query";
import { Link, createFileRoute } from "@tanstack/react-router";
import { BedDouble, Pill, Sunrise, Utensils } from "lucide-react";
import { CarePlanCard } from "@/components/care-plan-summary";
import { RouteError, RouteNotFound, RoutePending } from "@/components/route-states";
import { DoseBadge } from "@/components/status-badges";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { WeightCard } from "@/components/weight-card";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useSetDose } from "@/hooks/use-set-dose";
import { formatDate, hhmm, todayStr } from "@/lib/dates";
import { dosesForDate, type DoseStatus } from "@/lib/doses";
import { patientSettingsQuery } from "@/lib/extra-queries";
import { activePlan } from "@/lib/patient-data";
import { myPatientQuery, patientBundleQuery, weightHistoryQuery } from "@/lib/queries";
import { pageMeta } from "@/lib/seo";
import { DEFAULT_SETTINGS, buildTimetable, upcomingDoses } from "@/lib/timetable";

export const Route = createFileRoute("/_authenticated/patient/")({
  head: () => pageMeta("Today", "Your timetable for today: medicines, meals and sleep, with each dose to mark as taken, delayed or missed."),
  loader: async ({ context }) => {
    const me = await context.queryClient.ensureQueryData(myPatientQuery());
    await Promise.all([
      context.queryClient.ensureQueryData(patientBundleQuery(me.id)),
      context.queryClient.ensureQueryData(weightHistoryQuery(me.id)),
    ]);
  },
  component: PatientToday,
  errorComponent: RouteError,
  notFoundComponent: RouteNotFound,
  pendingComponent: RoutePending,
});

const CHOICES: { status: DoseStatus; label: string }[] = [
  { status: "taken", label: "Taken" },
  { status: "delayed", label: "Delayed" },
  { status: "missed", label: "Missed" },
];

const ICON = { wake: Sunrise, sleep: BedDouble, meal: Utensils, dose: Pill } as const;

function PatientToday() {
  const { data: me } = useSuspenseQuery(myPatientQuery());
  const { data: bundle } = useSuspenseQuery(patientBundleQuery(me.id));
  const { data: saved } = useSuspenseQuery(patientSettingsQuery(me.id));
  const settings = { ...DEFAULT_SETTINGS, ...saved };
  const today = todayStr();
  const plan = activePlan(bundle);
  const doses = dosesForDate(bundle.prescriptions, bundle.medicationLogs, today);
  const recorded = doses.filter((d) => d.status != null).length;
  const items = buildTimetable({ plan, settings, doses, mealsToday: bundle.mealLogs.filter((m) => m.log_date === today) });
  const soon = upcomingDoses(items, hhmm(new Date()));
  const setDose = useSetDose(me.id);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Hello, {me.full_name.split(" ")[0] ?? me.full_name}</h1>
        <p className="text-sm text-muted-foreground">
          {formatDate(today)}
          {plan?.follow_up_date ? ` · next follow-up ${formatDate(plan.follow_up_date)}` : ""}
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Today's timetable</CardTitle>
          <CardDescription>
            {doses.length === 0
              ? "No medicines are scheduled for today."
              : `${recorded} of ${doses.length} doses recorded. Mark each dose so your doctor can see how the plan is going.`}
            {soon.length > 0 && ` Coming up within the hour: ${soon.map((s) => `${s.title} at ${s.time}`).join(", ")}.`}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <ol className="divide-y">
            {items.map((item) => {
              const Icon = ICON[item.kind];
              const d = item.dose;
              return (
                <li
                  key={item.key}
                  {...(d ? { role: "group", "aria-label": `${d.medication} ${d.dosage} at ${d.time}` } : {})}
                  className="flex flex-wrap items-center justify-between gap-3 py-3"
                >
                  <div className="flex min-w-0 items-start gap-3">
                    <Icon className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
                    <div className="min-w-0">
                      <p className="font-medium">
                        <span className="mr-2 font-mono text-sm text-muted-foreground">{item.time}</span>
                        {item.title}
                      </p>
                      {item.detail && <p className="text-sm text-muted-foreground">{item.detail}</p>}
                    </div>
                  </div>
                  {d && (
                    <div className="flex flex-wrap items-center gap-2">
                      <DoseBadge status={d.status} />
                      {CHOICES.map((c) => (
                        <Button
                          key={c.status}
                          size="sm"
                          variant={d.status === c.status ? "default" : "outline"}
                          aria-pressed={d.status === c.status}
                          disabled={setDose.isPending}
                          onClick={() => setDose.mutate({ dose: d, status: c.status, date: today })}
                        >
                          {c.label}
                        </Button>
                      ))}
                      {d.status != null && (
                        <Button size="sm" variant="ghost" disabled={setDose.isPending} onClick={() => setDose.mutate({ dose: d, status: null, date: today })}>
                          Clear
                        </Button>
                      )}
                    </div>
                  )}
                  {item.kind === "meal" &&
                    (item.done ? (
                      <Badge variant="secondary">Logged</Badge>
                    ) : (
                      <Button asChild size="sm" variant="outline">
                        <Link to="/patient/nutrition">Log meal</Link>
                      </Button>
                    ))}
                </li>
              );
            })}
          </ol>
          <p className="mt-3 text-xs text-muted-foreground">
            Wake and sleep times are your own; change them and your reminders in{" "}
            <Link to="/patient/settings" className="text-primary underline-offset-4 hover:underline">
              Settings
            </Link>
            .
          </p>
        </CardContent>
      </Card>

      <WeightCard patientId={me.id} />

      <CarePlanCard plan={plan} prescriptions={bundle.prescriptions} />

      <p className="rounded-md border bg-muted p-3 text-sm text-muted-foreground">
        This page records what you did; it does not give medical advice. If you feel unwell, contact your doctor or
        local emergency services.
      </p>
    </div>
  );
}
