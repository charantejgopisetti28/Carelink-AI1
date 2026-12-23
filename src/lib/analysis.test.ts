import { describe, expect, it } from "vitest";
import { computeStats } from "./analysis";
import type { CarePlan, MedicationLog, Measurement, Prescription, SymptomLog } from "./patient-data";

const plan = {
  id: "plan", patient_id: "p", doctor_id: "d", title: "Plan", diagnosis: "", diet_guidance: "", activity_guidance: "",
  notes: "", daily_calorie_target: null, target_systolic_max: 130, target_diastolic_max: 80, target_glucose_max: null,
  target_heart_rate_max: null, target_spo2_min: null, target_sleep_hours_min: null, target_steps_min: null,
  start_date: "2026-01-01", follow_up_date: null, status: "active", created_at: "2026-01-01T00:00:00Z",
  breakfast_time: null, lunch_time: null, snack_time: null, dinner_time: null,
} satisfies CarePlan;

const rx = {
  id: "rx", care_plan_id: "plan", patient_id: "p", medication_name: "Metformin", dosage: "500 mg",
  schedule_times: ["08:00", "20:00"], instructions: "", start_date: "2026-01-01", end_date: null, active: true,
  created_at: "2026-01-01T00:00:00Z", frequency: "", food_timing: "any",
} satisfies Prescription;

function log(date: string, time: string, status: string): MedicationLog {
  return { id: `${date}${time}`, patient_id: "p", prescription_id: "rx", log_date: date, scheduled_time: time, status, note: "", logged_at: `${date}T00:00:00Z` };
}

function bp(day: string, sys: number, dia: number): Measurement {
  return { id: day, patient_id: "p", metric: "blood_pressure", value: sys, value2: dia, unit: "mmHg", source: "manual", note: "", measured_at: `${day}T08:00:00Z`, created_at: `${day}T08:00:00Z` };
}

const empty = { carePlans: [plan], prescriptions: [rx], medicationLogs: [], symptomLogs: [], mealLogs: [], measurements: [] };

describe("computeStats", () => {
  it("counts taken and delayed doses as adherent, missed and unlogged as not", () => {
    // 2 days x 2 doses = 4 expected: 1 taken, 1 delayed, 1 missed, 1 with no entry.
    const stats = computeStats(
      { ...empty, medicationLogs: [log("2026-01-10", "08:00", "taken"), log("2026-01-10", "20:00", "delayed"), log("2026-01-11", "08:00", "missed")] },
      "2026-01-10",
      "2026-01-11",
    );
    expect(stats.adherence).toMatchObject({ expected: 4, taken: 1, delayed: 1, missed: 1, unlogged: 1, adherencePct: 50 });
    expect(stats.flags.some((f) => f.title === "Medication adherence below 80%")).toBe(true);
  });

  it("does not expect doses before a prescription starts", () => {
    const stats = computeStats({ ...empty, prescriptions: [{ ...rx, start_date: "2026-01-11" }] }, "2026-01-10", "2026-01-11");
    expect(stats.adherence.expected).toBe(2);
  });

  it("flags readings above the doctor's blood pressure target and reports missing data", () => {
    const stats = computeStats(
      { ...empty, measurements: [bp("2026-01-10", 128, 78), bp("2026-01-11", 142, 88), bp("2026-01-12", 150, 92)] },
      "2026-01-10",
      "2026-01-12",
    );
    const m = stats.measurements.find((x) => x.metric === "blood_pressure");
    expect(m?.outOfTarget).toBe(2);
    expect(stats.flags.some((f) => f.title.startsWith("Blood pressure"))).toBe(true);
    expect(stats.missing).toContain("No symptom entries in this period.");
  });

  it("flags a symptom rated 7 or higher as high severity", () => {
    const s: SymptomLog = { id: "s", patient_id: "p", log_date: "2026-01-10", symptom: "Dizziness", severity: 7, notes: "", created_at: "2026-01-10T00:00:00Z" };
    const stats = computeStats({ ...empty, symptomLogs: [s] }, "2026-01-10", "2026-01-10");
    expect(stats.flags.find((f) => f.title === "Patient reported a severe symptom")).toMatchObject({ severity: "high" });
  });
});
