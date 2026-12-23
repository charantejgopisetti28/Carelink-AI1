import type { Tables } from "@/integrations/supabase/types";

export type Appointment = Tables<"appointments">;

const end = (a: Pick<Appointment, "scheduled_at" | "duration_minutes">) =>
  new Date(a.scheduled_at).getTime() + a.duration_minutes * 60_000;

/** Scheduled appointments of the same doctor that overlap the proposed slot. */
export function findConflicts<T extends Pick<Appointment, "id" | "scheduled_at" | "duration_minutes" | "status">>(
  appointments: T[],
  startIso: string,
  durationMinutes: number,
  excludeId?: string | null,
): T[] {
  const start = new Date(startIso).getTime();
  if (!Number.isFinite(start)) return [];
  const stop = start + durationMinutes * 60_000;
  return appointments.filter(
    (a) => a.status === "scheduled" && a.id !== excludeId && new Date(a.scheduled_at).getTime() < stop && end(a) > start,
  );
}

/** A patient's last visit (most recent past appointment that wasn't cancelled) and next scheduled one. */
export function visitInfo<T extends Pick<Appointment, "patient_id" | "scheduled_at" | "status">>(
  appointments: T[],
  patientId: string,
  now: Date,
): { last: T | null; next: T | null; total: number } {
  const mine = appointments
    .filter((a) => a.patient_id === patientId)
    .sort((a, b) => a.scheduled_at.localeCompare(b.scheduled_at));
  const t = now.getTime();
  const past = mine.filter((a) => a.status !== "cancelled" && new Date(a.scheduled_at).getTime() < t);
  const next = mine.find((a) => a.status === "scheduled" && new Date(a.scheduled_at).getTime() >= t) ?? null;
  return { last: past[past.length - 1] ?? null, next, total: mine.length };
}
