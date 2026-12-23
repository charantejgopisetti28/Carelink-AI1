import { useState, type FormEvent } from "react";
import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { toast } from "sonner";
import { RouteError, RouteNotFound, RoutePending } from "@/components/route-states";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";
import { formatDate, todayStr } from "@/lib/dates";
import { dateOrNull, intOrNull, numOrNull, str } from "@/lib/form";
import { DEFAULT_DAYS, myPatientQuery, patientBundleQuery } from "@/lib/queries";
import { pageMeta } from "@/lib/seo";

export const Route = createFileRoute("/_authenticated/patient/logs")({
  head: () => pageMeta("Symptoms and meals", "Log how you feel and what you eat each day for your doctor to review."),
  loader: async ({ context }) => {
    const me = await context.queryClient.ensureQueryData(myPatientQuery());
    await context.queryClient.ensureQueryData(patientBundleQuery(me.id));
  },
  component: PatientLogs,
  errorComponent: RouteError,
  notFoundComponent: RouteNotFound,
  pendingComponent: RoutePending,
});

const MEAL_TYPES = ["breakfast", "lunch", "dinner", "snack"] as const;

function PatientLogs() {
  const { data: me } = useSuspenseQuery(myPatientQuery());
  const { data: bundle } = useSuspenseQuery(patientBundleQuery(me.id));
  const queryClient = useQueryClient();
  const today = todayStr();
  const [symptomKey, setSymptomKey] = useState(0);
  const [mealKey, setMealKey] = useState(0);
  const invalidate = () => queryClient.invalidateQueries({ queryKey: ["bundle", me.id] });

  const addSymptom = useMutation({
    mutationFn: async (form: FormData) => {
      const symptom = str(form, "symptom");
      const severity = intOrNull(form, "severity");
      const date = dateOrNull(form, "symptomDate");
      if (symptom.length < 2) throw new Error("Describe the symptom.");
      if (severity == null || severity < 1 || severity > 10) throw new Error("Severity must be a number from 1 to 10.");
      if (!date || date > today) throw new Error("Choose today or an earlier date.");
      const { error } = await supabase
        .from("symptom_logs")
        .insert({ patient_id: me.id, log_date: date, symptom, severity, notes: str(form, "symptomNotes") });
      if (error) throw new Error("The symptom could not be saved. Please try again.");
    },
    onSuccess: async () => {
      await invalidate();
      setSymptomKey((k) => k + 1);
      toast.success("Symptom saved.");
    },
    onError: (e) => toast.error(e.message),
  });

  const addMeal = useMutation({
    mutationFn: async (form: FormData) => {
      const description = str(form, "description");
      const mealType = str(form, "mealType");
      const date = dateOrNull(form, "mealDate");
      const calories = intOrNull(form, "calories");
      const nutrients = [numOrNull(form, "carbs"), numOrNull(form, "protein"), numOrNull(form, "fat")] as const;
      if (description.length < 2) throw new Error("Describe what you ate.");
      if (!MEAL_TYPES.some((t) => t === mealType)) throw new Error("Choose the meal.");
      if (!date || date > today) throw new Error("Choose today or an earlier date.");
      if ([calories, ...nutrients].some((n) => n != null && n < 0)) throw new Error("Calories and nutrients can't be negative.");
      const { error } = await supabase.from("meal_logs").insert({
        patient_id: me.id,
        log_date: date,
        meal_type: mealType,
        description,
        calories,
        carbs_g: nutrients[0],
        protein_g: nutrients[1],
        fat_g: nutrients[2],
      });
      if (error) throw new Error("The meal could not be saved. Please try again.");
    },
    onSuccess: async () => {
      await invalidate();
      setMealKey((k) => k + 1);
      toast.success("Meal saved.");
    },
    onError: (e) => toast.error(e.message),
  });

  const remove = useMutation({
    mutationFn: async ({ table, id }: { table: "symptom_logs" | "meal_logs"; id: string }) => {
      const { error } = await supabase.from(table).delete().eq("id", id);
      if (error) throw new Error("The entry could not be deleted.");
    },
    onSuccess: invalidate,
    onError: (e) => toast.error(e.message),
  });

  const submit = (mutate: (form: FormData) => void) => (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    mutate(new FormData(e.currentTarget));
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Symptoms &amp; meals</h1>
        <p className="text-sm text-muted-foreground">Your doctor sees these entries. Showing the last {DEFAULT_DAYS} days.</p>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Log a symptom</CardTitle>
            <CardDescription>How you feel, and how strong it is from 1 (mild) to 10 (worst).</CardDescription>
          </CardHeader>
          <CardContent>
            <form key={symptomKey} onSubmit={submit(addSymptom.mutate)} className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="symptom">Symptom</Label>
                <Input id="symptom" name="symptom" required maxLength={200} placeholder="e.g. Headache" />
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="severity">Severity (1–10)</Label>
                  <Input id="severity" name="severity" type="number" min={1} max={10} step={1} required defaultValue={5} />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="symptomDate">Date</Label>
                  <Input id="symptomDate" name="symptomDate" type="date" required max={today} defaultValue={today} />
                </div>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="symptomNotes">Notes</Label>
                <Textarea id="symptomNotes" name="symptomNotes" rows={2} maxLength={1000} />
              </div>
              <Button type="submit" disabled={addSymptom.isPending}>
                {addSymptom.isPending ? "Saving…" : "Save symptom"}
              </Button>
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Log a meal</CardTitle>
            <CardDescription>Calories and nutrients are optional; your best estimate is fine.</CardDescription>
          </CardHeader>
          <CardContent>
            <form key={mealKey} onSubmit={submit(addMeal.mutate)} className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="mealType">Meal</Label>
                  <Select name="mealType" defaultValue="breakfast">
                    <SelectTrigger id="mealType">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {MEAL_TYPES.map((t) => (
                        <SelectItem key={t} value={t} className="capitalize">
                          {t.charAt(0).toUpperCase() + t.slice(1)}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="mealDate">Date</Label>
                  <Input id="mealDate" name="mealDate" type="date" required max={today} defaultValue={today} />
                </div>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="description">What you ate</Label>
                <Input id="description" name="description" required maxLength={500} placeholder="e.g. 2 rotis, dal, salad" />
              </div>
              <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
                <div className="space-y-1.5">
                  <Label htmlFor="calories">Calories (kcal)</Label>
                  <Input id="calories" name="calories" type="number" min={0} max={10000} step={1} />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="carbs">Carbs (g)</Label>
                  <Input id="carbs" name="carbs" type="number" min={0} max={2000} step="0.1" />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="protein">Protein (g)</Label>
                  <Input id="protein" name="protein" type="number" min={0} max={2000} step="0.1" />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="fat">Fat (g)</Label>
                  <Input id="fat" name="fat" type="number" min={0} max={2000} step="0.1" />
                </div>
              </div>
              <Button type="submit" disabled={addMeal.isPending}>
                {addMeal.isPending ? "Saving…" : "Save meal"}
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Your symptoms</CardTitle>
        </CardHeader>
        <CardContent>
          {bundle.symptomLogs.length === 0 ? (
            <p className="text-sm text-muted-foreground">No symptoms logged in the last {DEFAULT_DAYS} days.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Date</TableHead>
                  <TableHead>Symptom</TableHead>
                  <TableHead>Severity</TableHead>
                  <TableHead>Notes</TableHead>
                  <TableHead className="w-0" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {bundle.symptomLogs.map((s) => (
                  <TableRow key={s.id}>
                    <TableCell>{formatDate(s.log_date)}</TableCell>
                    <TableCell className="font-medium">{s.symptom}</TableCell>
                    <TableCell>{s.severity}/10</TableCell>
                    <TableCell className="text-muted-foreground">{s.notes || "—"}</TableCell>
                    <TableCell>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="text-destructive"
                        aria-label={`Delete symptom ${s.symptom} on ${formatDate(s.log_date)}`}
                        disabled={remove.isPending}
                        onClick={() => remove.mutate({ table: "symptom_logs", id: s.id })}
                      >
                        Delete
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Your meals</CardTitle>
        </CardHeader>
        <CardContent>
          {bundle.mealLogs.length === 0 ? (
            <p className="text-sm text-muted-foreground">No meals logged in the last {DEFAULT_DAYS} days.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Date</TableHead>
                  <TableHead>Meal</TableHead>
                  <TableHead>Description</TableHead>
                  <TableHead>kcal</TableHead>
                  <TableHead className="w-0" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {bundle.mealLogs.map((m) => (
                  <TableRow key={m.id}>
                    <TableCell>{formatDate(m.log_date)}</TableCell>
                    <TableCell className="capitalize">{m.meal_type}</TableCell>
                    <TableCell>{m.description}</TableCell>
                    <TableCell>{m.calories ?? "—"}</TableCell>
                    <TableCell>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="text-destructive"
                        aria-label={`Delete ${m.meal_type} on ${formatDate(m.log_date)}: ${m.description}`}
                        disabled={remove.isPending}
                        onClick={() => remove.mutate({ table: "meal_logs", id: m.id })}
                      >
                        Delete
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
