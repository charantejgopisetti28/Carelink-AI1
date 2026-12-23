import type { DueDose } from "./doses";
import { FOOD_TIMING_LABEL } from "./doses";
import { minutesOf } from "./dates";
import type { CarePlan, MealLog } from "./patient-data";

export interface ReminderSettings {
  wake_time: string;
  sleep_time: string;
  medication_reminders: boolean;
  meal_reminders: boolean;
  quiet_during_sleep: boolean;
  browser_notifications: boolean;
  sound: boolean;
}

export const DEFAULT_SETTINGS: ReminderSettings = {
  wake_time: "07:00",
  sleep_time: "22:30",
  medication_reminders: true,
  meal_reminders: true,
  quiet_during_sleep: true,
  browser_notifications: false,
  sound: true,
};

export interface TimetableItem {
  key: string;
  time: string;
  kind: "wake" | "sleep" | "meal" | "dose";
  title: string;
  detail: string;
  mealType: string | null;
  dose: DueDose | null;
  done: boolean;
}

const MEALS = [
  ["breakfast", "Breakfast", "breakfast_time"],
  ["lunch", "Lunch", "lunch_time"],
  ["snack", "Snack", "snack_time"],
  ["dinner", "Dinner", "dinner_time"],
] as const;

const ORDER = { wake: 0, dose: 1, meal: 2, sleep: 3 } as const;

/** One day for the patient: meals from the doctor's plan, doses from the prescriptions, and their own sleep times. */
export function buildTimetable(input: {
  plan: Pick<CarePlan, "breakfast_time" | "lunch_time" | "snack_time" | "dinner_time"> | null;
  settings: Pick<ReminderSettings, "wake_time" | "sleep_time">;
  doses: DueDose[];
  mealsToday: Pick<MealLog, "meal_type">[];
}): TimetableItem[] {
  const items: TimetableItem[] = [
    { key: "wake", time: input.settings.wake_time, kind: "wake", title: "Wake up", detail: "", mealType: null, dose: null, done: false },
    { key: "sleep", time: input.settings.sleep_time, kind: "sleep", title: "Sleep", detail: "", mealType: null, dose: null, done: false },
  ];
  for (const [type, label, column] of MEALS) {
    const time = input.plan?.[column];
    if (!time) continue;
    items.push({
      key: `meal|${type}`,
      time,
      kind: "meal",
      title: label,
      detail: "From your doctor's diet plan",
      mealType: type,
      dose: null,
      done: input.mealsToday.some((m) => m.meal_type === type),
    });
  }
  for (const d of input.doses) {
    items.push({
      key: `dose|${d.key}`,
      time: d.time,
      kind: "dose",
      title: `${d.medication} ${d.dosage}`,
      detail: [FOOD_TIMING_LABEL[d.foodTiming] ?? "", d.instructions].filter(Boolean).join(" · "),
      mealType: null,
      dose: d,
      done: d.status != null,
    });
  }
  return items.sort((a, b) => a.time.localeCompare(b.time) || ORDER[a.kind] - ORDER[b.kind] || a.title.localeCompare(b.title));
}

/** True when the time of day falls inside the patient's usual sleep, which may cross midnight. */
export function isDuringSleep(time: string, wake: string, sleep: string): boolean {
  const t = minutesOf(time);
  const w = minutesOf(wake);
  const s = minutesOf(sleep);
  if (s === w) return false;
  return s > w ? t >= s || t < w : t >= s && t < w;
}

export const MEAL_REMINDER_WINDOW = 45;
export const MISSED_AFTER_MINUTES = 60;

export interface DueReminders {
  /** Doses whose prescribed time has come and that have no answer yet. */
  doses: TimetableItem[];
  /** Doses still unanswered an hour after the prescribed time. */
  missed: TimetableItem[];
  meals: TimetableItem[];
}

/**
 * What to remind the patient of right now. Medicine reminders always follow the prescribed
 * time: sleep hours never hold one back. Only meal reminders stay quiet during sleep.
 */
export function dueReminders(items: TimetableItem[], now: string, settings: ReminderSettings): DueReminders {
  const n = minutesOf(now);
  const open = items.filter((i) => !i.done && minutesOf(i.time) <= n);
  const doses = settings.medication_reminders ? open.filter((i) => i.kind === "dose") : [];
  const asleep = settings.quiet_during_sleep && isDuringSleep(now, settings.wake_time, settings.sleep_time);
  const meals =
    settings.meal_reminders && !asleep
      ? open.filter((i) => i.kind === "meal" && n - minutesOf(i.time) <= MEAL_REMINDER_WINDOW)
      : [];
  const missed = open.filter((i) => i.kind === "dose" && n - minutesOf(i.time) >= MISSED_AFTER_MINUTES);
  return { doses, missed, meals };
}

/** Unanswered doses due within the next `withinMinutes`. */
export function upcomingDoses(items: TimetableItem[], now: string, withinMinutes = 60): TimetableItem[] {
  const n = minutesOf(now);
  return items.filter((i) => i.kind === "dose" && !i.done && minutesOf(i.time) > n && minutesOf(i.time) - n <= withinMinutes);
}
