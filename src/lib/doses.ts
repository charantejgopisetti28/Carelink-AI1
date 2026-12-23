import type { MedicationLog, Prescription } from "./patient-data";

export type DoseStatus = "taken" | "delayed" | "missed" | "skipped" | "not_available";
const STATUSES: readonly string[] = ["taken", "delayed", "missed", "skipped", "not_available"];
export function isDoseStatus(v: string | null | undefined): v is DoseStatus {
  return v != null && STATUSES.includes(v);
}
export const FOOD_TIMING_LABEL: Record<string, string> = {
  any: "",
  before_food: "Before food",
  after_food: "After food",
  with_food: "With food",
};

export interface DueDose {
  key: string;
  prescriptionId: string;
  medication: string;
  dosage: string;
  instructions: string;
  foodTiming: string;
  time: string;
  status: DoseStatus | null;
  logId: string | null;
}

/** Doses the patient is expected to take on one date, earliest first, with what they recorded for each. */
export function dosesForDate(prescriptions: Prescription[], logs: MedicationLog[], date: string): DueDose[] {
  const out: DueDose[] = [];
  for (const rx of prescriptions) {
    if (!rx.active) continue;
    if (date < rx.start_date) continue;
    if (rx.end_date && date > rx.end_date) continue;
    for (const time of rx.schedule_times) {
      const log = logs.find((l) => l.prescription_id === rx.id && l.log_date === date && l.scheduled_time === time);
      const status = log && isDoseStatus(log.status) ? log.status : null;
      out.push({
        key: `${rx.id}|${time}`,
        prescriptionId: rx.id,
        medication: rx.medication_name,
        dosage: rx.dosage,
        instructions: rx.instructions,
        foodTiming: rx.food_timing,
        time,
        status,
        logId: log?.id ?? null,
      });
    }
  }
  return out.sort((a, b) => a.time.localeCompare(b.time) || a.medication.localeCompare(b.medication));
}
