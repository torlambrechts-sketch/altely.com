import { KR_FORMATS, type KrFormat } from "./enums";

/** The fields an OKR import fills (F15 wave 1). One CSV row is one key result; rows with the same objective and team share it. */
export const IMPORT_FIELDS = ["objective", "keyResult", "team", "owner", "start", "target", "format"] as const;
export type ImportField = (typeof IMPORT_FIELDS)[number];
/** Field → column index in the CSV header; -1 = not used. */
export type Mapping = Record<ImportField, number>;
export const REQUIRED_FIELDS: ImportField[] = ["objective", "team"];
export const MAX_IMPORT_ROWS = 200;

const SYNONYMS: Record<ImportField, string[]> = {
  objective: ["objective", "objective title", "goal", "o"],
  keyResult: ["key result", "key result title", "kr", "result"],
  team: ["team", "unit", "department", "team name"],
  owner: ["owner", "owner email", "owner name", "responsible", "assignee"],
  start: ["start", "start value", "baseline", "from", "initial value"],
  target: ["target", "target value", "to", "goal value"],
  format: ["format", "type", "unit type", "metric type"],
};
const norm = (s: string) => s.trim().toLowerCase().replace(/[_-]+/g, " ").replace(/\s+/g, " ");

/** Guess which column holds which field from the header names (Altely, Viva Goals, Perdoo and Tability style headers). */
export function guessMapping(header: string[]): Mapping {
  const h = header.map(norm);
  const used = new Set<number>();
  const out = {} as Mapping;
  for (const f of IMPORT_FIELDS) {
    const i = h.findIndex((x, ix) => !used.has(ix) && SYNONYMS[f].includes(x));
    out[f] = i; if (i >= 0) used.add(i);
  }
  return out;
}

export type OkrImportRow = { line: number; objective: string; keyResult: string; unitId: string; ownerId: string | null; start: number; target: number; format: KrFormat };
/** Error codes are strings `okrImport.err.<code>`. */
export type OkrImportError = { line: number; code: "noObjective" | "noTeam" | "unknownTeam" | "unknownOwner" | "badNumber" | "noTarget" | "sameValues" | "badFormat" | "tooMany"; value?: string };
type Ref = { units: { id: string; name: string }[]; people: { id: string; name: string; email: string | null }[] };

const FORMAT_WORDS: Record<string, KrFormat> = { count: "count", number: "count", "#": "count", currency: "currency", money: "currency", "€": "currency", "$": "currency", percent: "percent", percentage: "percent", "%": "percent", minutes: "minutes", min: "minutes", time: "minutes" };
const num = (s: string) => { const v = Number(s.replace(/[\s%€$,]/g, (c) => (c === "," ? "." : ""))); return s.trim() === "" ? null : Number.isFinite(v) ? v : NaN; };

/** Check each body row against the mapping: objective and a known team are required; a key result needs a numeric target different from its start. */
export function validateOkrImport(rows: string[][], map: Mapping, ref: Ref): { ok: OkrImportRow[]; errors: OkrImportError[] } {
  const body = rows.slice(1);
  if (body.length > MAX_IMPORT_ROWS) return { ok: [], errors: [{ line: 1, code: "tooMany", value: String(MAX_IMPORT_ROWS) }] };
  const ok: OkrImportRow[] = [], errors: OkrImportError[] = [];
  const unit = (v: string) => ref.units.find((u) => norm(u.name) === norm(v));
  const person = (v: string) => ref.people.find((p) => norm(p.name) === norm(v) || (p.email && p.email.toLowerCase() === v.trim().toLowerCase()));
  body.forEach((r, i) => {
    const line = i + 2;
    const get = (f: ImportField) => (map[f] >= 0 ? (r[map[f]] ?? "").trim() : "");
    const err = (code: OkrImportError["code"], value?: string) => { errors.push({ line, code, value }); };
    const objective = get("objective"), teamName = get("team"), ownerName = get("owner"), keyResult = get("keyResult");
    if (!objective) return err("noObjective");
    if (!teamName) return err("noTeam");
    const u = unit(teamName); if (!u) return err("unknownTeam", teamName);
    const p = ownerName ? person(ownerName) : undefined;
    if (ownerName && !p) return err("unknownOwner", ownerName);
    const fmtWord = get("format").toLowerCase();
    const format = fmtWord ? FORMAT_WORDS[fmtWord] ?? (KR_FORMATS as readonly string[]).find((x) => x === fmtWord) as KrFormat | undefined : "count";
    if (!format) return err("badFormat", get("format"));
    const start = num(get("start")) ?? 0, target = num(get("target"));
    if (keyResult) {
      if (target === null) return err("noTarget");
      if (Number.isNaN(start)) return err("badNumber", get("start"));
      if (Number.isNaN(target)) return err("badNumber", get("target"));
      if (start === target) return err("sameValues", String(target));
    }
    ok.push({ line, objective, keyResult, unitId: u.id, ownerId: p?.id ?? null, start: Number.isNaN(start) ? 0 : start, target: target && !Number.isNaN(target) ? target : 0, format });
  });
  return { ok, errors };
}

export type ImportObjective = { title: string; unitId: string; ownerId: string | null; krs: OkrImportRow[] };
/** Rows grouped into objectives (same title and team); the first row with an owner owns the objective. */
export function groupImport(rows: OkrImportRow[]): ImportObjective[] {
  const by = new Map<string, ImportObjective>();
  for (const r of rows) {
    const k = `${r.unitId}|${norm(r.objective)}`;
    const o = by.get(k) ?? { title: r.objective, unitId: r.unitId, ownerId: null, krs: [] };
    o.ownerId ??= r.ownerId;
    if (r.keyResult) o.krs.push(r);
    by.set(k, o);
  }
  return [...by.values()];
}
