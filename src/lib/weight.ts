export interface WeightReading {
  value: number;
  measured_at: string;
}

export interface WeightProgress {
  latest: WeightReading | null;
  /** Latest minus the reading before it, in kg, rounded to one decimal. Null with fewer than two readings. */
  change: number | null;
  /** True when there is no reading yet or the latest one is 7 or more days old. */
  due: boolean;
}

const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

export function weightProgress(readings: WeightReading[], now: Date): WeightProgress {
  const sorted = [...readings].sort((a, b) => b.measured_at.localeCompare(a.measured_at));
  const latest = sorted[0] ?? null;
  const previous = sorted[1] ?? null;
  return {
    latest,
    change: latest && previous ? Math.round((latest.value - previous.value) * 10) / 10 : null,
    due: !latest || now.getTime() - new Date(latest.measured_at).getTime() >= WEEK_MS,
  };
}
