import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { toast } from "sonner";
import { CarePlanCard } from "@/components/care-plan-summary";
import { RouteError, RouteNotFound, RoutePending } from "@/components/route-states";
import { DoseBadge } from "@/components/status-badges";
import { Button } from "@/components/ui/button";
import { WeightCard } from "@/components/weight-card";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { supabase } from "@/integrations/supabase/client";
import { formatDate, todayStr } from "@/lib/dates";
import { dosesForDate, type DoseStatus, type DueDose } from "@/lib/doses";
import { activePlan } from "@/lib/patient-data";
import { myPatientQuery, patientBundleQuery, weightHistoryQuery } from "@/lib/queries";
import { pageMeta } from "@/lib/seo";

export const Route = createFileRoute("/_authenticated/patient/")({
  head: () => pageMeta("Today", "Your care plan and today's doses to mark as taken, delayed or missed."),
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

function PatientToday() {
  const { data: me } = useSuspenseQuery(myPatientQuery());
  const { data: bundle } = useSuspenseQuery(patientBundleQuery(me.id));
  const queryClient = useQueryClient();
  const today = todayStr();
  const plan = activePlan(bundle);
  const doses = dosesForDate(bundle.prescriptions, bundle.medicationLogs, today);
  const recorded = doses.filter((d) => d.status != null).length;

  const setDose = useMutation({
    mutationFn: async ({ dose, status }: { dose: DueDose; status: DoseStatus | null }) => {
      if (status == null) {
        if (!dose.logId) return;
        const { error } = await supabase.from("medication_logs").delete().eq("id", dose.logId);
        if (error) throw new Error("The entry could not be removed.");
        return;
      }
      const { error } = await supabase.from("medication_logs").upsert(
        {
          patient_id: me.id,
          prescription_id: dose.prescriptionId,
          log_date: today,
          scheduled_time: dose.time,
          status,
          logged_at: new Date().toISOString(),
        },
        { onConflict: "prescription_id,log_date,scheduled_time" },
      );
      if (error) throw new Error("The dose could not be saved. Please try again.");
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["bundle", me.id] }),
    onError: (e) => toast.error(e.message),
  });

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
          <CardTitle className="text-lg">Today's doses</CardTitle>
          <CardDescription>
            {doses.length === 0
              ? "No medicines are scheduled for today."
              : `${recorded} of ${doses.length} recorded. Mark each dose so your doctor can see how the plan is going.`}
          </CardDescription>
        </CardHeader>
        {doses.length > 0 && (
          <CardContent>
            <div className="divide-y">
              {doses.map((d) => (
                <div
                  key={d.key}
                  role="group"
                  aria-label={`${d.medication} ${d.dosage} at ${d.time}`}
                  className="flex flex-wrap items-center justify-between gap-3 py-3"
                >
                  <div className="min-w-0">
                    <p className="font-medium">
                      <span className="mr-2 font-mono text-sm text-muted-foreground">{d.time}</span>
                      {d.medication} {d.dosage}
                    </p>
                    {d.instructions && <p className="text-sm text-muted-foreground">{d.instructions}</p>}
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <DoseBadge status={d.status} />
                    {CHOICES.map((c) => (
                      <Button
                        key={c.status}
                        size="sm"
                        variant={d.status === c.status ? "default" : "outline"}
                        aria-pressed={d.status === c.status}
                        disabled={setDose.isPending}
                        onClick={() => setDose.mutate({ dose: d, status: c.status })}
                      >
                        {c.label}
                      </Button>
                    ))}
                    {d.status != null && (
                      <Button size="sm" variant="ghost" disabled={setDose.isPending} onClick={() => setDose.mutate({ dose: d, status: null })}>
                        Clear
                      </Button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        )}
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
