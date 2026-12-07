/** Fill {name} placeholders in a UI string. */
export function fill(text: string, vars: Record<string, string | number> = {}): string {
  return text.replace(/\{(\w+)\}/g, (_, k: string) => (k in vars ? String(vars[k]) : `{${k}}`));
}

/** Whole days between a time and now (0 = today). */
export function daysAgo(at: Date | null, now = new Date()): number | null {
  if (!at) return null;
  const d0 = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const d1 = new Date(at.getFullYear(), at.getMonth(), at.getDate()).getTime();
  return Math.max(0, Math.round((d0 - d1) / 86_400_000));
}

/** A measured value with its unit: "45 %", "€2.9m" stays as the unit says ("€", "m"), "12 days". */
export function fmtValue(n: number, unit: string) {
  const v = n.toLocaleString("en-GB", { maximumFractionDigits: 1 });
  if (!unit) return v;
  if (unit === "%") return `${v} %`;
  if (/^[€$£]/.test(unit)) return `${unit.slice(0, 1)}${v}${unit.slice(1)}`;
  return `${v} ${unit}`;
}
