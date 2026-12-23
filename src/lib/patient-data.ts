import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database, Tables } from "@/integrations/supabase/types";

export type Patient = Tables<"patients">;
export type CarePlan = Tables<"care_plans">;
export type Prescription = Tables<"prescriptions">;
export type MedicationLog = Tables<"medication_logs">;
export type SymptomLog = Tables<"symptom_logs">;
export type MealLog = Tables<"meal_logs">;
export type Measurement = Tables<"health_measurements">;
export type AiReport = Tables<"ai_reports">;

export interface PatientBundle {
  patient: Patient;
  carePlans: CarePlan[];
  prescriptions: Prescription[];
  medicationLogs: MedicationLog[];
  symptomLogs: SymptomLog[];
  mealLogs: MealLog[];
  measurements: Measurement[];
}

export function activePlan(bundle: Pick<PatientBundle, "carePlans">): CarePlan | null {
  return bundle.carePlans.find((p) => p.status === "active") ?? null;
}

/** Everything known about one patient between two dates (inclusive). Runs as the signed-in user. */
export async function fetchPatientBundle(
  sb: SupabaseClient<Database>,
  patientId: string,
  startDate: string,
  endDate: string,
): Promise<PatientBundle | null> {
  const { data: patient, error: pErr } = await sb
    .from("patients")
    .select("*")
    .eq("id", patientId)
    .maybeSingle();
  if (pErr) throw new Error(pErr.message);
  if (!patient) return null;

  const [plans, rx, meds, symptoms, meals, measurements] = await Promise.all([
    sb.from("care_plans").select("*").eq("patient_id", patientId).order("created_at", { ascending: false }),
    sb.from("prescriptions").select("*").eq("patient_id", patientId).order("created_at", { ascending: true }),
    sb
      .from("medication_logs")
      .select("*")
      .eq("patient_id", patientId)
      .gte("log_date", startDate)
      .lte("log_date", endDate)
      .order("log_date", { ascending: false })
      .order("id")
      .limit(1000),
    sb
      .from("symptom_logs")
      .select("*")
      .eq("patient_id", patientId)
      .gte("log_date", startDate)
      .lte("log_date", endDate)
      .order("log_date", { ascending: false })
      .order("id")
      .limit(1000),
    sb
      .from("meal_logs")
      .select("*")
      .eq("patient_id", patientId)
      .gte("log_date", startDate)
      .lte("log_date", endDate)
      .order("log_date", { ascending: false })
      .order("id")
      .limit(1000),
    sb
      .from("health_measurements")
      .select("*")
      .eq("patient_id", patientId)
      .gte("measured_at", `${startDate}T00:00:00Z`)
      .lte("measured_at", `${endDate}T23:59:59.999Z`)
      .order("measured_at", { ascending: false })
      .order("id")
      .limit(1000),
  ]);
  for (const r of [plans, rx, meds, symptoms, meals, measurements]) {
    if (r.error) throw new Error(r.error.message);
  }
  return {
    patient,
    carePlans: plans.data ?? [],
    prescriptions: rx.data ?? [],
    medicationLogs: meds.data ?? [],
    symptomLogs: symptoms.data ?? [],
    mealLogs: meals.data ?? [],
    measurements: measurements.data ?? [],
  };
}

export const METRICS = {
  blood_pressure: { label: "Blood pressure", unit: "mmHg" },
  heart_rate: { label: "Heart rate", unit: "bpm" },
  spo2: { label: "Oxygen saturation", unit: "%" },
  glucose: { label: "Blood glucose", unit: "mg/dL" },
  weight: { label: "Weight", unit: "kg" },
  temperature: { label: "Temperature", unit: "°C" },
  sleep_hours: { label: "Sleep", unit: "h" },
  steps: { label: "Steps", unit: "steps" },
} as const;

export type MetricKey = keyof typeof METRICS;
export const METRIC_KEYS = Object.keys(METRICS) as MetricKey[];

export function isMetricKey(v: string): v is MetricKey {
  return v in METRICS;
}

export function metricLabel(metric: string): string {
  return isMetricKey(metric) ? METRICS[metric].label : metric;
}

export function formatReading(m: Pick<Measurement, "metric" | "value" | "value2" | "unit">): string {
  if (m.metric === "blood_pressure" && m.value2 != null) return `${m.value}/${m.value2} ${m.unit}`;
  return `${m.value} ${m.unit}`;
}
