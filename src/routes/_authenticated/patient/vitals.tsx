import { useState, type FormEvent } from "react";
import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { toast } from "sonner";
import { MeasurementsTable } from "@/components/daily-logs";
import { RouteError, RouteNotFound, RoutePending } from "@/components/route-states";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { VitalsCharts } from "@/components/vitals-charts";
import { supabase } from "@/integrations/supabase/client";
import { toDateStr } from "@/lib/dates";
import { numOrNull, str } from "@/lib/form";
import { METRIC_KEYS, METRICS, activePlan, isMetricKey, metricLabel, type Measurement, type MetricKey } from "@/lib/patient-data";
import { DEFAULT_DAYS, myPatientQuery, patientBundleQuery } from "@/lib/queries";
import { pageMeta } from "@/lib/seo";

export const Route = createFileRoute("/_authenticated/patient/vitals")({
  head: () => pageMeta("Measurements", "Add blood pressure, glucose, heart rate, oxygen, sleep and step readings by hand or from a wearable."),
  loader: async ({ context }) => {
    const me = await context.queryClient.ensureQueryData(myPatientQuery());
    await context.queryClient.ensureQueryData(patientBundleQuery(me.id));
  },
  component: PatientVitals,
  errorComponent: RouteError,
  notFoundComponent: RouteNotFound,
  pendingComponent: RoutePending,
});

/** Values outside these are almost certainly typing mistakes. */
const LIMITS: Record<MetricKey, [number, number]> = {
  blood_pressure: [40, 300],
  heart_rate: [20, 250],
  spo2: [50, 100],
  glucose: [20, 800],
  weight: [1, 400],
  temperature: [30, 45],
  sleep_hours: [0, 24],
  steps: [0, 100000],
};

function nowLocalInput(): string {
  const d = new Date();
  const hh = String(d.getHours()).padStart(2, "0");
  const mm = String(d.getMinutes()).padStart(2, "0");
  return `${toDateStr(d)}T${hh}:${mm}`;
}

