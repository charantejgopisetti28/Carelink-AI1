import { z } from "zod";
import type { ReportStats } from "./analysis";
import { aiChat, aiJson, type ChatTurn } from "./ai.server";
import { buildModelInput } from "./care.server";
import type { PatientBundle } from "./patient-data";
import { foodItemSchema, summaryContentSchema, type FoodItem, type SummaryContent } from "./summary-types";
import { weeklyContentSchema, type WeekExtras, type WeekStats, type WeeklyContent } from "./weekly";

const NO_TREATMENT = `Hard rules:
- Never diagnose, never name a likely disease or cause, never prescribe, and never recommend starting, stopping or changing any medication, dose, diet or treatment. Those decisions belong to the doctor.
- Every statement about the patient must come from the supplied data. Quote the values, units and dates you rely on. Do not invent data.
- Wearable readings and meal estimates (including those from photographs) may be inaccurate; say so where relevant.
- If data is insufficient, say "insufficient data".`;

const str = { type: "string" };
const strList = { type: "array", items: str };
const flagList = {
  type: "array",
  items: {
    type: "object",
    additionalProperties: false,
    required: ["severity", "title", "evidence"],
    properties: { severity: { type: "string", enum: ["high", "medium", "low"] }, title: str, evidence: str },
  },
};
const object = (properties: Record<string, unknown>) => ({
  type: "object",
  additionalProperties: false,
  required: Object.keys(properties),
  properties,
});

// --- Patient health summary (doctor) ---------------------------------------

const SUMMARY_SCHEMA = object({
  overview: str,
  medical_history: str,
  medication_status: str,
  adherence: str,
  nutrition: str,
  sleep: str,
  wearables: str,
  weekly_progress: str,
  changes: strList,
  concerns: flagList,
});

export function generateSummary(bundle: PatientBundle, stats: ReportStats, extras: WeekExtras): Promise<SummaryContent> {
  return aiJson({
    system: `You prepare a patient health summary for a licensed doctor who will review it. You are not the clinician.

${NO_TREATMENT}
- Each section is 1-3 short sentences. "changes" lists what changed during the period (new patterns, rises, falls). "concerns" lists entries that may deserve the doctor's attention, with the evidence. Use neutral wording such as "may warrant review".
- Return JSON only, matching the schema.`,
    user: `Summarise this patient's record for the doctor (JSON):\n${JSON.stringify({ ...buildModelInput(bundle, stats), nutrition_and_sleep: extras })}`,
    name: "patient_summary",
    jsonSchema: SUMMARY_SCHEMA,
    schema: summaryContentSchema,
  });
}

// --- Weekly report ---------------------------------------------------------

const WEEKLY_SCHEMA = object({
  overall: str,
  improving: strList,
  declining: strList,
  medication: str,
  nutrition: str,
  sleep: str,
  wearables: str,
  needs_attention: flagList,
  patient: object({ progress: str, concerns: str, medication: str, diet: str, contact_doctor: str }),
  clinical_summary: str,
});

export function generateWeekly(bundle: PatientBundle, cur: WeekStats, prev: WeekStats | null): Promise<WeeklyContent> {
  return aiJson({
    system: `You write a weekly report from one patient's recorded week. The report has two readers: the doctor (all fields except "patient") and the patient (the "patient" object).

${NO_TREATMENT}
- "improving" and "declining" compare this week with the previous week's figures when they are supplied; leave them empty when there is nothing to compare.
- The "patient" object is written to the patient in plain, kind, simple words, 1-2 sentences each. It describes what was recorded; it never says whether the patient is medically well, and never tells them to change medicine or diet. "contact_doctor" says when to contact the doctor, and to use emergency services for an emergency.
- "clinical_summary" is 3-5 sentences for the doctor.
- Return JSON only, matching the schema.`,
    user: `Write the weekly report from this data (JSON):\n${JSON.stringify({
      ...buildModelInput(bundle, cur.core),
      this_week_nutrition_sleep: cur.extras,
      previous_week: prev ? { statistics: prev.core, nutrition_sleep: prev.extras } : null,
    })}`,
    name: "weekly_report",
    jsonSchema: WEEKLY_SCHEMA,
    schema: weeklyContentSchema,
  });
}

// --- Appointment assistant (doctor) ----------------------------------------

export const appointmentDraftSchema = z.object({
  patient_name: z.string(),
  date: z.string(),
  time: z.string(),
  duration_minutes: z.number(),
  reason: z.string(),
  notes: z.string(),
  unclear: z.array(z.string()),
});
export type AppointmentDraft = z.infer<typeof appointmentDraftSchema>;

