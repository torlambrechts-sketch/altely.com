"use client";
import { useState } from "react";
import { useApp, useT } from "../Strings";
import { useWrite } from "../useWrite";
import { Button } from "../Button";
import { Modal } from "../Modal";
import { Field, TextArea } from "../Field";
import { ContentBox } from "../ContentBox";
import { EmptyState } from "../EmptyState";
import { ListBox } from "../templates/ListBox";
import type { Column } from "../DataTable";
import { AccuracyScatter } from "../overview/Charts";
import { ScoreChip } from "./Close";
import { saveRetro } from "@/lib/db/retroActions";
import type { RetroRow, AccuracyPoint } from "../home/types";

const tone = (n: number | null) => (n === null ? "ns" : n >= 80 ? "on" : n >= 60 ? "risk" : "off");

/** Close › Team retrospectives: per team the three answers, mid-cycle confidence, final score and confidence accuracy; leads write theirs. */
export function RetroList({ rows, periodId }: { rows: RetroRow[]; periodId: string }) {
  const t = useT();
  const [editing, setEditing] = useState<string | null>(null);
  const columns: Column<RetroRow>[] = [
    { key: "team", header: t("retro.col.team"), sort: (r) => r.name, cell: (r) => <span className="flex flex-col py-1"><b className="text-sm text-fg">{r.name}</b><span className="text-xs text-fg-muted">{t(r.krs === 1 ? "retro.krs1" : "retro.krsN", { n: r.krs })}</span></span> },
    { key: "mid", header: t("retro.col.mid"), align: "right", sort: (r) => r.midConfidence ?? -1, cell: (r) => <span className="text-sm text-fg-2">{r.midConfidence ?? "—"}</span> },
    { key: "score", header: t("retro.col.score"), sort: (r) => r.score ?? -1, cell: (r) => <ScoreChip score={r.score} /> },
    { key: "acc", header: t("retro.col.accuracy"), align: "right", sort: (r) => r.accuracy ?? -1, cell: (r) => <b className="text-sm" data-accuracy style={{ color: `var(--st-${tone(r.accuracy)}-tx)` }}>{r.accuracy === null ? "—" : `${r.accuracy}%`}</b> },
    { key: "retro", header: t("retro.col.retro"), cell: (r) => r.retro ? <span className="flex max-w-80 flex-col gap-1 py-1 text-sm text-fg-2" data-retro>
        <span className="truncate" title={r.retro.worked}><b className="text-fg">{t("retro.short.worked")}</b> {r.retro.worked || "—"}</span>
        <span className="truncate" title={r.retro.notWorked}><b className="text-fg">{t("retro.short.notWorked")}</b> {r.retro.notWorked || "—"}</span>
        <span className="truncate" title={r.retro.change}><b className="text-fg">{t("retro.short.change")}</b> {r.retro.change || "—"}</span>
      </span> : <span className="text-sm text-fg-muted">{t("retro.none")}</span> },
    { key: "act", header: "", align: "right", cell: (r) => r.canWrite ? <Button size="sm" variant="outline" onClick={() => setEditing(r.unitId)} aria-label={`${t(r.retro ? "retro.edit" : "retro.write")}: ${r.name}`}>{t(r.retro ? "retro.edit" : "retro.write")}</Button> : null },
  ];
  const row = rows.find((r) => r.unitId === editing);
  if (!rows.length) return <ContentBox boxKey="execution.retro" title={t("retro.box")}><EmptyState title={t("retro.empty")} /></ContentBox>;
  return (
    <ListBox<RetroRow> boxKey="execution.retro" title={t("retro.box")} sub={t("retro.done", { n: rows.filter((r) => r.retro?.done).length, all: rows.length })}
      rows={rows} rowKey={(r) => r.unitId} columns={columns} opens={() => false} bare search={{ placeholder: t("retro.search"), text: (r) => r.name }}>
      {row && <RetroForm key={row.unitId} row={row} periodId={periodId} onClose={() => setEditing(null)} />}
    </ListBox>
  );
}

function RetroForm({ row, periodId, onClose }: { row: RetroRow; periodId: string; onClose: () => void }) {
  const t = useT();
  const { slug } = useApp();
  const { run } = useWrite();
  const [v, setV] = useState({ worked: row.retro?.worked ?? "", notWorked: row.retro?.notWorked ?? "", change: row.retro?.change ?? "" });
  const set = (k: keyof typeof v) => (e: React.ChangeEvent<HTMLTextAreaElement>) => setV({ ...v, [k]: e.target.value });
  return (
    <Modal open onOpenChange={(o) => !o && onClose()} title={t("retro.formTitle", { team: row.name })}>
      <form className="flex flex-col gap-4" data-retro-form onSubmit={async (e) => { e.preventDefault(); const r = await run(() => saveRetro(slug, periodId, row.unitId, v)); if (r.ok) onClose(); }}>
        <p className="m-0 text-sm text-fg-2">{t("retro.formHelp", { acc: row.accuracy === null ? "—" : `${row.accuracy}%` })}</p>
        <Field label={t("retro.q.worked")}><TextArea maxLength={1000} value={v.worked} onChange={set("worked")} /></Field>
        <Field label={t("retro.q.notWorked")}><TextArea maxLength={1000} value={v.notWorked} onChange={set("notWorked")} /></Field>
        <Field label={t("retro.q.change")}><TextArea maxLength={1000} value={v.change} onChange={set("change")} /></Field>
        <div className="flex justify-end gap-2"><Button type="button" onClick={onClose}>{t("common.cancel")}</Button><Button type="submit" variant="primary">{t("retro.save")}</Button></div>
      </form>
    </Modal>
  );
}

/** Close › Confidence accuracy: the scatter of mid-cycle confidence against final score, with the overall accuracy. */
export function AccuracyBox({ points, accuracy }: { points: AccuracyPoint[]; accuracy: number | null }) {
  const t = useT();
  return (
    <ContentBox boxKey="execution.accuracy" title={t("retro.accuracy")} sub={accuracy === null ? t("retro.accuracyHelp") : t("retro.accuracySub", { n: accuracy })}>
      {points.length ? <div className="p-6"><AccuracyScatter label={t("retro.accuracy")} points={points} /></div> : <EmptyState title={t("retro.noPoints")} />}
    </ContentBox>
  );
}
