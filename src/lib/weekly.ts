import { z } from "zod";
import type { ReportStats } from "./analysis";
import { eachDate } from "./dates";
import type { PatientBundle } from "./patient-data";

export const WEEKLY_DISCLAIMER =
  "This report describes what was recorded. It is not a diagnosis and cannot tell whether you are medically well. Meal figures are estimates, including those from photographs, and wearable readings may be inaccurate. Your doctor decides any change to your treatment.";

export interface WeekExtras {
  nutrition: {
    daysLogged: number;
    avgCalories: number | null;
    avgProtein: number | null;
    avgCarbs: number | null;
    avgFat: number | null;
    avgFiber: number | null;
    avgSugar: number | null;
    totalCalories: number;
    perDay: { date: string; calories: number }[];
    photoMeals: number;
  };
  sleep: { nights: number; avgHours: number | null; minHours: number | null; maxHours: number | null };
  consistency: { daysWithAnyEntry: number; days: number };
}

export interface WeekStats {
  core: ReportStats;
  extras: WeekExtras;
}

const round1 = (n: number) => Math.round(n * 10) / 10;

export function computeWeekExtras(bundle: Omit<PatientBundle, "patient">, start: string, end: string): WeekExtras {
  const dates = eachDate(start, end);
  const byDay = new Map<string, { calories: number; protein: number; carbs: number; fat: number; fiber: number; sugar: number }>();
  for (const m of bundle.mealLogs) {
    const cur = byDay.get(m.log_date) ?? { calories: 0, protein: 0, carbs: 0, fat: 0, fiber: 0, sugar: 0 };
    cur.calories += m.calories ?? 0;
    cur.protein += Number(m.protein_g ?? 0);
    cur.carbs += Number(m.carbs_g ?? 0);
    cur.fat += Number(m.fat_g ?? 0);
    cur.fiber += Number(m.fiber_g ?? 0);
    cur.sugar += Number(m.sugar_g ?? 0);
    byDay.set(m.log_date, cur);
  }
  const days = [...byDay.values()];
  const avg = (pick: (d: (typeof days)[number]) => number) => {
    const withValue = days.map(pick).filter((v) => v > 0);
    return withValue.length ? round1(withValue.reduce((s, v) => s + v, 0) / withValue.length) : null;
  };
  const sleep = bundle.measurements.filter((m) => m.metric === "sleep_hours").map((m) => Number(m.value));
  const active = new Set<string>();
  for (const l of bundle.medicationLogs) active.add(l.log_date);
  for (const l of bundle.symptomLogs) active.add(l.log_date);
  for (const l of bundle.mealLogs) active.add(l.log_date);
  for (const m of bundle.measurements) active.add(m.measured_at.slice(0, 10));
  return {
    nutrition: {
      daysLogged: byDay.size,
      avgCalories: avg((d) => d.calories) == null ? null : Math.round(avg((d) => d.calories) ?? 0),
      avgProtein: avg((d) => d.protein),
      avgCarbs: avg((d) => d.carbs),
      avgFat: avg((d) => d.fat),
      avgFiber: avg((d) => d.fiber),
      avgSugar: avg((d) => d.sugar),
      totalCalories: Math.round(days.reduce((s, d) => s + d.calories, 0)),
      perDay: dates.map((date) => ({ date, calories: Math.round(byDay.get(date)?.calories ?? 0) })),
      photoMeals: bundle.mealLogs.filter((m) => m.source === "photo").length,
    },
    sleep: {
      nights: sleep.length,
      avgHours: sleep.length ? round1(sleep.reduce((s, v) => s + v, 0) / sleep.length) : null,
      minHours: sleep.length ? Math.min(...sleep) : null,
      maxHours: sleep.length ? Math.max(...sleep) : null,
    },
    consistency: { daysWithAnyEntry: dates.filter((d) => active.has(d)).length, days: dates.length },
  };
}

export function hasAnyEntry(bundle: Omit<PatientBundle, "patient">): boolean {
  return bundle.medicationLogs.length + bundle.symptomLogs.length + bundle.mealLogs.length + bundle.measurements.length > 0;
}

