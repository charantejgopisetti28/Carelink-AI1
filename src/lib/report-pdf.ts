import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import type { ReportStats } from "./analysis";
import { formatDate, formatDateTime } from "./dates";
import { formatReading, metricLabel, type PatientBundle } from "./patient-data";
import { AI_DISCLAIMER, type ReportContent } from "./report-types";

export interface ReportPdfInput {
  patientName: string;
  patientLine: string;
  periodStart: string;
  periodEnd: string;
  createdAt: string;
  aiGenerated: boolean;
  reviewed: boolean;
  reviewedAt: string | null;
  doctorNotes: string;
  content: ReportContent;
  stats: ReportStats | null;
  bundle: PatientBundle;
}

/** The built-in PDF fonts cover Western characters only. */
function clean(text: string): string {
  return text
    .replace(/[\u2013\u2014]/g, "-")
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/\u2026/g, "...")
    .replace(/\u2265/g, ">=")
    .replace(/\u2264/g, "<=")
    .replace(/[^\x09\x0A\x0D\x20-\x7E\u00A0-\u00FF]/g, "?");
}

const STATUS_LABEL: Record<string, string> = {
  aligned: "Aligned",
  partially_aligned: "Partly aligned",
  not_aligned: "Not aligned",
  insufficient_data: "Insufficient data",
};

export function reportFileName(input: Pick<ReportPdfInput, "patientName" | "periodEnd">): string {
  const slug = input.patientName.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "patient";
  return `care-report-${slug}-${input.periodEnd}.pdf`;
}

