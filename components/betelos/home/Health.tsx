"use client";
import { useState } from "react";
import { useApp, useT } from "../Strings";
import { useWrite } from "../useWrite";
import { Button } from "../Button";
import { Modal, ConfirmDelete } from "../Modal";
import { Field, Select, TextInput } from "../Field";
import { Icon } from "../Icon";
import { StatusPill } from "../StatusPill";
import { PersonAvatar } from "../PersonAvatar";
import { ContentBox } from "../ContentBox";
import { EmptyState } from "../EmptyState";
import { ListBox } from "../templates/ListBox";
import type { Column } from "../DataTable";
import { addHealthMetric, checkInHealth, deleteHealthMetric } from "@/lib/db/healthActions";
import type { HealthRow } from "./types";

const ST = { green: "on", amber: "risk", red: "off" } as const;
const PILL = { green: "on_track", amber: "at_risk", red: "off_track" } as const;

/** Home › My team › Health metrics (F16): what must not break, with thresholds, this week's value, the last 4 weeks and a red-for-2-weeks hint. */
export function HealthPanel({ rows, canAdd, unitId }: { rows: HealthRow[]; canAdd: boolean; unitId: string }) {
  const t = useT();
  const { slug } = useApp();
  const { run } = useWrite();
  const [adding, setAdding] = useState(false);
  const [checking, setChecking] = useState<HealthRow | null>(null);
  const [deleting, setDeleting] = useState<HealthRow | null>(null);
  const add = canAdd ? <Button onClick={() => setAdding(true)}>{t("health.add")}</Button> : undefined;
  const columns: Column<HealthRow>[] = [
    { key: "title", header: t("health.col.metric"), sort: (r) => r.title, cell: (r) => <span className="flex flex-col py-1"><span className="text-sm text-fg">{r.title}</span><span className="text-xs text-fg-muted">{r.rule}</span>
      {r.redHint && <span className="text-xs font-semibold text-danger-fg" data-red-hint>{t("health.redHint")}</span>}</span> },
    { key: "owner", header: t("okr.owner"), cell: (r) => (r.owner ? <span className="flex items-center gap-2 text-sm text-fg-2"><PersonAvatar initials={r.owner.initials} color={r.owner.color} size={24} />{r.owner.name}</span> : null) },
    { key: "now", header: t("health.col.now"), cell: (r) => r.tone ? <span className="flex items-center gap-2" data-health={r.tone}><b className="text-sm text-fg">{r.valueText}</b><StatusPill status={PILL[r.tone]} label={t(`health.tone.${r.tone}`)} /></span> : <span className="text-sm text-fg-muted">—</span> },
    { key: "weeks", header: t("health.col.weeks"), cell: (r) => <span className="flex items-center gap-1" data-health-weeks>
      {r.weeks.map((w) => <span key={w.label} title={`${w.label}: ${w.value ?? "—"}`} className="min-w-12 rounded-control px-1 py-1 text-center text-xs font-semibold" style={{ background: `var(--st-${w.tone ? ST[w.tone] : "ns"}-bg)`, color: `var(--st-${w.tone ? ST[w.tone] : "ns"}-tx)` }}>{w.value ?? "—"}</span>)}
      <span className="ml-1 flex items-center gap-1 text-xs text-fg-2" data-trend={r.trend}><Icon name={r.trend === "flat" ? "arrow-right" : r.trend === "better" ? "arrow-up" : "arrow-down"} size={14} />{t(`health.trend.${r.trend}`)}</span>
    </span> },
    { key: "act", header: "", align: "right", cell: (r) => <span className="flex justify-end gap-2">
      {r.canManage && <Button size="sm" variant="ghost" aria-label={`${t("common.delete")}: ${r.title}`} onClick={() => setDeleting(r)}>{t("common.delete")}</Button>}
      {r.canCheckIn && <Button size="sm" variant="outline" aria-label={`${t(r.checkedThisWeek ? "health.update" : "checkin.open")}: ${r.title}`} onClick={() => setChecking(r)}>{t(r.checkedThisWeek ? "health.update" : "checkin.open")}</Button>}
    </span> },
  ];
  return <>
    {rows.length ? <ListBox<HealthRow> boxKey="home.team.health" title={t("health.box")} sub={t("health.sub")} rows={rows} rowKey={(r) => r.id} columns={columns} opens={() => false} action={add}
      search={{ placeholder: t("health.search"), text: (r) => r.title }} />
      : <ContentBox boxKey="home.team.health" title={t("health.box")} sub={t("health.sub")} actions={add}><EmptyState title={t("health.empty")} /></ContentBox>}
    {adding && <MetricForm unitId={unitId} onClose={() => setAdding(false)} />}
    {checking && <HealthCheckIn row={checking} onClose={() => setChecking(null)} />}
    {deleting && <ConfirmDelete open onOpenChange={(o) => !o && setDeleting(null)} title={t("health.deleteTitle", { title: deleting.title })} body={t("health.deleteBody")}
      onConfirm={async () => { const r = await run(() => deleteHealthMetric(slug, deleting.id)); if (r.ok) setDeleting(null); }} />}
  </>;
}

