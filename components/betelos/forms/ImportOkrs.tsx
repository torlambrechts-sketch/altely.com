"use client";
import { readSheet, SHEET_ACCEPT } from "./readSheet";
import { useMemo, useState } from "react";
import { Button } from "../Button";
import { ContentBox } from "../ContentBox";
import { DataTable, type Column } from "../DataTable";
import { Field, Select, TextArea } from "../Field";
import { useWrite } from "../useWrite";
import { useApp, useT } from "../Strings";
import { importOkrs } from "@/lib/db/okrImportActions";
import { parseCsv } from "@/lib/domain/csvImport";
import { IMPORT_FIELDS, REQUIRED_FIELDS, guessMapping, validateOkrImport, groupImport, type Mapping, type OkrImportRow } from "@/lib/domain/okrImport";

type Ref = { units: { id: string; name: string }[]; people: { id: string; name: string; email: string | null }[] };

/** Settings › OKRs › Import (F15, AC17): upload or paste a CSV, map its columns, preview with errors per row, then import the good rows as drafts. */
export function ImportOkrs({ refData, period, canImport }: { refData: Ref; period: string; canImport: boolean }) {
  const t = useT();
  const { slug } = useApp();
  const { run } = useWrite();
  const [csv, setCsv] = useState("");
  const [map, setMap] = useState<Mapping | null>(null);
  const rows = useMemo(() => parseCsv(csv), [csv]);
  const header = rows[0] ?? [];
  const missing = map ? REQUIRED_FIELDS.filter((f) => map[f] < 0) : [];
  // Rows are only checked once the required fields are mapped; until then the preview says what is missing.
  const res = useMemo(() => (map ? (missing.length ? { ok: [], errors: [] } : validateOkrImport(rows, map, refData)) : null), [rows, map, refData, missing.length]);
  const objs = res ? groupImport(res.ok) : [];
  const krCount = objs.reduce((n, o) => n + o.krs.length, 0);
  const unitName = (id: string) => refData.units.find((u) => u.id === id)?.name ?? "";
  const personName = (id: string | null) => refData.people.find((p) => p.id === id)?.name ?? "";
  const reset = () => { setCsv(""); setMap(null); };
  const go = async () => { const r = await run(() => importOkrs(slug, csv, map)); if (r.ok) reset(); };
  const cols = [{ value: "-1", label: t("okrImport.notUsed") }, ...header.map((h, i) => ({ value: String(i), label: h || t("okrImport.column", { n: i + 1 }) }))];
  const columns: Column<OkrImportRow>[] = [
    { key: "line", header: t("okrImport.col.line"), cell: (r) => <span className="text-sm text-fg-muted">{r.line}</span> },
    { key: "obj", header: t("grade.col.objective"), cell: (r) => <span className="text-sm text-fg">{r.objective}</span> },
    { key: "kr", header: t("okr.col.kr"), cell: (r) => <span className="text-sm text-fg-2">{r.keyResult || "—"}</span> },
    { key: "team", header: t("okrImport.field.team"), cell: (r) => <span className="text-sm text-fg-2">{unitName(r.unitId)}</span> },
    { key: "owner", header: t("okr.owner"), cell: (r) => <span className="text-sm text-fg-2">{personName(r.ownerId)}</span> },
    { key: "range", header: t("okrImport.col.range"), align: "right", cell: (r) => <span className="text-sm text-fg-2">{r.keyResult ? `${r.start} → ${r.target}` : ""}</span> },
  ];

  if (!canImport) return <ContentBox boxKey="settings.okrs.import" title={t("okrImport.box")}><p className="m-0 text-sm text-fg-2">{t("okrImport.adminOnly")}</p></ContentBox>;
  return (
    <>
      <ContentBox boxKey="settings.okrs.import" title={t("okrImport.box")} sub={t("okrImport.sub", { period })}>
        <div className="flex flex-col gap-4" data-okr-import>
          <p className="m-0 text-sm text-fg-2">{t("okrImport.help")}</p>
          <Field label={t("csv.file")}><input type="file" accept={SHEET_ACCEPT} className="text-sm" onChange={async (e) => { const f = e.target.files?.[0]; if (f) { const s = await readSheet(f); setCsv(s); setMap(guessMapping(parseCsv(s)[0] ?? [])); } }} /></Field>
          <Field label={t("csv.paste")}><TextArea rows={6} value={csv} placeholder={t("okrImport.placeholder")} onChange={(e) => { setCsv(e.target.value); setMap(null); }} mono /></Field>
          <span className="flex gap-2">
            <Button variant="primary" disabled={!csv.trim()} onClick={() => setMap(guessMapping(header))}>{t("okrImport.check")}</Button>
            {csv && <Button variant="ghost" onClick={reset}>{t("okrImport.clear")}</Button>}
          </span>
        </div>
      </ContentBox>
      {map && res && (
        <ContentBox boxKey="settings.okrs.mapping" title={t("okrImport.mapping")} sub={t("okrImport.mappingSub")}>
          <div className="grid grid-cols-4 gap-4" data-mapping>
            {IMPORT_FIELDS.map((f) => (
              <Field key={f} label={`${t(`okrImport.field.${f}`)}${REQUIRED_FIELDS.includes(f) ? " *" : ""}`}>
                <Select value={String(map[f])} options={cols} onChange={(v) => setMap({ ...map, [f]: Number(v) })} />
              </Field>
            ))}
          </div>
        </ContentBox>
      )}
      {map && res && (
        <ContentBox boxKey="settings.okrs.preview" title={t("okrImport.preview")} sub={missing.length ? t("okrImport.missing", { fields: missing.map((f) => t(`okrImport.field.${f}`)).join(", ") }) : t("okrImport.summary", { objs: t(objs.length === 1 ? "okrImport.obj1" : "okrImport.objN", { n: objs.length }), krs: t(krCount === 1 ? "okrImport.kr1" : "okrImport.krN", { n: krCount }), e: res.errors.length })}
          actions={<Button variant="primary" disabled={!objs.length || missing.length > 0} onClick={go}>{t("okrImport.import", { n: objs.length })}</Button>}>
          <div className="flex flex-col gap-4" data-preview>
            {res.errors.length > 0 && (
              <ul className="m-0 flex list-none flex-col gap-1 p-0" aria-label={t("csv.errors")}>
                {res.errors.map((e) => <li key={e.line} data-error-line={e.line} className="rounded-control px-3 py-2 text-sm" style={{ background: "var(--st-off-bg)", color: "var(--st-off-tx)" }}>{t("csv.line", { n: e.line })}: {t(`okrImport.err.${e.code}`, { value: e.value ?? "" })}</li>)}
              </ul>
            )}
            {res.ok.length > 0 && <DataTable<OkrImportRow> label={t("okrImport.ready")} rows={res.ok} rowKey={(r) => String(r.line)} columns={columns} />}
          </div>
        </ContentBox>
      )}
    </>
  );
}