export function buildReportPdf(input: ReportPdfInput): jsPDF {
  const doc = new jsPDF({ unit: "mm", format: "a4" });
  const M = 14;
  const width = doc.internal.pageSize.getWidth() - M * 2;
  const bottom = doc.internal.pageSize.getHeight() - 18;
  let y = 18;

  const ensure = (space: number) => {
    if (y + space > bottom) {
      doc.addPage();
      y = 18;
    }
  };
  const heading = (text: string) => {
    ensure(16);
    y += 2;
    doc.setFont("helvetica", "bold");
    doc.setFontSize(12);
    doc.text(clean(text), M, y);
    y += 6;
  };
  const para = (text: string, size = 10) => {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(size);
    const lines = doc.splitTextToSize(clean(text), width) as string[];
    for (const line of lines) {
      ensure(5);
      doc.text(line, M, y);
      y += size * 0.48;
    }
    y += 2;
  };
  const bullets = (items: string[], empty: string) => {
    if (items.length === 0) para(empty);
    else for (const item of items) para(`- ${item}`);
  };
  const table = (head: string[], body: string[][]) => {
    ensure(20);
    autoTable(doc, {
      startY: y,
      head: [head.map(clean)],
      body: body.map((row) => row.map(clean)),
      margin: { left: M, right: M, bottom: 18 },
      styles: { fontSize: 8.5, cellPadding: 1.5, overflow: "linebreak" },
      headStyles: { fillColor: [38, 84, 124] },
    });
    const last = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable;
    y = (last?.finalY ?? y) + 6;
  };

  doc.setFont("helvetica", "bold");
  doc.setFontSize(16);
  doc.text("Patient review report", M, y);
  y += 8;
  para(`${input.patientName}${input.patientLine ? ` - ${input.patientLine}` : ""}`, 11);
  para(
    `Period ${formatDate(input.periodStart)} to ${formatDate(input.periodEnd)} | Created ${formatDateTime(input.createdAt)} | ${
      input.reviewed ? `Reviewed by the doctor${input.reviewedAt ? ` on ${formatDateTime(input.reviewedAt)}` : ""}` : "Awaiting the doctor's review"
    }`,
    9,
  );
  para(AI_DISCLAIMER, 8.5);

  heading(input.aiGenerated ? "AI summary" : "Summary (calculated figures only)");
  para(input.content.summary || "No summary available.");

  heading("Flags for the doctor's attention");
  const flags = input.content.warning_flags;
  if (flags.length === 0) para("None.");
  else table(["Severity", "Flag", "Evidence"], flags.map((f) => [f.severity, f.title, f.evidence]));

  if (input.content.care_plan_comparison.length > 0) {
    heading("Compared with the care plan");
    table(
      ["Area", "Care plan", "Observed", "Status"],
      input.content.care_plan_comparison.map((c) => [c.area, c.prescribed, c.observed, STATUS_LABEL[c.status] ?? c.status]),
    );
  }

  heading("Trends");
  bullets(input.content.trends, "No trends identified.");
  heading("Missing information");
  bullets(input.content.missing_information, "Nothing missing was identified.");
  if (input.content.questions_for_doctor.length > 0) {
    heading("Points the doctor may wish to consider");
    bullets(input.content.questions_for_doctor, "");
  }

  const s = input.stats;
  if (s) {
    heading("Calculated figures");
    const a = s.adherence;
    para(
      a.adherencePct == null
        ? "No doses were scheduled in this period."
        : `Medication: ${a.taken + a.delayed} of ${a.expected} scheduled doses recorded as taken (${a.adherencePct}%), of which ${a.delayed} delayed; ${a.missed} missed; ${a.unlogged} with no entry.`,
    );
    if (a.perMedication.length > 0) {
      table(
        ["Medicine", "Scheduled", "Taken", "Delayed", "Missed", "No entry"],
        a.perMedication.map((m) => [`${m.name} ${m.dosage}`, String(m.expected), String(m.taken), String(m.delayed), String(m.missed), String(m.unlogged)]),
      );
    }
    if (s.measurements.length > 0) {
      table(
        ["Measurement", "Readings", "Average", "Range", "Latest", "Trend", "Outside target", "Target"],
        s.measurements.map((m) => [
          `${m.label} (${m.unit})`,
          `${m.count}${m.wearableCount ? ` (${m.wearableCount} wearable)` : ""}`,
          m.avg2 != null ? `${m.avg}/${m.avg2}` : String(m.avg),
          `${m.min}-${m.max}`,
          `${m.latest} on ${formatDateTime(m.latestAt)}`,
          m.trend,
          String(m.outOfTarget),
          m.target ?? "-",
        ]),
      );
    }
    para(
      `Meals: ${s.meals.entries} entries on ${s.meals.daysLogged} of ${s.days} days` +
        (s.meals.avgDailyCalories != null ? `, average ${s.meals.avgDailyCalories} kcal a logged day (patient estimates)` : "") +
        (s.meals.calorieTarget != null ? `, target ${s.meals.calorieTarget} kcal, ${s.meals.daysOverTarget} days above it` : "") +
        ".",
    );
    para(
      `Symptoms: ${s.symptoms.entries} entries` +
        (s.symptoms.maxSeverity != null ? `, highest severity ${s.symptoms.maxSeverity}/10` : "") +
        ".",
    );
    if (s.flags.length > 0) {
      table(["Severity", "Calculated check", "Evidence"], s.flags.map((f) => [f.severity, f.title, f.evidence]));
    }
  }

  heading("Doctor's notes");
  para(input.doctorNotes.trim() || "No notes recorded.");

  const b = input.bundle;
  heading("Source entries");
  para("The patient's own entries and device readings for the period, with dates and times.", 9);
  if (b.measurements.length > 0) {
    table(
      ["When", "Measurement", "Reading", "Source", "Note"],
      b.measurements.map((m) => [formatDateTime(m.measured_at), metricLabel(m.metric), formatReading(m), m.source, m.note || ""]),
    );
  }
  if (b.medicationLogs.length > 0) {
    table(
      ["Date", "Scheduled", "Medicine", "Status", "Note"],
      b.medicationLogs.map((l) => {
        const rx = b.prescriptions.find((r) => r.id === l.prescription_id);
        return [formatDate(l.log_date), l.scheduled_time, rx ? `${rx.medication_name} ${rx.dosage}` : "Unknown", l.status, l.note || ""];
      }),
    );
  }
  if (b.symptomLogs.length > 0) {
    table(
      ["Date", "Symptom", "Severity", "Notes"],
      b.symptomLogs.map((x) => [formatDate(x.log_date), x.symptom, `${x.severity}/10`, x.notes || ""]),
    );
  }
  if (b.mealLogs.length > 0) {
    table(
      ["Date", "Meal", "Description", "kcal (estimate)"],
      b.mealLogs.map((m) => [formatDate(m.log_date), m.meal_type, m.description, m.calories != null ? String(m.calories) : "-"]),
    );
  }

  const pages = doc.getNumberOfPages();
  for (let i = 1; i <= pages; i += 1) {
    doc.setPage(i);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(110);
    doc.text("Decision support for a doctor's review. Not a diagnosis or prescription.", M, doc.internal.pageSize.getHeight() - 9);
    doc.text(`Page ${i} of ${pages}`, doc.internal.pageSize.getWidth() - M, doc.internal.pageSize.getHeight() - 9, { align: "right" });
    doc.setTextColor(0);
  }
  return doc;
}

export function downloadReportPdf(input: ReportPdfInput): void {
  buildReportPdf(input).save(reportFileName(input));
}