const flag = z.object({ severity: z.enum(["high", "medium", "low"]), title: z.string(), evidence: z.string() });

export const weeklyContentSchema = z.object({
  overall: z.string(),
  improving: z.array(z.string()),
  declining: z.array(z.string()),
  medication: z.string(),
  nutrition: z.string(),
  sleep: z.string(),
  wearables: z.string(),
  needs_attention: z.array(flag),
  patient: z.object({
    progress: z.string(),
    concerns: z.string(),
    medication: z.string(),
    diet: z.string(),
    contact_doctor: z.string(),
  }),
  clinical_summary: z.string(),
});
export type WeeklyContent = z.infer<typeof weeklyContentSchema>;

export function parseWeeklyContent(value: unknown): WeeklyContent | null {
  const r = weeklyContentSchema.safeParse(value);
  return r.success ? r.data : null;
}

export function parseWeekStats(value: unknown): WeekStats | null {
  if (value && typeof value === "object" && "core" in value && "extras" in value) return value as WeekStats;
  return null;
}

/** Report built only from counted figures, used when the AI analysis is unavailable. */
export function fallbackWeekly(cur: WeekStats, prev: WeekStats | null): WeeklyContent {
  const a = cur.core.adherence;
  const pa = prev?.core.adherence.adherencePct ?? null;
  const med =
    a.adherencePct == null
      ? "No doses were scheduled this week."
      : `${a.taken + a.delayed} of ${a.expected} scheduled doses were recorded as taken (${a.adherencePct}%); ${a.missed} were missed or skipped and ${a.unlogged} have no entry.` +
        (pa != null ? ` The week before it was ${pa}%.` : "");
  const n = cur.extras.nutrition;
  const nutrition =
    n.avgCalories == null
      ? `Meals were logged on ${n.daysLogged} of ${cur.extras.consistency.days} days, without calorie estimates.`
      : `Meals were logged on ${n.daysLogged} of ${cur.extras.consistency.days} days, averaging about ${n.avgCalories} kcal a logged day (estimates)` +
        (cur.core.meals.calorieTarget != null ? ` against a target of ${cur.core.meals.calorieTarget} kcal.` : ".");
  const s = cur.extras.sleep;
  const sleep = s.avgHours == null ? "No sleep was recorded this week." : `Sleep was recorded on ${s.nights} nights, averaging ${s.avgHours} hours (range ${s.minHours}-${s.maxHours}).`;
  const improving: string[] = [];
  const declining: string[] = [];
  if (a.adherencePct != null && pa != null) {
    if (a.adherencePct > pa) improving.push(`Doses recorded as taken rose from ${pa}% to ${a.adherencePct}%.`);
    if (a.adherencePct < pa) declining.push(`Doses recorded as taken fell from ${pa}% to ${a.adherencePct}%.`);
  }
  const wear = cur.core.measurements.filter((m) => m.wearableCount > 0);
  return {
    overall: `Figures counted from ${cur.extras.consistency.daysWithAnyEntry} days with entries out of ${cur.extras.consistency.days}. The AI analysis was unavailable, so this report lists the calculated figures only.`,
    improving,
    declining,
    medication: med,
    nutrition,
    sleep,
    wearables: wear.length ? wear.map((m) => `${m.label}: average ${m.avg} ${m.unit} from ${m.count} readings`).join("; ") + "." : "No wearable readings this week.",
    needs_attention: cur.core.flags,
    patient: {
      progress: "There is not enough analysis to say whether your recorded progress is improving. The figures below show what you recorded.",
      concerns: cur.core.flags.length ? "Some entries were outside your care-plan targets. They are listed under items needing attention." : "No entries were outside your care-plan targets.",
      medication: med,
      diet: nutrition,
      contact_doctor: cur.core.flags.some((f) => f.severity === "high")
        ? "Some entries this week may deserve your doctor's attention. Consider contacting your doctor."
        : "Contact your doctor if you feel unwell or have questions about your plan.",
    },
    clinical_summary: [med, nutrition, sleep].join(" "),
  };
}
