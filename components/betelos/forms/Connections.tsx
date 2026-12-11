"use client";
import { useEffect, useState } from "react";
import { Button } from "../Button";
import { StatusPill } from "../StatusPill";
import { ContentBox } from "../ContentBox";
import { Field, Select, TextInput } from "../Field";
import { useWrite } from "../useWrite";
import { useApp, useT } from "../Strings";
import { saveConnection, removeConnection, krSourceOf, setKrSource, removeKrSource, syncKrNow, type SourceView } from "@/lib/db/connectorActions";
import { CONNECTION_KINDS, SOURCE_KINDS, ISSUE_MEASURES, DEAL_MEASURES, NEEDS_CONNECTION, measureKind, type SourceKind } from "@/lib/domain/connectors";

type Conn = { kind: string; site: string; account: string };

/** Settings › Integrations › Jira and Linear (F15 data connectors): a token per tool, stored encrypted. */
export function Connections({ rows }: { rows: Conn[] }) {
  const t = useT();
  const { slug } = useApp();
  const { run } = useWrite();
  const [kind, setKind] = useState<(typeof CONNECTION_KINDS)[number]>("jira");
  const [site, setSite] = useState(""); const [account, setAccount] = useState(""); const [token, setToken] = useState("");
  const [err, setErr] = useState("");
  const save = async () => { const r = await run(() => saveConnection(slug, { kind, site, account, token })); setErr(r.ok ? "" : r.message); if (r.ok) setToken(""); };
  return (
    <ContentBox boxKey="settings.connections" title={t("connectors.title")} sub={t("connectors.sub")}>
      <div className="flex flex-col gap-4 p-6">
        <ul className="m-0 flex list-none flex-col gap-2 p-0">
          {CONNECTION_KINDS.map((k) => { const c = rows.find((r) => r.kind === k); return (
            <li key={k} className="flex items-center gap-3 text-sm" data-connection={k}>
              <b className="w-20 text-fg">{t(`connectors.kind.${k}`)}</b>
              <span className="flex-1 text-fg-2">{c ? t("connectors.connected", { where: [c.site, c.account].filter(Boolean).join(" · ") || t(`connectors.kind.${k}`) }) : t("connectors.notConnected")}</span>
              {c && <Button onClick={() => run(() => removeConnection(slug, k))}>{t("connectors.disconnect")}</Button>}
            </li>); })}
        </ul>
        <div className="flex flex-wrap items-end gap-3" data-connection-form>
          <Field label={t("connectors.tool")}><Select width="sm" value={kind} onChange={(v) => setKind(v as "jira")} options={CONNECTION_KINDS.map((k) => ({ value: k, label: t(`connectors.kind.${k}`) }))} /></Field>
          {kind === "jira" && <Field label={t("connectors.site")}><TextInput value={site} placeholder="https://acme.atlassian.net" onChange={(e) => setSite(e.target.value)} /></Field>}
          {kind === "slack" && <Field label={t("connectors.slackTeam")}><TextInput value={site} placeholder="T0123ABCD" onChange={(e) => setSite(e.target.value.trim())} /></Field>}
          {kind === "salesforce" && <Field label={t("connectors.sfSite")}><TextInput value={site} placeholder="https://acme.my.salesforce.com" onChange={(e) => setSite(e.target.value)} /></Field>}
          {kind === "jira" && <Field label={t("connectors.account")}><TextInput value={account} onChange={(e) => setAccount(e.target.value)} /></Field>}
          <Field label={t("connectors.token")}><TextInput type="password" autoComplete="off" value={token} onChange={(e) => setToken(e.target.value)} /></Field>
          <Button variant="primary" onClick={save} disabled={token.trim().length < 8}>{t("connectors.connect")}</Button>
        </div>
        {err && <p role="alert" className="m-0 text-sm text-danger-fg">{err}</p>}
        <p className="m-0 text-xs text-fg-muted">{t("connectors.help")}</p>
      </div>
    </ContentBox>
  );
}

