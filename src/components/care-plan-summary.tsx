import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { formatDate } from "@/lib/dates";
import type { CarePlan, Prescription } from "@/lib/patient-data";

export function planTargets(plan: CarePlan): { label: string; value: string }[] {
  const out: { label: string; value: string }[] = [];
  if (plan.target_systolic_max != null || plan.target_diastolic_max != null)
    out.push({ label: "Blood pressure", value: `at or below ${plan.target_systolic_max ?? "—"}/${plan.target_diastolic_max ?? "—"} mmHg` });
  if (plan.target_glucose_max != null) out.push({ label: "Blood glucose", value: `at or below ${plan.target_glucose_max} mg/dL` });
  if (plan.target_heart_rate_max != null) out.push({ label: "Heart rate", value: `at or below ${plan.target_heart_rate_max} bpm` });
  if (plan.target_spo2_min != null) out.push({ label: "Oxygen saturation", value: `at least ${plan.target_spo2_min}%` });
  if (plan.target_sleep_hours_min != null) out.push({ label: "Sleep", value: `at least ${plan.target_sleep_hours_min} h` });
  if (plan.target_steps_min != null) out.push({ label: "Steps", value: `at least ${plan.target_steps_min} a day` });
  if (plan.daily_calorie_target != null) out.push({ label: "Calories", value: `about ${plan.daily_calorie_target} kcal a day` });
  return out;
}

function Field({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{label}</dt>
      <dd className="mt-0.5 whitespace-pre-wrap text-sm">{value || "—"}</dd>
    </div>
  );
}

export function CarePlanDetails({ plan }: { plan: CarePlan }) {
  const targets = planTargets(plan);
  return (
    <dl className="grid gap-4 sm:grid-cols-2">
      <Field label="Diagnosis" value={plan.diagnosis} />
      <Field label="Follow-up" value={formatDate(plan.follow_up_date)} />
      <Field label="Diet guidance" value={plan.diet_guidance} />
      <Field label="Activity guidance" value={plan.activity_guidance} />
      <Field label="Doctor's notes" value={plan.notes} />
      <div>
        <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Targets</dt>
        <dd className="mt-0.5 text-sm">
          {targets.length === 0 ? (
            "—"
          ) : (
            <ul className="space-y-0.5">
              {targets.map((t) => (
                <li key={t.label}>
                  {t.label}: {t.value}
                </li>
              ))}
            </ul>
          )}
        </dd>
      </div>
    </dl>
  );
}

export function PrescriptionsTable({ prescriptions }: { prescriptions: Prescription[] }) {
  if (prescriptions.length === 0) return <p className="text-sm text-muted-foreground">No prescriptions yet.</p>;
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Medicine</TableHead>
          <TableHead>Dosage</TableHead>
          <TableHead>Times</TableHead>
          <TableHead>Instructions</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {prescriptions.map((p) => (
          <TableRow key={p.id}>
            <TableCell className="font-medium">
              {p.medication_name} {!p.active && <Badge variant="outline">Stopped</Badge>}
            </TableCell>
            <TableCell>{p.dosage}</TableCell>
            <TableCell>{p.schedule_times.join(", ")}</TableCell>
            <TableCell className="text-muted-foreground">{p.instructions || "—"}</TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

export function CarePlanCard({ plan, prescriptions }: { plan: CarePlan | null; prescriptions: Prescription[] }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-lg">{plan ? plan.title : "Care plan"}</CardTitle>
        <CardDescription>
          {plan ? `From your doctor · started ${formatDate(plan.start_date)}` : "Your doctor hasn't created a care plan yet."}
        </CardDescription>
      </CardHeader>
      {plan && (
        <CardContent className="space-y-6">
          <CarePlanDetails plan={plan} />
          <div>
            <h3 className="mb-2 text-sm font-semibold">Prescriptions</h3>
            <PrescriptionsTable prescriptions={prescriptions.filter((p) => p.care_plan_id === plan.id && p.active)} />
          </div>
        </CardContent>
      )}
    </Card>
  );
}