function PatientVitals() {
  const { data: me } = useSuspenseQuery(myPatientQuery());
  const { data: bundle } = useSuspenseQuery(patientBundleQuery(me.id));
  const queryClient = useQueryClient();
  const [metric, setMetric] = useState<MetricKey>("blood_pressure");
  const [formKey, setFormKey] = useState(0);
  const invalidate = () => queryClient.invalidateQueries({ queryKey: ["bundle", me.id] });
  const isBp = metric === "blood_pressure";
  const [min, max] = LIMITS[metric];

  const add = useMutation({
    mutationFn: async (form: FormData) => {
      const value = numOrNull(form, "value");
      const value2 = isBp ? numOrNull(form, "value2") : null;
      const when = new Date(str(form, "measuredAt"));
      const source = str(form, "source") === "wearable" ? "wearable" : "manual";
      if (value == null || value < min || value > max) throw new Error(`Enter a reading between ${min} and ${max} ${METRICS[metric].unit}.`);
      if (isBp && (value2 == null || value2 < 20 || value2 > 200)) throw new Error("Enter the lower (diastolic) number, between 20 and 200.");
      if (isBp && value2 != null && value2 >= value) throw new Error("The lower (diastolic) number must be smaller than the upper one.");
      if (Number.isNaN(when.getTime())) throw new Error("Choose the date and time of the reading.");
      if (when.getTime() > Date.now() + 5 * 60_000) throw new Error("The reading time can't be in the future.");
      const { error } = await supabase.from("health_measurements").insert({
        patient_id: me.id,
        metric,
        value,
        value2,
        unit: METRICS[metric].unit,
        source,
        note: str(form, "note"),
        measured_at: when.toISOString(),
      });
      if (error) throw new Error("The reading could not be saved. Please try again.");
    },
    onSuccess: async () => {
      await invalidate();
      setFormKey((k) => k + 1);
      toast.success("Reading saved.");
    },
    onError: (e) => toast.error(e.message),
  });

  const remove = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("health_measurements").delete().eq("id", id);
      if (error) throw new Error("The reading could not be deleted.");
    },
    onSuccess: invalidate,
    onError: (e) => toast.error(e.message),
  });

  const [editing, setEditing] = useState<Measurement | null>(null);
  const edit = useMutation({
    mutationFn: async (form: FormData) => {
      if (!editing) return;
      const bp = editing.metric === "blood_pressure";
      const [lo, hi] = isMetricKey(editing.metric) ? LIMITS[editing.metric] : [0, 1_000_000];
      const value = numOrNull(form, "editValue");
      const value2 = bp ? numOrNull(form, "editValue2") : null;
      if (value == null || value < lo || value > hi) throw new Error(`Enter a reading between ${lo} and ${hi} ${editing.unit}.`);
      if (bp && (value2 == null || value2 < 20 || value2 > 200)) throw new Error("Enter the lower (diastolic) number, between 20 and 200.");
      if (bp && value2 != null && value2 >= value) throw new Error("The lower (diastolic) number must be smaller than the upper one.");
      const { error } = await supabase
        .from("health_measurements")
        .update({ value, value2, note: str(form, "editNote") })
        .eq("id", editing.id);
      if (error) throw new Error("The reading could not be changed. Please try again.");
    },
    onSuccess: async () => {
      await invalidate();
      setEditing(null);
      toast.success("Reading updated.");
    },
    onError: (e) => toast.error(e.message),
  });

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    add.mutate(new FormData(e.currentTarget));
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Measurements</h1>
        <p className="text-sm text-muted-foreground">Your doctor sees these readings. Showing the last {DEFAULT_DAYS} days.</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Add a reading</CardTitle>
          <CardDescription>Type in a reading you took yourself, or one shown on your wearable.</CardDescription>
        </CardHeader>
        <CardContent>
          <form key={formKey} onSubmit={onSubmit} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div className="space-y-1.5">
                <Label htmlFor="metric">Measurement</Label>
                <Select value={metric} onValueChange={(v) => isMetricKey(v) && setMetric(v)}>
                  <SelectTrigger id="metric">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {METRIC_KEYS.map((k) => (
                      <SelectItem key={k} value={k}>
                        {METRICS[k].label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="value">{isBp ? "Upper (systolic)" : "Reading"} ({METRICS[metric].unit})</Label>
                <Input id="value" name="value" type="number" required min={min} max={max} step="any" inputMode="decimal" />
              </div>
              {isBp && (
                <div className="space-y-1.5">
                  <Label htmlFor="value2">Lower (diastolic) (mmHg)</Label>
                  <Input id="value2" name="value2" type="number" required min={20} max={200} step="any" inputMode="decimal" />
                </div>
              )}
              <div className="space-y-1.5">
                <Label htmlFor="measuredAt">Date and time</Label>
                <Input id="measuredAt" name="measuredAt" type="datetime-local" required defaultValue={nowLocalInput()} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="source">Where it came from</Label>
                <Select name="source" defaultValue="manual">
                  <SelectTrigger id="source">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="manual">Measured by hand</SelectItem>
                    <SelectItem value="wearable">From my wearable</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="note">Note</Label>
                <Input id="note" name="note" maxLength={300} placeholder="e.g. before breakfast" />
              </div>
            </div>
            <Button type="submit" disabled={add.isPending}>
              {add.isPending ? "Saving…" : "Save reading"}
            </Button>
          </form>
        </CardContent>
      </Card>

      <VitalsCharts measurements={bundle.measurements} plan={activePlan(bundle)} />

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Your readings</CardTitle>
          <CardDescription>Newest first.</CardDescription>
        </CardHeader>
        <CardContent>
          <MeasurementsTable measurements={bundle.measurements} onDelete={(id) => remove.mutate(id)} onEdit={setEditing} />
        </CardContent>
      </Card>

      <Dialog open={editing != null} onOpenChange={(open) => !open && setEditing(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Change this reading</DialogTitle>
            <DialogDescription>Correct a reading you entered by mistake. Your doctor will see the new value.</DialogDescription>
          </DialogHeader>
          {editing && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                edit.mutate(new FormData(e.currentTarget));
              }}
              className="space-y-4"
            >
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="editValue">
                    {editing.metric === "blood_pressure" ? "Upper (systolic)" : metricLabel(editing.metric)} ({editing.unit})
                  </Label>
                  <Input id="editValue" name="editValue" type="number" required step="any" inputMode="decimal" defaultValue={Number(editing.value)} />
                </div>
                {editing.metric === "blood_pressure" && (
                  <div className="space-y-1.5">
                    <Label htmlFor="editValue2">Lower (diastolic) (mmHg)</Label>
                    <Input id="editValue2" name="editValue2" type="number" required step="any" inputMode="decimal" defaultValue={editing.value2 == null ? "" : Number(editing.value2)} />
                  </div>
                )}
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="editNote">Note</Label>
                <Input id="editNote" name="editNote" maxLength={300} defaultValue={editing.note} />
              </div>
              <DialogFooter>
                <Button type="submit" disabled={edit.isPending}>
                  {edit.isPending ? "Saving…" : "Save changes"}
                </Button>
              </DialogFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
