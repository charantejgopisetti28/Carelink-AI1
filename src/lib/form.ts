export function str(form: FormData, key: string): string {
  return String(form.get(key) ?? "").trim();
}

export function numOrNull(form: FormData, key: string): number | null {
  const raw = str(form, key);
  if (raw === "") return null;
  const n = Number(raw);
  return Number.isFinite(n) ? n : null;
}

export function intOrNull(form: FormData, key: string): number | null {
  const n = numOrNull(form, key);
  return n == null ? null : Math.round(n);
}

export function dateOrNull(form: FormData, key: string): string | null {
  const raw = str(form, key);
  return /^\d{4}-\d{2}-\d{2}$/.test(raw) ? raw : null;
}