/** A key result's data source in its side window: URL, Jira or Linear; Save, Sync now, Remove. */
export function KrSource({ krId }: { krId: string }) {
  const t = useT();
  const { slug } = useApp();
  const { run } = useWrite();
  const [d, setD] = useState<{ source: SourceView; canEdit: boolean; connected: string[] } | null>(null);
  const [kind, setKind] = useState<SourceKind>("url"); const [query, setQuery] = useState(""); const [measure, setMeasure] = useState("");
  const [edit, setEdit] = useState(false); const [err, setErr] = useState("");
  const load = () => krSourceOf(slug, krId).then((x) => { setD(x); if (x.source) { setKind(x.source.kind); setQuery(x.source.query); setMeasure(x.source.measure); } });
  useEffect(() => { setD(null); setEdit(false); load(); }, [krId]); // eslint-disable-line react-hooks/exhaustive-deps
  // Any write or Undo elsewhere (bt-write) may have changed the source: read it again.
  useEffect(() => { const on = () => { load(); }; window.addEventListener("bt-write", on); return () => window.removeEventListener("bt-write", on); }, [krId]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!d || (!d.source && !d.canEdit)) return null;
  const s = d.source;
  const save = async () => { const r = await run(() => setKrSource(slug, krId, { kind, query, measure })); setErr(r.ok ? "" : r.message); if (r.ok) setEdit(false); };
  const sync = async () => { const r = await run(() => syncKrNow(slug, krId)); setErr(r.ok ? "" : r.message); if (!r.ok) load(); };
  return (
    <section className="flex flex-col gap-2" data-kr-source={s?.kind ?? "none"}>
      <h3 className="m-0 text-base font-bold text-fg">{t("connectors.source")}</h3>
      {s && !edit && <div className="flex flex-wrap items-center gap-3 text-sm">
        <span className="min-w-0 flex-1 text-fg-2">{t(`connectors.kind.${s.kind}`)}{s.query ? <> · <code className="break-all">{s.query}</code></> : null}{s.measure ? ` · ${measureKind(s.kind) === "path" || measureKind(s.kind) === "cell" ? s.measure : t(`connectors.measure.${s.measure}`)}` : ""}</span>
        {s.stale && <span data-stale><StatusPill status="at_risk" label={t("connectors.stale")} /></span>}
        <span className="text-xs text-fg-muted" data-last-sync>{s.lastError ? t("connectors.lastError", { why: s.lastError }) : s.lastAt ? t("connectors.lastSync", { value: s.lastValue ?? "—", at: new Date(s.lastAt).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) }) : t("connectors.never")}</span>
        {d.canEdit && <span className="flex gap-2"><Button onClick={sync}>{t("connectors.syncNow")}</Button><Button variant="ghost" onClick={() => setEdit(true)}>{t("connectors.edit")}</Button><Button variant="ghost" onClick={() => run(() => removeKrSource(slug, krId))}>{t("connectors.remove")}</Button></span>}
      </div>}
      {!s && !edit && <div className="flex items-center gap-3 text-sm"><span className="flex-1 text-fg-muted">{t("connectors.noSource")}</span><Button onClick={() => setEdit(true)}>{t("connectors.add")}</Button></div>}
      {edit && <div className="flex flex-col gap-3 rounded-box bg-page p-4" data-source-form>
        <Field label={t("connectors.from")}><Select value={kind} onChange={(v) => { const k = v as SourceKind; setKind(k); setMeasure(measureKind(k) === "issues" ? "done" : measureKind(k) === "deals" ? "count" : ""); }} options={SOURCE_KINDS.map((k) => ({ value: k, label: t(`connectors.kind.${k}`), disabled: NEEDS_CONNECTION.includes(k) && !d.connected.includes(k) }))} /></Field>
        {kind === "initiatives" ? <p className="m-0 text-sm text-fg-2">{t("connectors.initiativesHint")}</p> : <>
        <Field label={t(`connectors.query.${kind}`)}><TextInput value={query} placeholder={t(`connectors.example.${kind}`)} onChange={(e) => setQuery(e.target.value)} /></Field>
        {measureKind(kind) === "path" ? <Field label={t("connectors.path")}><TextInput value={measure} placeholder="data.total" onChange={(e) => setMeasure(e.target.value)} /></Field>
          : measureKind(kind) === "cell" ? <Field label={t("connectors.cell")}><TextInput value={measure} placeholder="B2" onChange={(e) => setMeasure(e.target.value.toUpperCase())} /></Field>
          : measureKind(kind) === "issues" ? <Field label={t("connectors.measure")}><Select value={measure || "done"} onChange={setMeasure} options={ISSUE_MEASURES.map((m) => ({ value: m, label: t(`connectors.measure.${m}`) }))} /></Field>
          : measureKind(kind) === "deals" ? <Field label={t("connectors.measure")}><Select value={measure || "count"} onChange={setMeasure} options={DEAL_MEASURES.map((m) => ({ value: m, label: t(`connectors.measure.${m}`) }))} /></Field> : null}</>}
        <span className="flex justify-end gap-2"><Button onClick={() => setEdit(false)}>{t("common.cancel")}</Button><Button variant="primary" onClick={save}>{t("common.save")}</Button></span>
      </div>}
      {err && <p role="alert" className="m-0 text-sm text-danger-fg">{err}</p>}
    </section>
  );
}
