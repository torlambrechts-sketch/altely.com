"use client";
import { useMemo, useState } from "react";
import { ContentBox } from "../ContentBox";
import { FilterBar, type FilterValues } from "../FilterBar";
import { ViewSwitch } from "../ViewSwitch";
import { DataTable } from "../DataTable";
import { StatusPill } from "../StatusPill";
import { ProgressBar } from "../ProgressBar";
import { PersonAvatar } from "../PersonAvatar";
import { Button } from "../Button";
import { Modal } from "../Modal";
import { Field, Select, TextInput } from "../Field";
import { useApp, useT } from "../Strings";
import { useWrite } from "../useWrite";
import { checkInKeyResult } from "@/lib/db/strategyActions";
import { STATUSES, type Status } from "@/lib/domain/enums";

export type CheckInRow = { id: string; name: string; objective: string; ownerId: string | null; status: Status; progress: number; current: number; target: number; unitLabel: string; lastAt: number | null; lastNote: string; due: boolean };

/** Check-ins: Needs attention (due, off track, at risk) or All, with a check-in form per key result. */
export function CheckInsView({ rows, people, canEdit }: { rows: CheckInRow[]; people: Record<string, { name: string; initials: string; color: string }>; canEdit: boolean }) {
  const t = useT();
  const { slug } = useApp();
  const { run } = useWrite();
  const [mode, setMode] = useState("attention");
  const [q, setQ] = useState("");
  const [f, setF] = useState<FilterValues>({});
  const [ck, setCk] = useState<{ row: CheckInRow; current: string; status: string; note: string } | null>(null);
  const list = useMemo(() => rows.filter((r) =>
    (mode === "all" || r.due || r.status === "off_track" || r.status === "at_risk") &&
    (!q || `${r.name} ${r.objective}`.toLowerCase().includes(q.toLowerCase())) && (!f.owner || r.ownerId === f.owner) && (!f.status || r.status === f.status)), [rows, mode, q, f]);
  const fmt = (r: CheckInRow, n: number) => `${n}${r.unitLabel === "%" ? " %" : r.unitLabel ? ` ${r.unitLabel}` : ""}`;
  return (
    <ContentBox boxKey="check-ins" title={t("ck.box")} sub={t(`ck.mode.${mode}`)}
      actions={<ViewSwitch label={t("ck.box")} options={[{ value: "attention", label: t("ck.mode.attention") }, { value: "all", label: t("ck.mode.all") }]} value={mode} onChange={setMode} />}
      bar={<FilterBar filterSetId="check-ins" placeholder={t("ck.search")} q={q} onQ={setQ} values={f} onValues={setF} count={t("plan.items", { n: list.length })}
        filters={[{ key: "owner", label: t("plan.f.owner"), options: Object.entries(people).map(([value, p]) => ({ value, label: p.name })) }, { key: "status", label: t("plan.f.status"), options: STATUSES.map((s) => ({ value: s, label: t(`status.${s}`) })) }]} />}>
      <DataTable label={t("ck.box")} rows={list} rowKey={(r) => r.id} columns={[
        { key: "kr", header: t("plan.type.key_result"), sort: (r) => r.name, cell: (r) => <span className="flex flex-col"><b className="font-semibold">{r.name}</b><span className="text-[13px] text-mut">{r.objective}</span></span> },
        { key: "owner", header: t("plan.col.owner"), cell: (r) => { const p = r.ownerId ? people[r.ownerId] : null; return p ? <span className="flex items-center gap-2"><PersonAvatar initials={p.initials} color={p.color} size={22} />{p.name}</span> : "—"; } },
        { key: "value", header: t("ck.value"), cell: (r) => `${fmt(r, r.current)} / ${fmt(r, r.target)}` },
        { key: "progress", header: t("plan.col.progress"), sort: (r) => r.progress, cell: (r) => <span className="flex items-center gap-2"><ProgressBar value={r.progress} status={r.status} width={90} /><b className="text-navy">{r.progress} %</b></span> },
        { key: "status", header: t("plan.col.status"), cell: (r) => <StatusPill status={r.status} dot label={t(`status.${r.status}`)} /> },
        { key: "last", header: t("ck.last"), sort: (r) => r.lastAt ?? 0, cell: (r) => <span className={r.due ? "font-semibold text-[var(--st-risk-tx)]" : "text-t2"}>{r.lastAt ? new Date(r.lastAt).toLocaleDateString("en-GB", { day: "numeric", month: "short" }) : t("org.never")}{r.due ? ` · ${t("ck.due")}` : ""}</span> },
        ...(canEdit ? [{ key: "x", header: "", cell: (r: CheckInRow) => <Button aria-label={`${t("ck.checkIn")} ${r.name}`} onClick={() => setCk({ row: r, current: String(r.current), status: r.status, note: "" })}>{t("ck.checkIn")}</Button> }] : []),
      ]} />
      {ck && (
        <Modal open onOpenChange={(o) => !o && setCk(null)} title={`${t("ck.checkIn")} · ${ck.row.name}`}
          actions={<><Button onClick={() => setCk(null)}>{t("common.cancel")}</Button><Button variant="primary" onClick={async () => { const r = await run(() => checkInKeyResult(slug, ck.row.id, { current: Number(ck.current), status: ck.status as Status, note: ck.note })); if (r.ok) setCk(null); }}>{t("common.save")}</Button></>}>
          <div className="grid grid-cols-2 gap-4">
            <Field label={t("plan.f.current")}><TextInput type="number" value={ck.current} onChange={(e) => setCk({ ...ck, current: e.target.value })} /></Field>
            <Field label={t("plan.f.status")}><Select options={STATUSES.map((s) => ({ value: s, label: t(`status.${s}`) }))} value={ck.status} onChange={(v) => setCk({ ...ck, status: v })} /></Field>
          </div>
          <Field label={t("ck.note")}><TextInput value={ck.note} onChange={(e) => setCk({ ...ck, note: e.target.value })} /></Field>
        </Modal>
      )}
    </ContentBox>
  );
}
