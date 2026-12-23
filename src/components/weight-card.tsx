import { useState, type FormEvent } from "react";
import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import { formatDate } from "@/lib/dates";
import { numOrNull } from "@/lib/form";
import { weightHistoryQuery } from "@/lib/queries";
import { weightProgress } from "@/lib/weight";

/** The patient's weekly weight update: latest weight, change since the reading before, and a quick way to add a new one. */
export function WeightCard({ patientId }: { patientId: string }) {
  const { data: readings } = useSuspenseQuery(weightHistoryQuery(patientId));
  const queryClient = useQueryClient();
  const [formKey, setFormKey] = useState(0);
  const progress = weightProgress(readings.map((r) => ({ value: Number(r.value), measured_at: r.measured_at })), new Date());

  const add = useMutation({
    mutationFn: async (form: FormData) => {
      const value = numOrNull(form, "weight");
      if (value == null || value < 1 || value > 400) throw new Error("Enter your weight in kg, between 1 and 400.");
      const { error } = await supabase
        .from("health_measurements")
        .insert({ patient_id: patientId, metric: "weight", value, unit: "kg", source: "manual", measured_at: new Date().toISOString() });
      if (error) throw new Error("Your weight could not be saved. Please try again.");
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["bundle", patientId] });
      setFormKey((k) => k + 1);
      toast.success("Weight saved.");
    },
    onError: (e) => toast.error(e.message),
  });

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    add.mutate(new FormData(e.currentTarget));
  }

  const change = progress.change;
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex flex-wrap items-center gap-2 text-lg">
          Your weight {progress.due && <Badge>Weekly update due</Badge>}
        </CardTitle>
        <CardDescription>
          {progress.latest
            ? `Last recorded ${formatDate(progress.latest.measured_at)}. Add a new weight about once a week so your doctor can follow your progress.`
            : "No weight recorded yet. Add one about once a week so your doctor can follow your progress."}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {progress.latest && (
          <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
            <p className="text-3xl font-semibold" data-testid="latest-weight">
              {Math.round(progress.latest.value * 10) / 10} kg
            </p>
            {change != null && (
              <p className="text-sm text-muted-foreground" data-testid="weight-change">
                {change === 0 ? "No change" : `${change > 0 ? "+" : "−"}${Math.abs(change)} kg`} since the reading before
              </p>
            )}
          </div>
        )}
        <form key={formKey} onSubmit={onSubmit} className="flex flex-wrap items-end gap-3">
          <div className="space-y-1.5">
            <Label htmlFor="weight">Weight today (kg)</Label>
            <Input id="weight" name="weight" type="number" required min={1} max={400} step="0.1" inputMode="decimal" className="w-40" />
          </div>
          <Button type="submit" disabled={add.isPending}>
            {add.isPending ? "Saving…" : "Save weight"}
          </Button>
        </form>
        {readings.length > 1 && (
          <ul className="grid gap-x-6 gap-y-1 text-sm text-muted-foreground sm:grid-cols-2">
            {readings.slice(0, 8).map((r) => (
              <li key={r.id} className="flex justify-between gap-3">
                <span>{formatDate(r.measured_at)}</span>
                <span className="font-medium text-foreground">{Math.round(Number(r.value) * 10) / 10} kg</span>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
