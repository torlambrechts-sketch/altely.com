// Excel import (F15): read the first sheet of an .xlsx file into rows of text, without a library.
// An .xlsx is a zip of XML files; `inflate` decompresses raw deflate (the browser's DecompressionStream, or zlib in tests).

type Inflate = (data: Uint8Array) => Promise<Uint8Array>;
const u16 = (b: Uint8Array, o: number) => b[o]! | (b[o + 1]! << 8);
const u32 = (b: Uint8Array, o: number) => (u16(b, o) | (u16(b, o + 2) << 16)) >>> 0;

/** The files in a zip by name, read through its central directory. */
async function unzip(b: Uint8Array, inflate: Inflate, want: (name: string) => boolean): Promise<Map<string, string>> {
  let end = b.length - 22;
  while (end >= 0 && u32(b, end) !== 0x06054b50) end--;
  if (end < 0) throw new Error("not a zip");
  const count = u16(b, end + 10);
  let p = u32(b, end + 16);
  const out = new Map<string, string>();
  for (let i = 0; i < count; i++) {
    const method = u16(b, p + 10), size = u32(b, p + 20), nameLen = u16(b, p + 28), extra = u16(b, p + 30), comment = u16(b, p + 32), local = u32(b, p + 42);
    const name = new TextDecoder().decode(b.subarray(p + 46, p + 46 + nameLen));
    p += 46 + nameLen + extra + comment;
    if (!want(name)) continue;
    const start = local + 30 + u16(b, local + 26) + u16(b, local + 28);
    const raw = b.subarray(start, start + size);
    out.set(name, new TextDecoder().decode(method === 0 ? raw : await inflate(raw)));
  }
  return out;
}

const unescape = (s: string) => s.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, "&");
const texts = (xml: string) => [...xml.matchAll(/<t[^>]*>([\s\S]*?)<\/t>/g)].map((m) => unescape(m[1]!)).join("");
/** Column letters of a cell reference ("C12" → 2). */
const col = (ref: string) => [...ref.replace(/\d+/g, "")].reduce((n, c) => n * 26 + c.charCodeAt(0) - 64, 0) - 1;

/** Rows of the first worksheet as text (shared strings, inline strings and numbers). Empty rows are dropped. */
export async function xlsxRows(bytes: Uint8Array, inflate: Inflate): Promise<string[][]> {
  const files = await unzip(bytes, inflate, (n) => n === "xl/sharedStrings.xml" || /^xl\/worksheets\/sheet\d+\.xml$/.test(n));
  const sheetName = [...files.keys()].filter((n) => n.startsWith("xl/worksheets/")).sort()[0];
  if (!sheetName) throw new Error("no sheet");
  const shared = [...(files.get("xl/sharedStrings.xml") ?? "").matchAll(/<si>([\s\S]*?)<\/si>/g)].map((m) => texts(m[1]!));
  const rows: string[][] = [];
  for (const r of files.get(sheetName)!.matchAll(/<row[^>]*>([\s\S]*?)<\/row>/g)) {
    const row: string[] = [];
    for (const c of r[1]!.matchAll(/<c ([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
      const attrs = c[1]!, body = c[2] ?? "";
      const ref = /r="([A-Z]+\d+)"/.exec(attrs)?.[1]; const type = /t="(\w+)"/.exec(attrs)?.[1];
      const v = /<v>([\s\S]*?)<\/v>/.exec(body)?.[1];
      const text = type === "s" ? shared[Number(v)] ?? "" : type === "inlineStr" ? texts(body) : unescape(v ?? "");
      row[ref ? col(ref) : row.length] = text.trim();
    }
    const filled = Array.from(row, (x) => x ?? "");
    if (filled.some(Boolean)) rows.push(filled);
  }
  return rows;
}

/** Rows back to tab-separated text, the format the import box reads. */
export const rowsToTsv = (rows: string[][]) => rows.map((r) => r.map((x) => x.replace(/[\t\n\r]/g, " ")).join("\t")).join("\n");
