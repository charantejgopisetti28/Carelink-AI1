import { GatewayError, streamChatCompletion } from "@lovable.dev/ai-gateway";
import type { TablesInsert } from "@/integrations/supabase/types";
import type { ReportStats } from "./analysis";
import { addDays, ageFrom } from "./dates";
import type { PatientBundle } from "./patient-data";
import { activePlan, formatReading } from "./patient-data";
import { reportContentSchema, type ReportContent } from "./report-types";

export const AI_MODEL = "google/gemini-3.8-flash";

const SYSTEM_PROMPT = `You prepare decision-support summaries for a licensed doctor who will review them. You are not the clinician.

Hard rules:
- Never diagnose, never name a likely disease or cause, never prescribe, and never recommend starting, stopping or changing any medication, dose, diet or treatment. Those decisions belong to the doctor.
- Only organise and describe the data you are given, compare it with the doctor's own care plan, point out patterns, name missing information, and highlight entries that may deserve the doctor's attention.
- Every statement must be traceable to the supplied data. Quote the values, units and dates you rely on. Do not invent data.
- Wearable readings and patient meal estimates may be inaccurate; say so where relevant. A single reading is not a finding.
- Use neutral wording such as "may warrant review". If data is insufficient, say "insufficient data".
- "questions_for_doctor" are neutral prompts the doctor may wish to consider or ask the patient, never instructions.
- Keep the summary to 4-7 sentences. Return JSON only, matching the schema.`;

const JSON_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["summary", "care_plan_comparison", "trends", "missing_information", "warning_flags", "questions_for_doctor"],
  properties: {
    summary: { type: "string" },
    care_plan_comparison: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["area", "prescribed", "observed", "status"],
        properties: {
          area: { type: "string" },
          prescribed: { type: "string" },
          observed: { type: "string" },
          status: { type: "string", enum: ["aligned", "partially_aligned", "not_aligned", "insufficient_data"] },
        },
      },
    },
    trends: { type: "array", items: { type: "string" } },
    missing_information: { type: "array", items: { type: "string" } },
    warning_flags: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["severity", "title", "evidence"],
        properties: {
          severity: { type: "string", enum: ["high", "medium", "low"] },
          title: { type: "string" },
          evidence: { type: "string" },
        },
      },
    },
    questions_for_doctor: { type: "array", items: { type: "string" } },
  },
};

/** The data sent to the model: no name, email or phone. */
export function buildModelInput(bundle: PatientBundle, stats: ReportStats) {
  const plan = activePlan(bundle);
  const p = bundle.patient;
  return {
    period: { start: stats.periodStart, end: stats.periodEnd, days: stats.days },
    patient: {
      age: ageFrom(p.date_of_birth),
      sex: p.sex,
      recorded_diagnosis: p.diagnosis,
      chronic_conditions: p.chronic_conditions,
      allergies: p.allergies,
      medical_history: p.medical_history,
    },
    doctor_care_plan: plan
      ? {
          title: plan.title,
          diagnosis: plan.diagnosis,
          diet_guidance: plan.diet_guidance,
          activity_guidance: plan.activity_guidance,
          notes: plan.notes,
          follow_up_date: plan.follow_up_date,
          targets: {
            daily_calories_kcal: plan.daily_calorie_target,
            blood_pressure_max_mmHg: plan.target_systolic_max != null || plan.target_diastolic_max != null
              ? `${plan.target_systolic_max ?? "-"}/${plan.target_diastolic_max ?? "-"}`
              : null,
            glucose_max_mg_dL: plan.target_glucose_max,
            heart_rate_max_bpm: plan.target_heart_rate_max,
            spo2_min_percent: plan.target_spo2_min,
            sleep_min_hours: plan.target_sleep_hours_min,
            steps_min_per_day: plan.target_steps_min,
          },
          meal_times: { breakfast: plan.breakfast_time, lunch: plan.lunch_time, snack: plan.snack_time, dinner: plan.dinner_time },
        }
      : null,
    prescriptions: bundle.prescriptions
      .filter((r) => r.active)
      .map((r) => ({ medication: r.medication_name, dosage: r.dosage, frequency: r.frequency, times: r.schedule_times, food_timing: r.food_timing, instructions: r.instructions, start: r.start_date, end: r.end_date })),
    computed_statistics: stats,
    medication_entries: bundle.medicationLogs.map((l) => {
      const rx = bundle.prescriptions.find((r) => r.id === l.prescription_id);
      return { date: l.log_date, time: l.scheduled_time, medication: rx?.medication_name ?? "unknown", status: l.status, note: l.note };
    }),
    symptom_entries: bundle.symptomLogs.map((s) => ({ date: s.log_date, symptom: s.symptom, severity_1_to_10: s.severity, notes: s.notes })),
    meal_entries: bundle.mealLogs.map((m) => ({ date: m.log_date, meal: m.meal_type, description: m.description, estimated_kcal: m.calories, carbs_g: m.carbs_g, protein_g: m.protein_g, fat_g: m.fat_g, fiber_g: m.fiber_g, sugar_g: m.sugar_g, from_photo: m.source === "photo" })),
    measurements: bundle.measurements.map((m) => ({ at: m.measured_at, metric: m.metric, reading: formatReading(m), source: m.source })),
  };
}

