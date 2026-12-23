import { describe, expect, it } from "vitest";
import { dosesForDate } from "./doses";
import type { MedicationLog, Prescription } from "./patient-data";

function rx(over: Partial<Prescription>): Prescription {
  return {
    id: "rx", care_plan_id: "plan", patient_id: "p", medication_name: "Metformin", dosage: "500 mg",
    schedule_times: ["20:00", "08:00"], instructions: "", start_date: "2026-01-05", end_date: null, active: true,
    created_at: "2026-01-01T00:00:00Z", frequency: "", food_timing: "any", ...over,
  };
}

function log(date: string, time: string, status: string): MedicationLog {
  return { id: `${date}${time}`, patient_id: "p", prescription_id: "rx", log_date: date, scheduled_time: time, status, note: "", logged_at: `${date}T00:00:00Z` };
}

describe("dosesForDate", () => {
  it("lists every scheduled time of an active prescription, earliest first, with the recorded status", () => {
    const doses = dosesForDate([rx({})], [log("2026-01-10", "08:00", "taken"), log("2026-01-09", "20:00", "missed")], "2026-01-10");
    expect(doses.map((d) => [d.time, d.status])).toEqual([["08:00", "taken"], ["20:00", null]]);
  });

  it("shows nothing for stopped prescriptions or dates outside the prescription", () => {
    expect(dosesForDate([rx({ active: false })], [], "2026-01-10")).toEqual([]);
    expect(dosesForDate([rx({})], [], "2026-01-04")).toEqual([]);
    expect(dosesForDate([rx({ end_date: "2026-01-08" })], [], "2026-01-10")).toEqual([]);
  });
});
