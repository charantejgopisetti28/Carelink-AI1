import { describe, expect, it } from "vitest";
import { weightProgress } from "./weight";

const now = new Date("2026-01-20T10:00:00Z");

describe("weightProgress", () => {
  it("asks for a weight when there is none or the latest is a week old", () => {
    expect(weightProgress([], now)).toEqual({ latest: null, change: null, due: true });
    expect(weightProgress([{ value: 80, measured_at: "2026-01-13T10:00:00Z" }], now).due).toBe(true);
    expect(weightProgress([{ value: 80, measured_at: "2026-01-14T10:00:00Z" }], now).due).toBe(false);
  });

  it("reports the change between the two most recent readings", () => {
    const p = weightProgress(
      [
        { value: 80, measured_at: "2026-01-05T10:00:00Z" },
        { value: 78.4, measured_at: "2026-01-19T10:00:00Z" },
        { value: 79.1, measured_at: "2026-01-12T10:00:00Z" },
      ],
      now,
    );
    expect(p.latest?.value).toBe(78.4);
    expect(p.change).toBe(-0.7);
  });
});
