import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { Json } from "@/integrations/supabase/types";
import { computeStats } from "./analysis";
import { AI_MODEL, DEMO_PATIENT, demoCarePlan, demoLogs, demoPrescriptions, tryGenerateAiContent } from "./care.server";
import { registerPatientSchema } from "./care-schemas";
import { addDays, toDateStr } from "./dates";
import { activePlan, fetchPatientBundle } from "./patient-data";
import { fallbackContent } from "./report-types";

type Result<T> = ({ ok: true } & T) | { ok: false; error: string };

export const registerPatient = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => registerPatientSchema.parse(d))
  .handler(async ({ data, context }): Promise<Result<{ patientId: string }>> => {
    const { data: isDoctor } = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "doctor" });
    if (!isDoctor) return { ok: false, error: "Only doctors can register patients." };

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const created = await supabaseAdmin.auth.admin.createUser({
      email: data.email,
      password: data.password,
      email_confirm: true,
      app_metadata: { role: "patient" },
      user_metadata: { full_name: data.fullName },
    });
    if (created.error || !created.data.user) {
      const msg = created.error?.message ?? "";
      console.error("registerPatient createUser failed", msg);
      return {
        ok: false,
        error: /already|registered|exists/i.test(msg)
          ? "An account with this email already exists."
          : /password/i.test(msg)
            ? "That password was rejected. Choose a longer, less common password."
            : "The patient account could not be created.",
      };
    }
    const userId = created.data.user.id;
    await supabaseAdmin.from("user_roles").delete().eq("user_id", userId).neq("role", "patient");
    await supabaseAdmin.from("user_roles").upsert({ user_id: userId, role: "patient" }, { onConflict: "user_id,role" });

    const { data: patient, error } = await context.supabase
      .from("patients")
      .insert({
        user_id: userId,
        doctor_id: context.userId,
        full_name: data.fullName,
        email: data.email,
        date_of_birth: data.dateOfBirth,
        sex: data.sex || null,
        phone: data.phone || null,
        blood_group: data.bloodGroup || null,
        allergies: data.allergies,
        chronic_conditions: data.chronicConditions,
        medical_history: data.medicalHistory,
        diagnosis: data.diagnosis,
        emergency_contact: data.emergencyContact,
      })
      .select("id")
      .single();
    if (error || !patient) {
      console.error("registerPatient insert failed", error?.message);
      await supabaseAdmin.auth.admin.deleteUser(userId);
      return { ok: false, error: "The patient record could not be saved." };
    }
    return { ok: true, patientId: patient.id };
  });

/** Removes a patient's record, every entry and report tied to it, and the patient's sign-in. */
export const deletePatient = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ patientId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }): Promise<Result<object>> => {
    const { data: isDoctor } = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "doctor" });
    if (!isDoctor) return { ok: false, error: "Only doctors can delete patients." };
    // Runs as the doctor: row-level rules only let a doctor see and delete their own patients.
    const { data: patient } = await context.supabase.from("patients").select("id, user_id, doctor_id").eq("id", data.patientId).maybeSingle();
    if (!patient || patient.doctor_id !== context.userId) return { ok: false, error: "Patient not found." };

    const { data: removed, error } = await context.supabase.from("patients").delete().eq("id", patient.id).select("id");
    if (error || !removed || removed.length === 0) {
      console.error("deletePatient failed", error?.message);
      return { ok: false, error: "The patient could not be deleted." };
    }
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const gone = await supabaseAdmin.auth.admin.deleteUser(patient.user_id);
    if (gone.error) console.error("deletePatient: sign-in removal failed", gone.error.message);
    return { ok: true };
  });

/** Lets an existing doctor allow one more email address to become a doctor account. */
export const inviteDoctor = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ email: z.string().trim().toLowerCase().email().max(255) }).parse(d))
  .handler(async ({ data, context }): Promise<Result<{ activated: boolean }>> => {
    const { data: isDoctor } = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "doctor" });
    if (!isDoctor) return { ok: false, error: "Only doctors can invite another doctor." };

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    // Someone who already signed up and is still waiting gets access straight away.
    const { data: profile } = await supabaseAdmin.from("profiles").select("id").eq("email", data.email).maybeSingle();
    if (profile) {
      const { data: roles } = await supabaseAdmin.from("user_roles").select("role").eq("user_id", profile.id);
      if (roles && roles.length > 0) return { ok: false, error: "This email already has an account on the platform." };
      const { error } = await supabaseAdmin.from("user_roles").insert({ user_id: profile.id, role: "doctor" });
      if (error) {
        console.error("inviteDoctor role grant failed", error.message);
        return { ok: false, error: "The invitation could not be saved." };
      }
      return { ok: true, activated: true };
    }
    const { error } = await context.supabase.from("doctor_invites").insert({ email: data.email, invited_by: context.userId });
    if (error) {
      if (error.code === "23505") return { ok: false, error: "This email has already been invited." };
      console.error("inviteDoctor insert failed", error.message);
      return { ok: false, error: "The invitation could not be saved." };
    }
    return { ok: true, activated: false };
  });