function MetricForm({ unitId, onClose }: { unitId: string; onClose: () => void }) {
  const t = useT();
  const { slug, people = [] } = useApp();
  const { run } = useWrite();
  const [v, setV] = useState({ title: "", ownerId: "", better: "above", green: "", red: "", suffix: "" });
  const [error, setError] = useState<string | null>(null);
  const set = (k: keyof typeof v) => (x: string) => { setV({ ...v, [k]: x }); setError(null); };
  return (
    <Modal open onOpenChange={(o) => !o && onClose()} title={t("health.add")}>
      <form className="flex flex-col gap-4" data-health-form onSubmit={async (e) => { e.preventDefault();
        const r = await run(() => addHealthMetric(slug, unitId, { title: v.title, ownerId: v.ownerId || null, better: v.better as "above" | "below", green: Number(v.green.replace(",", ".")), red: Number(v.red.replace(",", ".")), suffix: v.suffix }));
        if (r.ok) onClose(); else setError(r.message); }}>
        <Field label={t("health.title")}><TextInput required maxLength={80} value={v.title} onChange={(e) => set("title")(e.target.value)} /></Field>
        <Field label={t("okr.owner")}><Select value={v.ownerId} onChange={set("ownerId")} placeholder={t("common.none")} options={people.map((p) => ({ value: p.id, label: p.name }))} /></Field>
        <Field label={t("health.better")}><Select value={v.better} onChange={set("better")} options={[{ value: "above", label: t("health.better.above") }, { value: "below", label: t("health.better.below") }]} /></Field>
        <div className="grid grid-cols-3 gap-3">
          <Field label={t("health.green")}><TextInput required inputMode="decimal" value={v.green} onChange={(e) => set("green")(e.target.value)} /></Field>
          <Field label={t("health.red")}><TextInput required inputMode="decimal" value={v.red} onChange={(e) => set("red")(e.target.value)} /></Field>
          <Field label={t("health.suffix")}><TextInput maxLength={8} value={v.suffix} onChange={(e) => set("suffix")(e.target.value)} /></Field>
        </div>
        {error && <p role="alert" className="m-0 text-sm text-danger-fg">{error}</p>}
        <div className="flex justify-end gap-2"><Button type="button" onClick={onClose}>{t("common.cancel")}</Button><Button type="submit" variant="primary">{t("health.create")}</Button></div>
      </form>
    </Modal>
  );
}

function HealthCheckIn({ row, onClose }: { row: HealthRow; onClose: () => void }) {
  const t = useT();
  const { slug } = useApp();
  const { run } = useWrite();
  const [value, setValue] = useState("");
  return (
    <Modal open onOpenChange={(o) => !o && onClose()} title={t("health.checkTitle", { title: row.title })}>
      <form className="flex flex-col gap-4" data-health-checkin onSubmit={async (e) => { e.preventDefault(); const r = await run(() => checkInHealth(slug, row.id, Number(value.replace(",", ".")))); if (r.ok) onClose(); }}>
        <p className="m-0 text-sm text-fg-2">{row.rule}</p>
        <Field label={t("health.value")}><TextInput required inputMode="decimal" value={value} onChange={(e) => setValue(e.target.value)} /></Field>
        <div className="flex justify-end gap-2"><Button type="button" onClick={onClose}>{t("common.cancel")}</Button><Button type="submit" variant="primary">{t("health.save")}</Button></div>
      </form>
    </Modal>
  );
}
