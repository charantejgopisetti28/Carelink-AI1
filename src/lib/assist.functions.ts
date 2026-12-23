import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { Json } from "@/integrations/supabase/types";
import { aiFailure } from "./ai.server";
import { computeStats } from "./analysis";
import {
  doctorAssistantReply,
  draftAppointmentFromText,
  generateSummary,
  generateWeekly,
  patientAssistantReply,
  scanMealPhoto,
  type AppointmentDraft,
} from "./assist.server";
import { AI_MODEL, buildModelInput } from "./care.server";
import { addDays, lastCompletedWeek } from "./dates";
import { fetchPatientBundle } from "./patient-data";
import type { FoodItem } from "./summary-types";
import { computeWeekExtras, fallbackWeekly, hasAnyEntry, type WeekStats } from "./weekly";

type Result<T> = ({ ok: true } & T) | { ok: false; error: string };
const dateStr = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const asJson = (v: unknown) => v as NonNullable<Json>;

/** Doctor-triggered: an AI overview of one patient's last 30 days, kept on the patient record. */
export const generatePatientSummary = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ patientId: z.string().uuid(), today: dateStr }).parse(d))
  .handler(async ({ data, context }): Promise<Result<object>> => {
    const start = addDays(data.today, -29);
    // Runs as the caller: row-level rules return nothing for someone else's patient.
    const bundle = await fetchPatientBundle(context.supabase, data.patientId, start, data.today);
    if (!bundle || bundle.patient.doctor_id !== context.userId) return { ok: false, error: "Patient not found." };
    const stats = computeStats(bundle, start, data.today);
    const extras = computeWeekExtras(bundle, addDays(data.today, -6), data.today);
    let content;
    try {
      content = await generateSummary(bundle, stats, extras);
    } catch (err) {
      return { ok: false, error: aiFailure("Patient summary", err) };
    }
    const { error } = await context.supabase.from("patient_summaries").upsert(
      {
        patient_id: bundle.patient.id,
        doctor_id: context.userId,
        content: asJson(content),
        ai_generated: true,
        model: AI_MODEL,
        created_at: new Date().toISOString(),
      },
      { onConflict: "patient_id" },
    );
    if (error) {
      console.error("generatePatientSummary save failed", error.message);
      return { ok: false, error: "The summary could not be saved." };
    }
    return { ok: true };
  });

/** The patient or their doctor asks for the report of the last full Monday-to-Sunday week. */
export const generateWeeklyReport = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ patientId: z.string().uuid(), today: dateStr }).parse(d))
  .handler(async ({ data, context }): Promise<Result<{ aiGenerated: boolean; notice: string | null }>> => {
    const week = lastCompletedWeek(data.today);
    // Runs as the caller: only the patient's doctor and the patient can read this record.
    const bundle = await fetchPatientBundle(context.supabase, data.patientId, week.start, week.end);
    if (!bundle || (bundle.patient.doctor_id !== context.userId && bundle.patient.user_id !== context.userId))
      return { ok: false, error: "Patient not found." };
    if (!hasAnyEntry(bundle)) return { ok: false, error: "Nothing was recorded last week, so there is no report to write yet." };

    const cur: WeekStats = { core: computeStats(bundle, week.start, week.end), extras: computeWeekExtras(bundle, week.start, week.end) };
    const prevStart = addDays(week.start, -7);
    const prevEnd = addDays(week.start, -1);
    const prevBundle = await fetchPatientBundle(context.supabase, data.patientId, prevStart, prevEnd);
    const prev: WeekStats | null =
      prevBundle && hasAnyEntry(prevBundle)
        ? { core: computeStats(prevBundle, prevStart, prevEnd), extras: computeWeekExtras(prevBundle, prevStart, prevEnd) }
        : null;

    let content = fallbackWeekly(cur, prev);
    let aiGenerated = false;
    let notice: string | null = null;
    try {
      content = await generateWeekly(bundle, cur, prev);
      aiGenerated = true;
    } catch (err) {
      notice = `${aiFailure("Weekly report", err)} The report lists the counted figures only.`;
    }

    // Weekly reports are written by the server only, after the access check above.
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.from("weekly_reports").upsert(
      {
        patient_id: bundle.patient.id,
        doctor_id: bundle.patient.doctor_id,
        week_start: week.start,
        week_end: week.end,
        stats: asJson(cur),
        prev_stats: prev ? asJson(prev) : null,
        content: asJson(content),
        ai_generated: aiGenerated,
        model: aiGenerated ? AI_MODEL : "",
        created_at: new Date().toISOString(),
      },
      { onConflict: "patient_id,week_start" },
    );
    if (error) {
      console.error("generateWeeklyReport save failed", error.message);
      return { ok: false, error: "The weekly report could not be saved." };
    }
    return { ok: true, aiGenerated, notice };
  });

