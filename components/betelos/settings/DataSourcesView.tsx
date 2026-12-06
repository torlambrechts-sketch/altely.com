"use client";
import { useState } from "react";
import { ContentBox } from "../ContentBox";
import { FilterBar } from "../FilterBar";
import { DataTable } from "../DataTable";
import { CardGrid, CardKicker, CardTitle, CardText, CardFooter } from "../CardGrid";
import { StatusPill } from "../StatusPill";
import { Button } from "../Button";
import { Modal, ConfirmDelete } from "../Modal";
import { Field, Select, TextInput } from "../Field";
import { useApp, useT } from "../Strings";
import { useWrite } from "../useWrite";
import { addDataSource, reconnectDataSource, deleteDataSource, setKpiSource } from "@/lib/db/settingsActions";
import { DATA_SOURCE_TYPES } from "@/lib/domain/enums";

type Source = { id: string; name: string; type: string; detail: string; status: "connected" | "attention"; sync: string; lastSync: string; error: string; kpis: number };
type Kpi = { id: string; name: string; sourceId: string | null; field: string; aggregate: string };

/** Settings › Integrations: KPI data sources and which KPI reads from which source. */
export function DataSourcesView({ sources, kpis, canManage }: { sources: Source[]; kpis: Kpi[]; canManage: boolean }) {
  const t = useT();
  const { slug } = useApp();
  const { run } = useWrite();
  const [q, setQ] = useState("");
  const [add, setAdd] = useState<{ name: string; type: string; detail: string } | null>(null);
  const [del, setDel] = useState<Source | null>(null);
  const list = sources.filter((s) => !q || `${s.name} ${s.detail}`.toLowerCase().includes(q.toLowerCase()));
  const ok = sources.filter((s) => s.status === "connected").length;
  return (
    <>
      <ContentBox boxKey="data-sources" title={t("ds.box")} sub={t("ds.sub", { n: sources.length, ok })}
        bar={<FilterBar filterSetId="data-sources" placeholder={t("ds.search")} q={q} onQ={setQ} count={t("plan.items", { n: list.length })} action={canManage ? <Button variant="primary" onClick={() => setAdd({ name: "", type: "sql", detail: "" })}>{t("ds.add")}</Button> : undefined} />}>
        <CardGrid label={t("ds.box")} cards={list} cardKey={(s) => s.id} dataAttr={(s) => s.name} renderCard={(s) => <>
          <CardKicker right={<StatusPill status={s.status === "connected" ? "on_track" : "at_risk"} label={t(`ds.status.${s.status}`)} />}>{t(`ds.type.${s.type}`)}</CardKicker>
          <CardTitle>{s.name}</CardTitle>
          <CardText>{s.detail}</CardText>
          {s.error && <p role="alert" className="m-0 text-[13.5px]" style={{ color: "var(--st-risk-tx)" }}>{s.error}</p>}
          <span className="text-[13.5px] text-t2">{t("ds.sync", { sync: s.sync, last: s.lastSync })} · {t("ds.kpis", { n: s.kpis })}</span>
          {canManage && <CardFooter>{s.status !== "connected" && <Button variant="primary" onClick={() => run(() => reconnectDataSource(slug, s.id))}>{t("ds.reconnect")}</Button>}<Button onClick={() => setDel(s)}>{t("common.delete")}</Button></CardFooter>}
        </>} />
      </ContentBox>
      <ContentBox boxKey="kpi-sources" title={t("ds.kpiBox")} sub={t("plan.items", { n: kpis.length })}>
        <DataTable label={t("ds.kpiBox")} rows={kpis} rowKey={(k) => k.id} columns={[
          { key: "n", header: t("ds.kpi"), cell: (k) => <b className="font-semibold">{k.name}</b> },
          { key: "s", header: t("ds.source"), cell: (k) => canManage
            ? <Select aria-label={`${t("ds.source")} ${k.name}`} options={sources.map((s) => ({ value: s.id, label: s.name }))} placeholder={t("ds.manual")} value={k.sourceId ?? ""} onChange={(v) => run(() => setKpiSource(slug, k.id, v || null))} />
            : sources.find((s) => s.id === k.sourceId)?.name ?? t("ds.manual") },
          { key: "f", header: t("ds.field"), cell: (k) => <span className="text-[13.5px] text-t2">{k.field || "—"}{k.aggregate ? ` · ${k.aggregate}` : ""}</span> },
        ]} />
      </ContentBox>
      {add && (
        <Modal open onOpenChange={(o) => !o && setAdd(null)} title={t("ds.addTitle")} actions={<><Button onClick={() => setAdd(null)}>{t("common.cancel")}</Button><Button variant="primary" onClick={async () => { const r = await run(() => addDataSource(slug, add as never)); if (r.ok) setAdd(null); }}>{t("common.save")}</Button></>}>
          <Field label={t("plan.f.name")}><TextInput autoFocus value={add.name} onChange={(e) => setAdd({ ...add, name: e.target.value })} /></Field>
          <Field label={t("ds.typeLabel")}><Select options={DATA_SOURCE_TYPES.map((x) => ({ value: x, label: t(`ds.type.${x}`) }))} value={add.type} onChange={(v) => setAdd({ ...add, type: v })} /></Field>
          <Field label={t("ds.detail")}><TextInput value={add.detail} onChange={(e) => setAdd({ ...add, detail: e.target.value })} /></Field>
          <p className="m-0 text-[13.5px] text-mut">{t("ds.noSecrets")}</p>
        </Modal>
      )}
      {del && <ConfirmDelete open onOpenChange={(o) => !o && setDel(null)} title={t("ds.delete")} body={del.name} onConfirm={async () => { await run(() => deleteDataSource(slug, del.id)); setDel(null); }} />}
    </>
  );
}