export async function generateAiContent(bundle: PatientBundle, stats: ReportStats): Promise<ReportContent> {
  const stream = await streamChatCompletion({
    model: AI_MODEL,
    messages: [
      { role: "system", content: SYSTEM_PROMPT },
      {
        role: "user",
        content: `Prepare the review summary for the doctor from this data (JSON):\n${JSON.stringify(buildModelInput(bundle, stats))}`,
      },
    ],
    response_format: { type: "json_schema", json_schema: { name: "care_review", strict: true, schema: JSON_SCHEMA } },
  });
  let text = "";
  for await (const event of stream) {
    if ("choices" in event) {
      const delta = event.choices[0]?.delta?.content;
      if (typeof delta === "string") text += delta;
    }
  }
  const cleaned = text.trim().replace(/^```(?:json)?/i, "").replace(/```$/, "").trim();
  return reportContentSchema.parse(JSON.parse(cleaned));
}

/** Never throws: when the model call fails the report falls back to the calculated figures. */
export async function tryGenerateAiContent(
  bundle: PatientBundle,
  stats: ReportStats,
): Promise<{ content: ReportContent | null; notice: string | null }> {
  try {
    return { content: await generateAiContent(bundle, stats), notice: null };
  } catch (err) {
    const base = "The report contains the calculated figures only.";
    if (err instanceof GatewayError) {
      console.error("AI summary failed", err.code, err.httpStatus, err.message);
      if (err.httpStatus === 402) return { content: null, notice: `The AI summary is unavailable because the workspace is out of AI credits. ${base}` };
      if (err.httpStatus === 429) return { content: null, notice: `The AI service is busy. ${base} Try again in a minute.` };
    } else {
      console.error("AI summary failed", err);
    }
    return { content: null, notice: `The AI summary could not be generated. ${base}` };
  }
}

// ---------------------------------------------------------------------------
// Synthetic demonstration data: 13 past days for one invented patient. Today is
// left empty so the patient side can be tried out.
// ---------------------------------------------------------------------------

export const DEMO_PATIENT = {
  full_name: "Asha Verma (demo)",
  date_of_birth: "1968-04-12",
  sex: "female",
  phone: "+91 90000 00000",
  blood_group: "B+",
  allergies: "Penicillin (rash)",
  chronic_conditions: "Type 2 diabetes, hypertension",
  medical_history:
    "Type 2 diabetes diagnosed 2019. Hypertension diagnosed 2021. No hospital admissions. Father had a heart attack at 62. Non-smoker.",
  diagnosis: "Type 2 diabetes mellitus with hypertension",
  emergency_contact: "Rohan Verma (son) +91 90000 00001",
};

export function demoCarePlan(patientId: string, doctorId: string, today: string): TablesInsert<"care_plans"> {
  return {
    patient_id: patientId,
    doctor_id: doctorId,
    title: "Diabetes and blood pressure management",
    diagnosis: DEMO_PATIENT.diagnosis,
    diet_guidance: "About 1800 kcal a day. Low added sugar, low salt (under 5 g/day). Whole grains, vegetables with every meal. Avoid sweetened drinks.",
    activity_guidance: "30 minutes brisk walking at least 5 days a week. Aim for 6000 steps a day. Sleep at least 7 hours.",
    notes: "Check fasting glucose and blood pressure every morning before breakfast.",
    daily_calorie_target: 1800,
    target_systolic_max: 130,
    target_diastolic_max: 80,
    target_glucose_max: 130,
    target_heart_rate_max: 100,
    target_spo2_min: 94,
    target_sleep_hours_min: 7,
    target_steps_min: 6000,
    breakfast_time: "08:00",
    lunch_time: "13:00",
    snack_time: "17:00",
    dinner_time: "20:00",
    start_date: addDays(today, -13),
    follow_up_date: addDays(today, 14),
    status: "active",
  };
}

export function demoPrescriptions(patientId: string, carePlanId: string, today: string): TablesInsert<"prescriptions">[] {
  const start = addDays(today, -13);
  return [
    { patient_id: patientId, care_plan_id: carePlanId, medication_name: "Metformin", dosage: "500 mg", schedule_times: ["08:00", "20:00"], frequency: "Twice a day", food_timing: "with_food", instructions: "", start_date: start },
    { patient_id: patientId, care_plan_id: carePlanId, medication_name: "Amlodipine", dosage: "5 mg", schedule_times: ["09:00"], frequency: "Once a day", food_timing: "any", instructions: "Same time every morning", start_date: start },
    { patient_id: patientId, care_plan_id: carePlanId, medication_name: "Atorvastatin", dosage: "10 mg", schedule_times: ["21:00"], frequency: "Once a day", food_timing: "after_food", instructions: "At bedtime", start_date: start },
  ];
}

