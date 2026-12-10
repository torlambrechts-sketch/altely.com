"use client";
import { readSheet, SHEET_ACCEPT } from "./readSheet";
import { useState } from "react";
import { Modal } from "../Modal";
import { Button } from "../Button";
import { Field, Select, TextInput, TextArea, type Option } from "../Field";
import { useWrite } from "../useWrite";
import { useApp, useT } from "../Strings";
import { invitePerson, importPeopleCsv, type ImportResult } from "@/lib/db/actions";

export function InvitePersonButton({ units, roles, variant = "primary" }: { units: Option[]; roles: Option[]; variant?: "primary" | "outline" }) {
  const t = useT();
  const { slug } = useApp();
  const { run } = useWrite();
  const [open, setOpen] = useState(false);
  const blank = { name: "", email: "", title: "", roleId: roles[roles.length > 2 ? 2 : 0]?.value ?? "", unitId: units[0]?.value ?? "" };
  const [v, setV] = useState(blank);
  const [err, setErr] = useState("");
  const save = async () => {
    const r = await run(() => invitePerson(slug, { ...v, roleId: v.roleId || null, unitId: v.unitId || null }));
    if (!r.ok) return setErr(r.message);
    setOpen(false);
    setV(blank);
  };
  return (
    <>
      <Button variant={variant} onClick={() => { setErr(""); setOpen(true); }}>{t("org.inviteUser")}</Button>
      <Modal open={open} onOpenChange={setOpen} title={t("org.inviteTitle")}
        actions={<><Button onClick={() => setOpen(false)}>{t("common.cancel")}</Button><Button variant="primary" onClick={save}>{t("common.save")}</Button></>}>
        <div className="grid grid-cols-2 gap-4">
          <Field label={t("org.form.name")}><TextInput autoFocus value={v.name} onChange={(e) => setV({ ...v, name: e.target.value })} /></Field>
          <Field label={t("org.form.email")}><TextInput type="email" value={v.email} onChange={(e) => setV({ ...v, email: e.target.value })} /></Field>
          <Field label={t("org.form.title")}><TextInput value={v.title} onChange={(e) => setV({ ...v, title: e.target.value })} /></Field>
          <Field label={t("org.col.role")}><Select options={roles} value={v.roleId} onChange={(x) => setV({ ...v, roleId: x })} /></Field>
          <Field label={t("org.col.unit")}><Select options={units} value={v.unitId} onChange={(x) => setV({ ...v, unitId: x })} /></Field>
        </div>
        {err && <p role="alert" className="m-0 text-sm text-danger-fg">{err}</p>}
      </Modal>
    </>
  );
}

/** Settings › Users: invite people from a CSV file. Rows with errors are listed by line; the rest are invited. */
export function ImportPeopleButton() {
  const t = useT();
  const { slug } = useApp();
  const { run } = useWrite();
  const [open, setOpen] = useState(false);
  const [csv, setCsv] = useState("");
  const [res, setRes] = useState<{ created: { line: number; name: string }[]; errors: { line: number; text: string }[] } | null>(null);
  const go = async () => {
    const r = await run(() => importPeopleCsv(slug, csv));
    if (r.ok) setRes({ created: (r as ImportResult).created ?? [], errors: (r as ImportResult).errors ?? [] });
  };
  return (
    <>
      <Button onClick={() => { setCsv(""); setRes(null); setOpen(true); }}>{t("csv.button")}</Button>
      <Modal open={open} onOpenChange={setOpen} title={t("csv.title")}
        actions={res ? <Button variant="primary" onClick={() => setOpen(false)}>{t("common.close")}</Button> : <><Button onClick={() => setOpen(false)}>{t("common.cancel")}</Button><Button variant="primary" disabled={!csv.trim()} onClick={go}>{t("csv.import")}</Button></>}>
        {!res ? (
          <>
            <p className="m-0">{t("csv.help")}</p>
            <Field label={t("csv.file")}><input type="file" accept={SHEET_ACCEPT} className="text-sm" onChange={async (e) => { const f = e.target.files?.[0]; if (f) setCsv(await readSheet(f)); }} /></Field>
            <Field label={t("csv.paste")}><TextArea rows={6} value={csv} placeholder={t("csv.placeholder")} onChange={(e) => setCsv(e.target.value)} mono /></Field>
          </>
        ) : (
          <div className="flex flex-col gap-3" data-testid="csv-result">
            <p className="m-0 font-semibold text-fg">{t("csv.result", { n: res.created.length, e: res.errors.length })}</p>
            {res.created.length > 0 && <ul className="m-0 pl-5" aria-label={t("csv.created")}>{res.created.map((c) => <li key={c.line} data-created={c.name}>{c.name}</li>)}</ul>}
            {res.errors.length > 0 && (
              <ul className="m-0 flex list-none flex-col gap-1 p-0" aria-label={t("csv.errors")}>
                {res.errors.map((e) => <li key={e.line} data-error-line={e.line} className="rounded-control px-3 py-2" style={{ background: "var(--st-off-bg)", color: "var(--st-off-tx)" }}>{t("csv.line", { n: e.line })}: {e.text}</li>)}
              </ul>
            )}
          </div>
        )}
      </Modal>
    </>
  );
}