/** Turns a doctor's sentence into appointment fields for the doctor to check and save. Saves nothing. */
export const draftAppointment = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z
      .object({
        text: z.string().trim().min(3).max(600),
        nowLocal: z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/),
        weekday: z.string().max(20),
      })
      .parse(d),
  )
  .handler(async ({ data, context }): Promise<Result<{ draft: AppointmentDraft }>> => {
    const { data: isDoctor } = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "doctor" });
    if (!isDoctor) return { ok: false, error: "Only doctors can book appointments." };
    try {
      return { ok: true, draft: await draftAppointmentFromText(data.text, data.nowLocal, data.weekday) };
    } catch (err) {
      return { ok: false, error: aiFailure("Appointment draft", err) };
    }
  });

/** Reads a meal photograph for the signed-in patient. Saves nothing: the patient checks the list first. */
export const scanMeal = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ imageBase64: z.string().min(100).max(2_000_000).regex(/^[A-Za-z0-9+/=]+$/) }).parse(d))
  .handler(async ({ data, context }): Promise<Result<{ items: FoodItem[] }>> => {
    const { data: isPatient } = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "patient" });
    if (!isPatient) return { ok: false, error: "Only patients can scan meals." };
    try {
      const items = await scanMealPhoto(data.imageBase64);
      if (items.length === 0) return { ok: false, error: "No food was recognised in this photo. Try a clearer photo, or log the meal by hand." };
      return { ok: true, items };
    } catch (err) {
      return { ok: false, error: aiFailure("Meal scan", err) };
    }
  });

/** One turn of the assistant chat. The question and the answer are saved to the caller's own chat. */
export const askAssistant = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z.object({ text: z.string().trim().min(1).max(4000), patientId: z.string().uuid().nullable(), today: dateStr }).parse(d),
  )
  .handler(async ({ data, context }): Promise<Result<{ reply: string }>> => {
    const { data: roles } = await context.supabase.from("user_roles").select("role").eq("user_id", context.userId);
    const isDoctor = roles?.some((r) => r.role === "doctor") ?? false;
    const isPatient = roles?.some((r) => r.role === "patient") ?? false;
    if (!isDoctor && !isPatient) return { ok: false, error: "The assistant is not available for this account." };

    let patientId = isDoctor ? data.patientId : null;
    if (!isDoctor) {
      const { data: me } = await context.supabase.from("patients").select("id").eq("user_id", context.userId).maybeSingle();
      if (!me) return { ok: false, error: "Your patient record was not found." };
      patientId = me.id;
    }

    let record: unknown = null;
    if (patientId) {
      const start = addDays(data.today, -13);
      const bundle = await fetchPatientBundle(context.supabase, patientId, start, data.today);
      if (!bundle) return { ok: false, error: "Patient not found." };
      record = buildModelInput(bundle, computeStats(bundle, start, data.today));
    }

    // The saved chat is the history: a doctor has one chat per patient plus a general one, a patient has one.
    const scope = isDoctor ? patientId : null;
    let history = context.supabase.from("assistant_messages").select("role, content").eq("user_id", context.userId);
    history = scope ? history.eq("scope_patient_id", scope) : history.is("scope_patient_id", null);
    const { data: past, error: pastErr } = await history.order("created_at", { ascending: false }).limit(20);
    if (pastErr) {
      console.error("askAssistant history failed", pastErr.message);
      return { ok: false, error: "The chat could not be loaded." };
    }
    const turns = [
      ...(past ?? []).reverse().map((m) => ({ role: m.role === "assistant" ? ("assistant" as const) : ("user" as const), content: m.content })),
      { role: "user" as const, content: data.text },
    ];

    let reply: string;
    try {
      reply = isDoctor ? await doctorAssistantReply(record, turns) : await patientAssistantReply(record, turns);
    } catch (err) {
      return { ok: false, error: aiFailure("Assistant", err) };
    }
    if (!reply) return { ok: false, error: "The assistant gave no answer. Please try again." };

    const now = Date.now();
    const { error } = await context.supabase.from("assistant_messages").insert([
      { user_id: context.userId, scope_patient_id: scope, role: "user", content: data.text, created_at: new Date(now).toISOString() },
      { user_id: context.userId, scope_patient_id: scope, role: "assistant", content: reply, created_at: new Date(now + 1).toISOString() },
    ]);
    if (error) console.error("askAssistant save failed", error.message);
    return { ok: true, reply };
  });
