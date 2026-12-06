/** Minimal CSV parser: commas, semicolons or tabs (pasted from Excel), quoted fields with "" escapes, CRLF or LF. */
export function parseCsv(text: string): string[][] {
  const first = text.split(/\r?\n/)[0] ?? "";
  const sep = first.includes("\t") ? "\t" : first.includes(";") && !first.includes(",") ? ";" : ",";
  const rows: string[][] = [];
  let row: string[] = [], cell = "", q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i]!;
    if (q) {
      if (c === '"' && text[i + 1] === '"') { cell += '"'; i++; } else if (c === '"') q = false; else cell += c;
    } else if (c === '"') q = true;
    else if (c === sep) { row.push(cell); cell = ""; }
    else if (c === "\n" || c === "\r") { if (c === "\r" && text[i + 1] === "\n") i++; row.push(cell); rows.push(row); row = []; cell = ""; }
    else cell += c;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  return rows.map((r) => r.map((x) => x.trim())).filter((r) => r.some(Boolean));
}

export type ImportRow = { line: number; name: string; email: string; title: string; roleId: string | null; unitId: string | null };
/** Error codes are ui_strings keys `csv.err.<code>`. */
export type ImportError = { line: number; name: string; code: "missingName" | "badEmail" | "duplicate" | "exists" | "unknownRole" | "unknownUnit" | "noHeader"; value?: string };

/** Check every row: header with name and email, a valid unique email, a known role and unit (by name). */
export function validateImport(rows: string[][], ref: { roles: { id: string; name: string }[]; units: { id: string; name: string }[]; emails: string[] }) {
  const [head, ...body] = rows;
  const col = (k: string) => (head ?? []).findIndex((h) => h.toLowerCase() === k);
  const ix = { name: col("name"), email: col("email"), title: col("title"), role: col("role"), unit: col("unit") };
  if (ix.name < 0 || ix.email < 0) return { ok: [] as ImportRow[], errors: [{ line: 1, name: "", code: "noHeader" } as ImportError] };
  const ok: ImportRow[] = [], errors: ImportError[] = [];
  const seen = new Set(ref.emails.map((e) => e.toLowerCase()));
  const inFile = new Set<string>();
  const find = (list: { id: string; name: string }[], v: string) => list.find((x) => x.name.toLowerCase() === v.toLowerCase());
  body.forEach((r, i) => {
    const line = i + 2;
    const get = (k: keyof typeof ix) => (ix[k] >= 0 ? r[ix[k]] ?? "" : "");
    const name = get("name"), email = get("email").toLowerCase(), roleName = get("role"), unitName = get("unit");
    const err = (code: ImportError["code"], value?: string) => errors.push({ line, name, code, value });
    if (!name) return err("missingName");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return err("badEmail", email);
    if (inFile.has(email)) return err("duplicate", email);
    if (seen.has(email)) return err("exists", email);
    const role = roleName ? find(ref.roles, roleName) : undefined;
    if (roleName && !role) return err("unknownRole", roleName);
    const unit = unitName ? find(ref.units, unitName) : undefined;
    if (unitName && !unit) return err("unknownUnit", unitName);
    inFile.add(email);
    ok.push({ line, name, email, title: get("title"), roleId: role?.id ?? null, unitId: unit?.id ?? null });
  });
  return { ok, errors };
}
