import { CartesianGrid, Legend, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { METRIC_KEYS, METRICS, type CarePlan, type Measurement, type MetricKey } from "@/lib/patient-data";

function targetsFor(metric: MetricKey, plan: CarePlan | null): { value: number; label: string }[] {
  if (!plan) return [];
  const out: { value: number; label: string }[] = [];
  const add = (v: number | null, label: string) => {
    if (v != null) out.push({ value: Number(v), label });
  };
  if (metric === "blood_pressure") {
    add(plan.target_systolic_max, "systolic max");
    add(plan.target_diastolic_max, "diastolic max");
  }
  if (metric === "glucose") add(plan.target_glucose_max, "max");
  if (metric === "heart_rate") add(plan.target_heart_rate_max, "max");
  if (metric === "spo2") add(plan.target_spo2_min, "min");
  if (metric === "sleep_hours") add(plan.target_sleep_hours_min, "min");
  if (metric === "steps") add(plan.target_steps_min, "min");
  return out;
}

export function VitalsCharts({ measurements, plan }: { measurements: Measurement[]; plan: CarePlan | null }) {
  const metrics = METRIC_KEYS.filter((k) => measurements.some((m) => m.metric === k));
  if (metrics.length === 0) {
    return <p className="rounded-md border border-dashed p-6 text-center text-sm text-muted-foreground">No measurements recorded in this period.</p>;
  }
  return (
    <div className="grid gap-4 md:grid-cols-2">
      {metrics.map((metric) => {
        const rows = measurements
          .filter((m) => m.metric === metric)
          .sort((a, b) => a.measured_at.localeCompare(b.measured_at))
          .map((m) => ({
            t: new Date(m.measured_at).toLocaleDateString(undefined, { day: "numeric", month: "short" }),
            value: Number(m.value),
            value2: m.value2 == null ? null : Number(m.value2),
          }));
        const targets = targetsFor(metric, plan);
        const wearable = measurements.filter((m) => m.metric === metric && m.source === "wearable").length;
        return (
          <Card key={metric} data-testid={`chart-${metric}`}>
            <CardHeader className="pb-2">
              <CardTitle className="text-base">
                {METRICS[metric].label} <span className="font-normal text-muted-foreground">({METRICS[metric].unit})</span>
              </CardTitle>
              <CardDescription>
                {rows.length} reading{rows.length === 1 ? "" : "s"}
                {wearable > 0 ? `, ${wearable} from wearable` : ""}
                {targets.length > 0 ? ` · care-plan target ${targets.map((t) => `${t.label} ${t.value}`).join(", ")}` : ""}
              </CardDescription>
            </CardHeader>
            <CardContent className="h-56">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={rows} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                  <XAxis dataKey="t" tick={{ fontSize: 11 }} stroke="var(--muted-foreground)" />
                  <YAxis domain={["auto", "auto"]} tick={{ fontSize: 11 }} stroke="var(--muted-foreground)" />
                  <Tooltip contentStyle={{ background: "var(--popover)", border: "1px solid var(--border)", borderRadius: 6, fontSize: 12 }} />
                  {targets.map((t) => (
                    <ReferenceLine key={t.label} y={t.value} stroke="var(--destructive)" strokeDasharray="4 4" />
                  ))}
                  <Line type="monotone" dataKey="value" name={metric === "blood_pressure" ? "Systolic" : METRICS[metric].label} stroke="var(--chart-1)" strokeWidth={2} dot={{ r: 2 }} isAnimationActive={false} />
                  {metric === "blood_pressure" && (
                    <Line type="monotone" dataKey="value2" name="Diastolic" stroke="var(--chart-2)" strokeWidth={2} dot={{ r: 2 }} isAnimationActive={false} />
                  )}
                  {metric === "blood_pressure" && <Legend wrapperStyle={{ fontSize: 12 }} />}
                </LineChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}
