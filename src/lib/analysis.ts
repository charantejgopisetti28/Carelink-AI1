// Rule-based evidence that sits beside every AI summary: counts, averages and
// out-of-target readings computed directly from stored entries. Nothing here
// diagnoses; flags only point the doctor at entries worth a look.
import { eachDate } from "./dates";
import type { CarePlan, PatientBundle } from "./patient-data";
import { METRICS, isMetricKey } from "./patient-data";

export interface MedicationAdherence {
  prescriptionId: string;
  name: string;
  dosage: string;
  expected: number;
  taken: number;
  delayed: number;
  missed: number;
  unlogged: number;
}

export interface MetricSummary {
  metric: string;
  label: string;
  unit: string;
  count: number;
  avg: number;
  avg2: number | null;
  min: number;
  max: number;
  latest: string;
  latestAt: string;
  trend: "rising" | "falling" | "stable" | "insufficient data";
  outOfTarget: number;
  target: string | null;
  wearableCount: number;
}

export interface Flag {
  severity: "high" | "medium" | "low";
  title: string;
  evidence: string;
}

export interface ReportStats {
  periodStart: string;
  periodEnd: string;
  days: number;
  adherence: {
    expected: number;
    taken: number;
    delayed: number;
    missed: number;
    unlogged: number;
    /** Doses taken (on time or delayed) out of doses expected, 0-100. Null when nothing was due. */
    adherencePct: number | null;
    perMedication: MedicationAdherence[];
    perDay: { date: string; taken: number; delayed: number; missed: number; unlogged: number }[];
  };
  measurements: MetricSummary[];
  meals: {
    daysLogged: number;
    entries: number;
    avgDailyCalories: number | null;
    calorieTarget: number | null;
    daysOverTarget: number;
  };
  symptoms: {
    entries: number;
    maxSeverity: number | null;
    top: { symptom: string; count: number; avgSeverity: number }[];
  };
  missing: string[];
  flags: Flag[];
}

function round1(n: number): number {
  return Math.round(n * 10) / 10;
}

function trendOf(values: number[]): MetricSummary["trend"] {
  if (values.length < 4) return "insufficient data";
  const half = Math.floor(values.length / 2);
  const first = values.slice(0, half);
  const second = values.slice(values.length - half);
  const a = first.reduce((s, v) => s + v, 0) / first.length;
  const b = second.reduce((s, v) => s + v, 0) / second.length;
  if (a === 0) return "stable";
  const change = (b - a) / Math.abs(a);
  if (change > 0.05) return "rising";
  if (change < -0.05) return "falling";
  return "stable";
}

function targetFor(metric: string, plan: CarePlan | null): { text: string | null; isOut: (v: number, v2: number | null) => boolean } {
  const never = () => false;
  if (!plan) return { text: null, isOut: never };
  switch (metric) {
    case "blood_pressure": {
      const s = plan.target_systolic_max;
      const d = plan.target_diastolic_max;
      if (s == null && d == null) return { text: null, isOut: never };
      return {
        text: `at or below ${s ?? "—"}/${d ?? "—"} mmHg`,
        isOut: (v, v2) => (s != null && v > s) || (d != null && v2 != null && v2 > d),
      };
    }
    case "glucose":
      return plan.target_glucose_max == null
        ? { text: null, isOut: never }
        : { text: `at or below ${plan.target_glucose_max} mg/dL`, isOut: (v) => v > (plan.target_glucose_max ?? Infinity) };
    case "heart_rate":
      return plan.target_heart_rate_max == null
        ? { text: null, isOut: never }
        : { text: `at or below ${plan.target_heart_rate_max} bpm`, isOut: (v) => v > (plan.target_heart_rate_max ?? Infinity) };
    case "spo2":
      return plan.target_spo2_min == null
        ? { text: null, isOut: never }
        : { text: `at or above ${plan.target_spo2_min}%`, isOut: (v) => v < (plan.target_spo2_min ?? -Infinity) };
    case "sleep_hours":
      return plan.target_sleep_hours_min == null
        ? { text: null, isOut: never }
        : { text: `at least ${plan.target_sleep_hours_min} h`, isOut: (v) => v < (plan.target_sleep_hours_min ?? -Infinity) };
    case "steps":
      return plan.target_steps_min == null
        ? { text: null, isOut: never }
        : { text: `at least ${plan.target_steps_min} steps`, isOut: (v) => v < (plan.target_steps_min ?? -Infinity) };
    default:
      return { text: null, isOut: never };
  }
}

