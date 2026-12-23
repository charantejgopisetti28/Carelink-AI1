import { DoseBadge } from "@/components/status-badges";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatDate, formatDateTime } from "@/lib/dates";
import { formatReading, metricLabel, type PatientBundle } from "@/lib/patient-data";

function Empty({ text }: { text: string }) {
  return <p className="rounded-md border border-dashed p-4 text-center text-sm text-muted-foreground">{text}</p>;
}

/** Read-only view of what the patient entered, with dates and times. */
export function DailyLogs({ bundle }: { bundle: PatientBundle }) {
  const rxName = (id: string) => {
    const rx = bundle.prescriptions.find((r) => r.id === id);
    return rx ? `${rx.medication_name} ${rx.dosage}` : "Unknown medicine";
  };
  return (
    <div className="space-y-8">
      <section>
        <h3 className="mb-2 font-semibold">Medication entries</h3>
        {bundle.medicationLogs.length === 0 ? (
          <Empty text="The patient hasn't marked any doses in this period." />
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Date</TableHead>
                <TableHead>Scheduled</TableHead>
                <TableHead>Medicine</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Note</TableHead>
                <TableHead>Recorded</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {bundle.medicationLogs.map((l) => (
                <TableRow key={l.id}>
                  <TableCell>{formatDate(l.log_date)}</TableCell>
                  <TableCell>{l.scheduled_time}</TableCell>
                  <TableCell>{rxName(l.prescription_id)}</TableCell>
                  <TableCell>
                    <DoseBadge status={l.status} />
                  </TableCell>
                  <TableCell className="text-muted-foreground">{l.note || "—"}</TableCell>
                  <TableCell className="text-muted-foreground">{formatDateTime(l.logged_at)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </section>
      <section>
        <h3 className="mb-2 font-semibold">Symptoms</h3>
        {bundle.symptomLogs.length === 0 ? (
          <Empty text="No symptoms logged in this period." />
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Date</TableHead>
                <TableHead>Symptom</TableHead>
                <TableHead>Severity</TableHead>
                <TableHead>Notes</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {bundle.symptomLogs.map((s) => (
                <TableRow key={s.id}>
                  <TableCell>{formatDate(s.log_date)}</TableCell>
                  <TableCell>{s.symptom}</TableCell>
                  <TableCell>{s.severity}/10</TableCell>
                  <TableCell className="text-muted-foreground">{s.notes || "—"}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </section>
      <section>
        <h3 className="mb-2 font-semibold">Meals</h3>
        <p className="mb-2 text-xs text-muted-foreground">Calories and nutrients are the patient's own estimates.</p>
        {bundle.mealLogs.length === 0 ? (
          <Empty text="No meals logged in this period." />
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Date</TableHead>
                <TableHead>Meal</TableHead>
                <TableHead>Description</TableHead>
                <TableHead>kcal</TableHead>
                <TableHead>Carbs / protein / fat (g)</TableHead>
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
                    {m.carbs_g ?? "—"} / {m.protein_g ?? "—"} / {m.fat_g ?? "—"}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </section>
    </div>
  );
}

export function MeasurementsTable({
  measurements,
  onDelete,
  onEdit,
}: {
  measurements: PatientBundle["measurements"];
  onDelete?: (id: string) => void;
  onEdit?: (measurement: PatientBundle["measurements"][number]) => void;
}) {
  if (measurements.length === 0) return <Empty text="No measurements in this period." />;
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>When</TableHead>
          <TableHead>Measurement</TableHead>
          <TableHead>Reading</TableHead>
          <TableHead>Source</TableHead>
          <TableHead>Note</TableHead>
          {(onDelete || onEdit) && <TableHead className="w-0" />}
        </TableRow>
      </TableHeader>
      <TableBody>
        {measurements.map((m) => (
          <TableRow key={m.id}>
            <TableCell>{formatDateTime(m.measured_at)}</TableCell>
            <TableCell>{metricLabel(m.metric)}</TableCell>
            <TableCell className="font-medium">{formatReading(m)}</TableCell>
            <TableCell>
              <Badge variant={m.source === "wearable" ? "secondary" : "outline"} className="capitalize">
                {m.source}
              </Badge>
            </TableCell>
            <TableCell className="text-muted-foreground">{m.note || "—"}</TableCell>
            {(onDelete || onEdit) && (
              <TableCell>
                <span className="flex gap-3">
                  {onEdit && (
                    <button
                      type="button"
                      className="text-sm text-primary hover:underline"
                      aria-label={`Edit ${metricLabel(m.metric)} ${formatReading(m)}`}
                      onClick={() => onEdit(m)}
                    >
                      Edit
                    </button>
                  )}
                  {onDelete && (
                    <button
                      type="button"
                      className="text-sm text-destructive hover:underline"
                      aria-label={`Delete ${metricLabel(m.metric)} ${formatReading(m)}`}
                      onClick={() => onDelete(m.id)}
                    >
                      Delete
                    </button>
                  )}
                </span>
              </TableCell>
            )}
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
