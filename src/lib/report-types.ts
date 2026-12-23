import { z } from "zod";
import type { ReportStats } from "./analysis";

export const AI_DISCLAIMER =
  "Decision support only. This summary organises patient-entered and device data for a doctor's review. It does not diagnose, prescribe or change treatment. Patient entries, meal estimates and wearable readings may be inaccurate.";

export const reportContentSchema = z.object({
  summary: z.string(),
  care_plan_comparison: z.array(
    z.object({
      area: z.string(),
      prescribed: z.string(),
      observed: z.string(),
      status: z.enum(["aligned", "partially_aligned", "not_aligned", "insufficient_data"]),
    }),
  ),
  trends: z.array(z.string()),
  missing_information: z.array(z.string()),
  warning_flags: z.array(
    z.object({
      severity: z.enum(["high", "medium", "low"]),
      title: z.string(),
      evidence: z.string(),
    }),
  ),
  questions_for_doctor: z.array(z.string()),
});

export type ReportContent = z.infer<typeof reportContentSchema>;

export function parseReportContent(value: unknown): ReportContent {
  const r = reportContentSchema.safeParse(value);
  if (r.success) return r.data;
  return {
    summary: "",
    care_plan_comparison: [],
    trends: [],
    missing_information: [],
    warning_flags: [],
    questions_for_doctor: [],
  };
}

export function parseReportStats(value: unknown): ReportStats | null {
  if (value && typeof value === "object" && "adherence" in value && "flags" in value) {
    return value as ReportStats;
  }
  return null;
}

/** Summary built only from counted data, used when the AI summary is unavailable. */
export function fallbackContent(stats: ReportStats): ReportContent {
  const a = stats.adherence;
  const parts: string[] = [];
  parts.push(
    a.adherencePct == null
      ? "No scheduled doses fell in this period."
      : `${a.taken + a.delayed} of ${a.expected} scheduled doses were recorded as taken (${a.adherencePct}%), ${a.missed} missed and ${a.unlogged} without an entry.`,
  );
  parts.push(`${stats.symptoms.entries} symptom entries and ${stats.meals.entries} meal entries were logged over ${stats.days} days.`);
  if (stats.measurements.length) {
    parts.push(
      `Measurements recorded: ${stats.measurements.map((m) => `${m.label.toLowerCase()} (${m.count})`).join(", ")}.`,
    );
  }
  return {
    summary: parts.join(" "),
    care_plan_comparison: [],
    trends: stats.measurements
      .filter((m) => m.trend === "rising" || m.trend === "falling")
      .map((m) => `${m.label} is ${m.trend} across the period (average ${m.avg}${m.avg2 != null ? `/${m.avg2}` : ""} ${m.unit}).`),
    missing_information: stats.missing,
    warning_flags: stats.flags,
    questions_for_doctor: [],
  };
}