export function computeStats(
  bundle: Omit<PatientBundle, "patient">,
  periodStart: string,
  periodEnd: string,
): ReportStats {
  const dates = eachDate(periodStart, periodEnd);
  const plan = bundle.carePlans.find((p) => p.status === "active") ?? null;

  // --- Medication adherence -------------------------------------------------
  const logKey = (rxId: string, date: string, time: string) => `${rxId}|${date}|${time}`;
  const logs = new Map<string, string>();
  for (const l of bundle.medicationLogs) logs.set(logKey(l.prescription_id, l.log_date, l.scheduled_time), l.status);

  const perDayMap = new Map(dates.map((d) => [d, { date: d, taken: 0, delayed: 0, missed: 0, unlogged: 0 }]));
  const perMedication: MedicationAdherence[] = [];
  for (const rx of bundle.prescriptions) {
    if (!rx.active) continue;
    const row: MedicationAdherence = {
      prescriptionId: rx.id,
      name: rx.medication_name,
      dosage: rx.dosage,
      expected: 0,
      taken: 0,
      delayed: 0,
      missed: 0,
      unlogged: 0,
    };
    for (const date of dates) {
      if (date < rx.start_date) continue;
      if (rx.end_date && date > rx.end_date) continue;
      const day = perDayMap.get(date);
      for (const time of rx.schedule_times) {
        row.expected += 1;
        const status = logs.get(logKey(rx.id, date, time));
        // "Skipped" and "not available" both mean the dose was not taken.
        const bucket =
          status === "taken" || status === "delayed"
            ? status
            : status === "missed" || status === "skipped" || status === "not_available"
              ? "missed"
              : "unlogged";
        row[bucket] += 1;
        if (day) day[bucket] += 1;
      }
    }
    perMedication.push(row);
  }
  const sum = (k: "expected" | "taken" | "delayed" | "missed" | "unlogged") =>
    perMedication.reduce((s, r) => s + r[k], 0);
  const expected = sum("expected");
  const taken = sum("taken");
  const delayed = sum("delayed");
  const missed = sum("missed");
  const unlogged = sum("unlogged");
  const adherencePct = expected === 0 ? null : Math.round(((taken + delayed) / expected) * 100);

  // --- Measurements ---------------------------------------------------------
  const byMetric = new Map<string, PatientBundle["measurements"]>();
  for (const m of bundle.measurements) {
    const list = byMetric.get(m.metric) ?? [];
    list.push(m);
    byMetric.set(m.metric, list);
  }
  const measurements: MetricSummary[] = [];
  for (const [metric, rows] of byMetric) {
    const sorted = [...rows].sort((a, b) => a.measured_at.localeCompare(b.measured_at));
    const last = sorted[sorted.length - 1];
    if (!last) continue;
    const values = sorted.map((r) => Number(r.value));
    const values2 = sorted.map((r) => r.value2).filter((v): v is number => v != null).map(Number);
    const t = targetFor(metric, plan);
    measurements.push({
      metric,
      label: isMetricKey(metric) ? METRICS[metric].label : metric,
      unit: last.unit,
      count: sorted.length,
      avg: round1(values.reduce((s, v) => s + v, 0) / values.length),
      avg2: values2.length ? round1(values2.reduce((s, v) => s + v, 0) / values2.length) : null,
      min: Math.min(...values),
      max: Math.max(...values),
      latest: last.value2 != null ? `${last.value}/${last.value2}` : String(last.value),
      latestAt: last.measured_at,
      trend: trendOf(values),
      outOfTarget: sorted.filter((r) => t.isOut(Number(r.value), r.value2 == null ? null : Number(r.value2))).length,
      target: t.text,
      wearableCount: sorted.filter((r) => r.source === "wearable").length,
    });
  }
  measurements.sort((a, b) => a.label.localeCompare(b.label));

  // --- Meals ----------------------------------------------------------------
  const caloriesByDay = new Map<string, number>();
  const mealDays = new Set<string>();
  for (const m of bundle.mealLogs) {
    mealDays.add(m.log_date);
    if (m.calories != null) caloriesByDay.set(m.log_date, (caloriesByDay.get(m.log_date) ?? 0) + m.calories);
  }
  const calorieTotals = [...caloriesByDay.values()];
  const calorieTarget = plan?.daily_calorie_target ?? null;
  const meals = {
    daysLogged: mealDays.size,
    entries: bundle.mealLogs.length,
    avgDailyCalories: calorieTotals.length
      ? Math.round(calorieTotals.reduce((s, v) => s + v, 0) / calorieTotals.length)
      : null,
    calorieTarget,
    daysOverTarget: calorieTarget == null ? 0 : calorieTotals.filter((c) => c > calorieTarget).length,
  };

  // --- Symptoms -------------------------------------------------------------
  const bySymptom = new Map<string, { count: number; total: number }>();
  for (const s of bundle.symptomLogs) {
    const key = s.symptom.trim().toLowerCase();
    const cur = bySymptom.get(key) ?? { count: 0, total: 0 };
    cur.count += 1;
    cur.total += s.severity;
    bySymptom.set(key, cur);
  }
  const symptoms = {
    entries: bundle.symptomLogs.length,
    maxSeverity: bundle.symptomLogs.length ? Math.max(...bundle.symptomLogs.map((s) => s.severity)) : null,
    top: [...bySymptom.entries()]
      .map(([symptom, v]) => ({ symptom, count: v.count, avgSeverity: round1(v.total / v.count) }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 5),
  };

  // --- Missing information --------------------------------------------------
  const missing: string[] = [];
  if (!plan) missing.push("No active care plan is recorded for this patient.");
  if (plan && perMedication.length === 0) missing.push("The care plan has no active prescriptions.");
  if (unlogged > 0) missing.push(`${unlogged} of ${expected} scheduled doses have no entry (not marked taken, delayed or missed).`);
  if (meals.daysLogged < dates.length) missing.push(`Meals were logged on ${meals.daysLogged} of ${dates.length} days.`);
  if (bundle.symptomLogs.length === 0) missing.push("No symptom entries in this period.");
  if (bundle.measurements.length === 0) missing.push("No health measurements in this period.");
  if (plan) {
    const have = new Set(measurements.map((m) => m.metric));
    const wanted: [string, unknown][] = [
      ["blood_pressure", plan.target_systolic_max ?? plan.target_diastolic_max],
      ["glucose", plan.target_glucose_max],
      ["heart_rate", plan.target_heart_rate_max],
      ["spo2", plan.target_spo2_min],
      ["sleep_hours", plan.target_sleep_hours_min],
      ["steps", plan.target_steps_min],
    ];
    for (const [metric, target] of wanted) {
      if (target != null && !have.has(metric)) {
        const label = isMetricKey(metric) ? METRICS[metric].label : metric;
        missing.push(`The care plan sets a target for ${label.toLowerCase()} but no readings were recorded.`);
      }
    }
    if (plan.daily_calorie_target != null && meals.avgDailyCalories == null) {
      missing.push("The care plan sets a calorie target but no meal entry includes a calorie estimate.");
    }
  }

  // --- Flags for the doctor's attention -------------------------------------
  const flags: Flag[] = [];
  if (adherencePct != null && adherencePct < 80) {
    flags.push({
      severity: adherencePct < 50 ? "high" : "medium",
      title: "Medication adherence below 80%",
      evidence: `${taken + delayed} of ${expected} scheduled doses recorded as taken (${adherencePct}%); ${missed} missed, ${unlogged} without an entry.`,
    });
  }
  for (const r of perMedication) {
    if (r.expected >= 3 && r.missed / r.expected >= 0.3) {
      flags.push({
        severity: "medium",
        title: `${r.name}: repeated missed doses`,
        evidence: `${r.missed} of ${r.expected} scheduled doses of ${r.name} ${r.dosage} marked missed.`,
      });
    }
  }
  for (const m of measurements) {
    if (m.outOfTarget >= 2 && m.target) {
      flags.push({
        severity: m.outOfTarget / m.count >= 0.5 ? "high" : "medium",
        title: `${m.label}: readings outside the care-plan target`,
        evidence: `${m.outOfTarget} of ${m.count} readings outside target (${m.target}); latest ${m.latest} ${m.unit}, trend ${m.trend}.`,
      });
    }
  }
  const severe = bundle.symptomLogs.filter((s) => s.severity >= 7);
  if (severe.length > 0) {
    const worst = [...severe].sort((a, b) => b.severity - a.severity)[0];
    flags.push({
      severity: "high",
      title: "Patient reported a severe symptom",
      evidence: `${severe.length} entr${severe.length === 1 ? "y" : "ies"} rated 7/10 or higher${worst ? `, e.g. "${worst.symptom}" ${worst.severity}/10 on ${worst.log_date}` : ""}.`,
    });
  }
  if (meals.calorieTarget != null && calorieTotals.length >= 3 && meals.daysOverTarget / calorieTotals.length >= 0.5) {
    flags.push({
      severity: "low",
      title: "Logged calories often above the daily target",
      evidence: `${meals.daysOverTarget} of ${calorieTotals.length} logged days above ${meals.calorieTarget} kcal (patient estimates).`,
    });
  }
  const order = { high: 0, medium: 1, low: 2 } as const;
  flags.sort((a, b) => order[a.severity] - order[b.severity]);

  return {
    periodStart,
    periodEnd,
    days: dates.length,
    adherence: { expected, taken, delayed, missed, unlogged, adherencePct, perMedication, perDay: [...perDayMap.values()] },
    measurements,
    meals,
    symptoms,
    missing,
    flags,
  };
}
