import { useState, type ReactNode } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { CarePlanDetails } from "@/components/care-plan-summary";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";
import { formatDate, todayStr } from "@/lib/dates";
import { dateOrNull, intOrNull, numOrNull, str } from "@/lib/form";
import { activePlan, type CarePlan, type PatientBundle, type Prescription } from "@/lib/patient-data";

function NumberField({ name, label, defaultValue, step }: { name: string; label: string; defaultValue: number | null | undefined; step?: string }) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={name}>{label}</Label>
      <Input id={name} name={name} type="number" min={0} step={step ?? "1"} defaultValue={defaultValue ?? ""} />
    </div>
  );
}

function CarePlanDialog({ patientId, doctorId, plan, children }: { patientId: string; doctorId: string; plan?: CarePlan; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const queryClient = useQueryClient();
  const mutation = useMutation({
    mutationFn: async (form: FormData) => {
      const title = str(form, "title");
      if (title.length < 2) throw new Error("Give the care plan a title.");
      const values = {
        title,
        diagnosis: str(form, "diagnosis"),
        diet_guidance: str(form, "diet_guidance"),
        activity_guidance: str(form, "activity_guidance"),
        notes: str(form, "notes"),
        follow_up_date: dateOrNull(form, "follow_up_date"),
        daily_calorie_target: intOrNull(form, "daily_calorie_target"),
        target_systolic_max: intOrNull(form, "target_systolic_max"),
        target_diastolic_max: intOrNull(form, "target_diastolic_max"),
        target_glucose_max: intOrNull(form, "target_glucose_max"),
        target_heart_rate_max: intOrNull(form, "target_heart_rate_max"),
        target_spo2_min: intOrNull(form, "target_spo2_min"),
        target_sleep_hours_min: numOrNull(form, "target_sleep_hours_min"),
        target_steps_min: intOrNull(form, "target_steps_min"),
      };
      const res = plan
        ? await supabase.from("care_plans").update(values).eq("id", plan.id)
        : await supabase.from("care_plans").insert({ ...values, patient_id: patientId, doctor_id: doctorId, start_date: todayStr() });
      if (res.error) throw new Error("The care plan could not be saved.");
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["bundle", patientId] });
      toast.success(plan ? "Care plan updated." : "Care plan created.");
      setOpen(false);
    },
    onError: (e) => toast.error(e.message),
  });

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{children}</DialogTrigger>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{plan ? "Edit care plan" : "Create care plan"}</DialogTitle>
          <DialogDescription>The patient sees this plan. Targets are used to compare their daily readings.</DialogDescription>
        </DialogHeader>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            mutation.mutate(new FormData(e.currentTarget));
          }}
          className="space-y-4"
        >
          <div className="space-y-1.5">
            <Label htmlFor="title">Plan title</Label>
            <Input id="title" name="title" required maxLength={200} defaultValue={plan?.title ?? ""} placeholder="e.g. Blood pressure management" />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="cp-diagnosis">Diagnosis</Label>
            <Input id="cp-diagnosis" name="diagnosis" maxLength={1000} defaultValue={plan?.diagnosis ?? ""} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="diet_guidance">Diet guidance</Label>
            <Textarea id="diet_guidance" name="diet_guidance" rows={3} maxLength={3000} defaultValue={plan?.diet_guidance ?? ""} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="activity_guidance">Activity guidance</Label>
            <Textarea id="activity_guidance" name="activity_guidance" rows={3} maxLength={3000} defaultValue={plan?.activity_guidance ?? ""} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="notes">Notes for the patient</Label>
            <Textarea id="notes" name="notes" rows={2} maxLength={3000} defaultValue={plan?.notes ?? ""} />
          </div>
          <fieldset className="space-y-3 rounded-md border p-4">
            <legend className="px-1 text-sm font-medium">Targets (leave blank if not needed)</legend>
            <div className="grid gap-4 sm:grid-cols-3">
              <NumberField name="target_systolic_max" label="Systolic max (mmHg)" defaultValue={plan?.target_systolic_max} />
              <NumberField name="target_diastolic_max" label="Diastolic max (mmHg)" defaultValue={plan?.target_diastolic_max} />
              <NumberField name="target_glucose_max" label="Glucose max (mg/dL)" defaultValue={plan?.target_glucose_max} />
              <NumberField name="target_heart_rate_max" label="Heart rate max (bpm)" defaultValue={plan?.target_heart_rate_max} />
              <NumberField name="target_spo2_min" label="Oxygen min (%)" defaultValue={plan?.target_spo2_min} />
              <NumberField name="target_sleep_hours_min" label="Sleep min (hours)" step="0.5" defaultValue={plan?.target_sleep_hours_min} />
              <NumberField name="target_steps_min" label="Steps min (per day)" defaultValue={plan?.target_steps_min} />
              <NumberField name="daily_calorie_target" label="Calories (kcal/day)" defaultValue={plan?.daily_calorie_target} />
              <div className="space-y-1.5">
                <Label htmlFor="follow_up_date">Follow-up date</Label>
                <Input id="follow_up_date" name="follow_up_date" type="date" defaultValue={plan?.follow_up_date ?? ""} />
              </div>
            </div>
          </fieldset>
          <DialogFooter>
            <Button type="submit" disabled={mutation.isPending}>
              {mutation.isPending ? "Saving…" : plan ? "Save care plan" : "Create care plan"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function PrescriptionDialog({ patientId, planId, children }: { patientId: string; planId: string; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const queryClient = useQueryClient();
  const mutation = useMutation({
    mutationFn: async (form: FormData) => {
      const name = str(form, "medication_name");
      const dosage = str(form, "dosage");
      const times = str(form, "schedule_times")
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean);
      if (!name || !dosage) throw new Error("Enter the medicine name and dosage.");
      if (times.length === 0 || times.some((t) => !/^([01]\d|2[0-3]):[0-5]\d$/.test(t)))
        throw new Error("Enter times as 24-hour HH:MM, separated by commas, e.g. 08:00, 20:00.");
      const { error } = await supabase.from("prescriptions").insert({
        patient_id: patientId,
        care_plan_id: planId,
        medication_name: name,
        dosage,
        schedule_times: [...new Set(times)].sort(),
        instructions: str(form, "instructions"),
        start_date: dateOrNull(form, "start_date") ?? todayStr(),
        end_date: dateOrNull(form, "end_date"),
      });
      if (error) throw new Error("The prescription could not be saved.");
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["bundle", patientId] });
      toast.success("Prescription added.");
      setOpen(false);
    },
    onError: (e) => toast.error(e.message),
  });

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{children}</DialogTrigger>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Add prescription</DialogTitle>
          <DialogDescription>The patient will be asked to mark each scheduled dose every day.</DialogDescription>
        </DialogHeader>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            mutation.mutate(new FormData(e.currentTarget));
          }}
          className="space-y-4"
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="medication_name">Medicine</Label>
              <Input id="medication_name" name="medication_name" required maxLength={200} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="dosage">Dosage</Label>
              <Input id="dosage" name="dosage" required maxLength={100} placeholder="e.g. 500 mg" />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="schedule_times">Times each day</Label>
            <Input id="schedule_times" name="schedule_times" required placeholder="08:00, 20:00" maxLength={100} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="instructions">Instructions</Label>
            <Input id="instructions" name="instructions" maxLength={500} placeholder="e.g. after food" />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="start_date">Start date</Label>
              <Input id="start_date" name="start_date" type="date" defaultValue={todayStr()} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="end_date">End date (optional)</Label>
              <Input id="end_date" name="end_date" type="date" />
            </div>
          </div>
          <DialogFooter>
            <Button type="submit" disabled={mutation.isPending}>
              {mutation.isPending ? "Saving…" : "Add prescription"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function CarePlanPanel({ bundle, doctorId }: { bundle: PatientBundle; doctorId: string }) {
  const queryClient = useQueryClient();
  const plan = activePlan(bundle);
  const patientId = bundle.patient.id;
  const invalidate = () => queryClient.invalidateQueries({ queryKey: ["bundle", patientId] });

  const archive = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("care_plans").update({ status: "archived" }).eq("id", id);
      if (error) throw new Error("The care plan could not be archived.");
      await supabase.from("prescriptions").update({ active: false }).eq("care_plan_id", id);
    },
    onSuccess: async () => {
      await invalidate();
      toast.success("Care plan archived.");
    },
    onError: (e) => toast.error(e.message),
  });
  const toggleRx = useMutation({
    mutationFn: async (rx: Prescription) => {
      const { error } = await supabase.from("prescriptions").update({ active: !rx.active }).eq("id", rx.id);
      if (error) throw new Error("The prescription could not be updated.");
    },
    onSuccess: invalidate,
    onError: (e) => toast.error(e.message),
  });
  const deleteRx = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("prescriptions").delete().eq("id", id);
      if (error) throw new Error("The prescription could not be deleted.");
    },
    onSuccess: async () => {
      await invalidate();
      toast.success("Prescription deleted.");
    },
    onError: (e) => toast.error(e.message),
  });

  if (!plan) {
    const archived = bundle.carePlans.filter((p) => p.status === "archived");
    return (
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">No active care plan</CardTitle>
          <CardDescription>Create a care plan so the patient can see instructions and start logging against it.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <CarePlanDialog patientId={patientId} doctorId={doctorId}>
            <Button>Create care plan</Button>
          </CarePlanDialog>
          {archived.length > 0 && (
            <p className="text-sm text-muted-foreground">
              Archived plans: {archived.map((p) => `${p.title} (${formatDate(p.start_date)})`).join(", ")}
            </p>
          )}
        </CardContent>
      </Card>
    );
  }

  const prescriptions = bundle.prescriptions.filter((p) => p.care_plan_id === plan.id);
  return (
    <div className="space-y-6">
      <Card>
        <CardHeader className="flex-row flex-wrap items-start justify-between gap-3 space-y-0">
          <div>
            <CardTitle className="text-lg">{plan.title}</CardTitle>
            <CardDescription>Active since {formatDate(plan.start_date)}</CardDescription>
          </div>
          <div className="flex gap-2">
            <CarePlanDialog patientId={patientId} doctorId={doctorId} plan={plan}>
              <Button variant="outline" size="sm">
                Edit care plan
              </Button>
            </CarePlanDialog>
            <Button variant="outline" size="sm" disabled={archive.isPending} onClick={() => archive.mutate(plan.id)}>
              Archive
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          <CarePlanDetails plan={plan} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex-row flex-wrap items-center justify-between gap-3 space-y-0">
          <div>
            <CardTitle className="text-lg">Prescriptions</CardTitle>
            <CardDescription>Medicines, dosage and daily schedule.</CardDescription>
          </div>
          <PrescriptionDialog patientId={patientId} planId={plan.id}>
            <Button size="sm">Add prescription</Button>
          </PrescriptionDialog>
        </CardHeader>
        <CardContent>
          {prescriptions.length === 0 ? (
            <p className="text-sm text-muted-foreground">No prescriptions yet.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Medicine</TableHead>
                  <TableHead>Dosage</TableHead>
                  <TableHead>Times</TableHead>
                  <TableHead>Instructions</TableHead>
                  <TableHead>Dates</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {prescriptions.map((rx) => (
                  <TableRow key={rx.id}>
                    <TableCell className="font-medium">{rx.medication_name}</TableCell>
                    <TableCell>{rx.dosage}</TableCell>
                    <TableCell>{rx.schedule_times.join(", ")}</TableCell>
                    <TableCell className="text-muted-foreground">{rx.instructions || "—"}</TableCell>
                    <TableCell className="text-muted-foreground">
                      {formatDate(rx.start_date)}
                      {rx.end_date ? ` – ${formatDate(rx.end_date)}` : ""}
                    </TableCell>
                    <TableCell>{rx.active ? <Badge variant="secondary">Active</Badge> : <Badge variant="outline">Stopped</Badge>}</TableCell>
                    <TableCell className="space-x-2 text-right">
                      <Button variant="outline" size="sm" onClick={() => toggleRx.mutate(rx)}>
                        {rx.active ? "Stop" : "Resume"}
                      </Button>
                      <Button variant="ghost" size="sm" className="text-destructive" onClick={() => deleteRx.mutate(rx.id)}>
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
