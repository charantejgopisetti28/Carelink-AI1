import { z } from "zod";

export const summaryContentSchema = z.object({
  overview: z.string(),
  medical_history: z.string(),
  medication_status: z.string(),
  adherence: z.string(),
  nutrition: z.string(),
  sleep: z.string(),
  wearables: z.string(),
  weekly_progress: z.string(),
  changes: z.array(z.string()),
  concerns: z.array(z.object({ severity: z.enum(["high", "medium", "low"]), title: z.string(), evidence: z.string() })),
});
export type SummaryContent = z.infer<typeof summaryContentSchema>;

export function parseSummaryContent(value: unknown): SummaryContent | null {
  const r = summaryContentSchema.safeParse(value);
  return r.success ? r.data : null;
}

export const SUMMARY_SECTIONS: { key: Exclude<keyof SummaryContent, "changes" | "concerns">; label: string }[] = [
  { key: "overview", label: "Health overview" },
  { key: "medical_history", label: "Previous medical history" },
  { key: "medication_status", label: "Current medication" },
  { key: "adherence", label: "Medication adherence" },
  { key: "nutrition", label: "Food and nutrition" },
  { key: "sleep", label: "Sleep patterns" },
  { key: "wearables", label: "Wearable monitoring" },
  { key: "weekly_progress", label: "Weekly progress" },
];

export interface FoodItem {
  name: string;
  grams: number | null;
  calories: number | null;
  protein_g: number | null;
  carbs_g: number | null;
  fat_g: number | null;
  fiber_g: number | null;
  sugar_g: number | null;
}

export const foodItemSchema = z.object({
  name: z.string(),
  grams: z.number().nullable(),
  calories: z.number().nullable(),
  protein_g: z.number().nullable(),
  carbs_g: z.number().nullable(),
  fat_g: z.number().nullable(),
  fiber_g: z.number().nullable(),
  sugar_g: z.number().nullable(),
});

export function parseFoodItems(value: unknown): FoodItem[] {
  const r = z.array(foodItemSchema).safeParse(value);
  return r.success ? r.data : [];
}

const NUTRIENT_KEYS = ["calories", "protein_g", "carbs_g", "fat_g", "fiber_g", "sugar_g"] as const;
export type NutrientKey = (typeof NUTRIENT_KEYS)[number];

/** Sum of each nutrient over the items; null when no item has a value for it. */
export function foodTotals(items: FoodItem[]): Record<NutrientKey, number | null> {
  const out = {} as Record<NutrientKey, number | null>;
  for (const k of NUTRIENT_KEYS) {
    const values = items.map((i) => i[k]).filter((v): v is number => v != null);
    out[k] = values.length ? Math.round(values.reduce((s, v) => s + v, 0) * 10) / 10 : null;
  }
  return out;
}

/** The same food at a different serving size: every nutrient scales with the weight. */
export function rescaleItem(item: FoodItem, grams: number): FoodItem {
  if (!item.grams || item.grams <= 0 || grams <= 0) return { ...item, grams };
  const f = grams / item.grams;
  const scale = (v: number | null) => (v == null ? null : Math.round(v * f * 10) / 10);
  return {
    ...item,
    grams,
    calories: scale(item.calories),
    protein_g: scale(item.protein_g),
    carbs_g: scale(item.carbs_g),
    fat_g: scale(item.fat_g),
    fiber_g: scale(item.fiber_g),
    sugar_g: scale(item.sugar_g),
  };
}