export function demoLogs(
  patientId: string,
  rx: { id: string; medication_name: string }[],
  today: string,
): {
  medication: TablesInsert<"medication_logs">[];
  symptoms: TablesInsert<"symptom_logs">[];
  meals: TablesInsert<"meal_logs">[];
  measurements: TablesInsert<"health_measurements">[];
} {
  const id = (name: string) => rx.find((r) => r.medication_name === name)?.id;
  const metformin = id("Metformin");
  const amlodipine = id("Amlodipine");
  const atorvastatin = id("Atorvastatin");
  const medication: TablesInsert<"medication_logs">[] = [];
  const symptoms: TablesInsert<"symptom_logs">[] = [];
  const meals: TablesInsert<"meal_logs">[] = [];
  const measurements: TablesInsert<"health_measurements">[] = [];

  const med = (prescriptionId: string | undefined, date: string, time: string, status: string | null, note = "") => {
    if (!prescriptionId || !status) return;
    medication.push({ patient_id: patientId, prescription_id: prescriptionId, log_date: date, scheduled_time: time, status, note, logged_at: `${date}T${time}:00Z` });
  };
  const reading = (date: string, time: string, metric: string, value: number, unit: string, source: "manual" | "wearable", value2?: number) => {
    measurements.push({ patient_id: patientId, metric, value, unit, source, measured_at: `${date}T${time}:00Z`, ...(value2 != null ? { value2 } : {}) });
  };

  for (let d = 13; d >= 1; d -= 1) {
    const date = addDays(today, -d);
    const recent = d <= 4;

    med(metformin, date, "08:00", d === 3 ? "delayed" : "taken");
    med(metformin, date, "20:00", d > 5 ? "taken" : d === 4 ? "delayed" : d === 1 ? null : "missed", d === 5 ? "Forgot after dinner" : "");
    med(amlodipine, date, "09:00", d === 2 ? "missed" : d === 6 ? "delayed" : "taken");
    med(atorvastatin, date, "21:00", d > 4 || d === 3 ? "taken" : d === 2 ? null : "missed");

    const sys = d > 5 ? 126 + (d % 3) * 2 : 132 + (5 - d) * 4;
    const dia = d > 5 ? 78 + (d % 2) * 2 : 82 + (5 - d) * 2;
    reading(date, "07:30", "blood_pressure", sys, "mmHg", "manual", dia);
    reading(date, "07:35", "glucose", recent ? 148 + ((d * 11) % 25) : 114 + ((d * 13) % 16), "mg/dL", "manual");
    reading(date, "10:00", "heart_rate", 70 + ((d * 7) % 9) + (recent ? 9 : 0), "bpm", "wearable");
    reading(date, "10:00", "spo2", d % 4 === 0 ? 96 : 97, "%", "wearable");
    reading(date, "06:45", "sleep_hours", recent ? 5.5 : 7.5 - (d % 3) * 0.5, "h", "wearable");
    reading(date, "21:30", "steps", recent ? 2600 + d * 150 : 6800 - (d % 4) * 500, "steps", "wearable");
    if (d % 3 === 1) reading(date, "07:20", "weight", Math.round((78.2 + (13 - d) * 0.05) * 10) / 10, "kg", "manual");

    if (d !== 7 && d !== 2) {
      meals.push({ patient_id: patientId, log_date: date, meal_type: "breakfast", description: "Vegetable oats upma, tea without sugar", calories: 380, carbs_g: 55, protein_g: 12, fat_g: 10 });
      meals.push({ patient_id: patientId, log_date: date, meal_type: "lunch", description: "2 rotis, dal, mixed vegetable sabzi, salad", calories: 620, carbs_g: 85, protein_g: 24, fat_g: 16 });
      meals.push(
        recent
          ? { patient_id: patientId, log_date: date, meal_type: "dinner", description: "Biryani with raita, sweet (gulab jamun)", calories: 980, carbs_g: 130, protein_g: 28, fat_g: 34 }
          : { patient_id: patientId, log_date: date, meal_type: "dinner", description: "Brown rice, grilled fish, sautéed greens", calories: 640, carbs_g: 70, protein_g: 38, fat_g: 18 },
      );
      if (recent) meals.push({ patient_id: patientId, log_date: date, meal_type: "snack", description: "Samosa and sweet tea", calories: 320, carbs_g: 40, protein_g: 5, fat_g: 16 });
    }

    if (d === 9) symptoms.push({ patient_id: patientId, log_date: date, symptom: "Mild headache", severity: 3, notes: "Went away after rest" });
    if (d === 4) symptoms.push({ patient_id: patientId, log_date: date, symptom: "Fatigue", severity: 5, notes: "Tired through the afternoon" });
    if (d === 2) symptoms.push({ patient_id: patientId, log_date: date, symptom: "Dizziness on standing", severity: 7, notes: "Happened twice in the morning" });
    if (d === 1) symptoms.push({ patient_id: patientId, log_date: date, symptom: "Headache", severity: 6, notes: "Back of the head, evening" });
  }
  return { medication, symptoms, meals, measurements };
}