const DRAFT_SCHEMA = object({
  patient_name: str,
  date: str,
  time: str,
  duration_minutes: { type: "number" },
  reason: str,
  notes: str,
  unclear: strList,
});

export function draftAppointmentFromText(text: string, nowLocal: string, weekday: string): Promise<AppointmentDraft> {
  return aiJson({
    system: `You turn a doctor's short request into the fields of one appointment. You only fill in a form; the doctor checks and saves it.
- "patient_name": the patient's name as written, or "" when none is given.
- "date": YYYY-MM-DD, worked out from the current local date and weekday you are given. "" when no day is given.
- "time": 24-hour HH:MM. "" when no time is given.
- "duration_minutes": the length asked for, otherwise 30.
- "reason": a short reason for the visit taken from the request, "" when none. Do not add medical advice.
- "notes": anything else the doctor asked to note, otherwise "".
- "unclear": a short list of what is missing or ambiguous (for example "No time was given"). Empty when everything is clear.
Return JSON only, matching the schema.`,
    user: `Current local date and time: ${nowLocal} (${weekday}).\nRequest: ${text}`,
    name: "appointment_draft",
    jsonSchema: DRAFT_SCHEMA,
    schema: appointmentDraftSchema,
  });
}

// --- Food photo ------------------------------------------------------------

const scanSchema = z.object({ is_food: z.boolean(), items: z.array(foodItemSchema) });
const num = { type: ["number", "null"] };
const SCAN_SCHEMA = object({
  is_food: { type: "boolean" },
  items: {
    type: "array",
    items: object({ name: str, grams: num, calories: num, protein_g: num, carbs_g: num, fat_g: num, fiber_g: num, sugar_g: num }),
  },
});

/** Foods seen in a meal photograph with estimated portions and nutrients. Empty when the photo shows no food. */
export async function scanMealPhoto(imageBase64: string): Promise<FoodItem[]> {
  const r = await aiJson({
    system: `You look at one photograph of a meal and list each separate food or drink you can see.
- For each item give a short name, an estimated portion in grams, and estimated calories (kcal), protein, carbohydrate, fat, fibre and sugar in grams for that portion.
- These are rough estimates from a photograph. Use null for a figure you cannot estimate.
- Set "is_food" to false and return no items when the photograph does not show food or drink.
- Do not comment on whether the meal is healthy. Return JSON only, matching the schema.`,
    user: "List the foods in this photograph.",
    name: "meal_photo",
    jsonSchema: SCAN_SCHEMA,
    schema: scanSchema,
    imageBase64,
  });
  return r.is_food ? r.items.filter((i) => i.name.trim() !== "") : [];
}

// --- Assistants ------------------------------------------------------------

export function patientAssistantReply(record: unknown, turns: ChatTurn[]): Promise<string> {
  return aiChat(
    `You are the assistant inside a care platform, talking with a patient. Their own record is below.
- Help them understand their care plan, medicine times, what they recorded and general health information, in plain, kind and short answers.
- Never diagnose and never say what a symptom or reading means for their health. Never suggest starting, stopping or changing a medicine, dose or diet: the doctor's plan stands, and questions about changing it go to their doctor.
- If they describe something that may be an emergency (such as chest pain, trouble breathing, fainting, signs of a stroke, severe bleeding), tell them to contact local emergency services now.
- Facts about the patient come only from the record. If the record does not say, say so.
- Answer in the language the patient writes in.

Patient record (JSON):
${JSON.stringify(record)}`,
    turns,
  );
}

export function doctorAssistantReply(record: unknown | null, turns: ChatTurn[]): Promise<string> {
  return aiChat(
    `You are a decision-support assistant for a licensed doctor inside a care platform. The doctor makes every clinical decision.
- Answer questions about the supplied patient record: find entries, compare them with the doctor's care plan, summarise patterns and point out missing information. Quote values, units and dates.
- Do not diagnose, do not prescribe and do not recommend starting, stopping or changing treatment. You may list neutral points the doctor may wish to consider.
- Patient entries, meal estimates and wearable readings may be inaccurate; say so where it matters.
- Facts about the patient come only from the record. If it does not say, say so.
${
  record
    ? `\nPatient record (JSON, no name):\n${JSON.stringify(record)}`
    : "\nNo patient is selected. For questions about a particular patient, ask the doctor to choose the patient above the chat."
}`,
    turns,
  );
}