function randomToken(length: number): string {
  const alphabet = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const bytes = new Uint8Array(length);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => alphabet[b % alphabet.length]).join("");
}

/** Doctor-triggered: adds one invented patient with 13 days of synthetic entries for demonstration. */
export const createDemoPatient = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<Result<{ patientId: string; email: string; password: string }>> => {
    const { data: isDoctor } = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "doctor" });
    if (!isDoctor) return { ok: false, error: "Only doctors can add a demo patient." };

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const email = `demo.patient.${randomToken(8).toLowerCase()}@example.com`;
    const password = `Demo-${randomToken(12)}`;
    const created = await supabaseAdmin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      app_metadata: { role: "patient" },
      user_metadata: { full_name: DEMO_PATIENT.full_name },
    });
    if (created.error || !created.data.user) {
      console.error("createDemoPatient createUser failed", created.error?.message);
      return { ok: false, error: "The demo patient account could not be created." };
    }
    const userId = created.data.user.id;
    const fail = async (what: string, message: string | undefined): Promise<Result<never>> => {
      console.error(`createDemoPatient ${what} failed`, message);
      await supabaseAdmin.auth.admin.deleteUser(userId);
      await supabaseAdmin.from("patients").delete().eq("user_id", userId);
      return { ok: false, error: "The demo data could not be saved." };
    };
    await supabaseAdmin.from("user_roles").delete().eq("user_id", userId).neq("role", "patient");
    await supabaseAdmin.from("user_roles").upsert({ user_id: userId, role: "patient" }, { onConflict: "user_id,role" });

    const today = toDateStr(new Date());
    const { data: patient, error: pErr } = await context.supabase
      .from("patients")
      .insert({ ...DEMO_PATIENT, user_id: userId, doctor_id: context.userId, email, is_demo: true })
      .select("id")
      .single();
    if (pErr || !patient) return fail("patient", pErr?.message);

    const { data: plan, error: planErr } = await context.supabase
      .from("care_plans")
      .insert(demoCarePlan(patient.id, context.userId, today))
      .select("id")
      .single();
    if (planErr || !plan) return fail("care plan", planErr?.message);

    const { data: rx, error: rxErr } = await context.supabase
      .from("prescriptions")
      .insert(demoPrescriptions(patient.id, plan.id, today))
      .select("id, medication_name");
    if (rxErr || !rx) return fail("prescriptions", rxErr?.message);

    // Daily entries belong to the patient, so they are written with the service client.
    const logs = demoLogs(patient.id, rx, today);
    const results = await Promise.all([
      supabaseAdmin.from("medication_logs").insert(logs.medication),
      supabaseAdmin.from("symptom_logs").insert(logs.symptoms),
      supabaseAdmin.from("meal_logs").insert(logs.meals),
      supabaseAdmin.from("health_measurements").insert(logs.measurements),
    ]);
    const failed = results.find((r) => r.error);
    if (failed?.error) return fail("logs", failed.error.message);

    return { ok: true, patientId: patient.id, email, password };
  });

export const generateReport = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z.object({ patientId: z.string().uuid(), days: z.number().int().min(3).max(30), today: z.string().regex(/^\d{4}-\d{2}-\d{2}$/) }).parse(d),
  )
  .handler(async ({ data, context }): Promise<Result<{ reportId: string; aiGenerated: boolean; notice: string | null }>> => {
    const { data: isDoctor } = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "doctor" });
    if (!isDoctor) return { ok: false, error: "Only doctors can generate reports." };

    const periodEnd = data.today;
    const periodStart = addDays(periodEnd, -(data.days - 1));
    // Runs as the doctor: row-level rules return nothing for someone else's patient.
    const bundle = await fetchPatientBundle(context.supabase, data.patientId, periodStart, periodEnd);
    if (!bundle || bundle.patient.doctor_id !== context.userId) return { ok: false, error: "Patient not found." };

    const stats = computeStats(bundle, periodStart, periodEnd);
    const ai = await tryGenerateAiContent(bundle, stats);
    const content = ai.content ?? fallbackContent(stats);
    const aiGenerated = ai.content != null;
    const notice = ai.notice;

    const { data: report, error } = await context.supabase
      .from("ai_reports")
      .insert({
        patient_id: bundle.patient.id,
        doctor_id: context.userId,
        care_plan_id: activePlan(bundle)?.id ?? null,
        period_start: periodStart,
        period_end: periodEnd,
        stats: stats as unknown as NonNullable<Json>,
        content: content as unknown as NonNullable<Json>,
        ai_generated: aiGenerated,
        model: aiGenerated ? AI_MODEL : "",
      })
      .select("id")
      .single();
    if (error || !report) {
      console.error("generateReport insert failed", error?.message);
      return { ok: false, error: "The report could not be saved." };
    }
    return { ok: true, reportId: report.id, aiGenerated, notice };
  });
