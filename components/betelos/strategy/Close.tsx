"use client";
import { useMemo, useState } from "react";
import { useApp, useT } from "../Strings";
import { useWrite } from "../useWrite";
import { ListBox, type ListFilter } from "../templates/ListBox";
import type { Column } from "../DataTable";
import { Modal } from "../Modal";
import { Button } from "../Button";
import { Field, Select, TextInput } from "../Field";
import { ContentBox } from "../ContentBox";
import { EmptyState } from "../EmptyState";
import { PageToolbar } from "../PageToolbar";
import { gradeObjective } from "@/lib/db/okrEditActions";
import type { KrRow, ObjectiveRow } from "../home/types";

const tone = (s: number) => (s < 0.35 ? "off" : s < 0.65 ? "risk" : "on");

/** A score as a coloured chip: 0.0–0.3 red, 0.4–0.6 amber, 0.7–1.0 green. */
export function ScoreChip({ score }: { score: number | null | undefined }) {
  if (score === null || score === undefined) return <span className="text-fg-muted">—</span>;
  const x = tone(score);
  return <span className="whitespace-nowrap rounded-full px-2 text-xs font-bold" style={{ background: `var(--st-${x}-bg)`, color: `var(--st-${x}-tx)` }}>{score.toFixed(1)}</span>;
}

function GradeForm({ obj, krs, nextLabel, onClose }: { obj: ObjectiveRow; krs: KrRow[]; nextLabel: string | null; onClose: () => void }) {
  const t = useT();
  const { slug } = useApp();
  const { run } = useWrite();
  const [scores, setScores] = useState<Record<string, string>>(Object.fromEntries(krs.map((k) => [k.id, (k.score ?? 0).toFixed(1)])));
  const [reasons, setReasons] = useState<Record<string, string>>(Object.fromEntries(krs.map((k) => [k.id, k.scoreReason ?? ""])));
  const [decision, setDecision] = useState<string>(obj.decision ?? "");
  const [learning, setLearning] = useState(obj.learning ?? "");
  const [worked, setWorked] = useState(obj.worked ?? ""); const [notWorked, setNotWorked] = useState(obj.notWorked ?? "");
  const [error, setError] = useState<string | null>(null);
  const adjusted = (k: KrRow) => Math.abs(Number(scores[k.id]) - (k.scoreCalc ?? 0)) > 0.001;
  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!decision) { setError(t("grade.pick")); return; }
    const missing = krs.find((k) => adjusted(k) && (reasons[k.id] ?? "").trim().length < 3);
    if (missing) { setError(t("grade.err.reason", { title: missing.title })); return; }
    const r = await run(() => gradeObjective(slug, obj.id, { decision: decision as "done" | "carry" | "drop", learning, worked, notWorked, krs: krs.map((k) => ({ id: k.id, score: Number(scores[k.id]), reason: reasons[k.id] ?? "" })) }));
    if (r.ok) onClose(); else setError(r.message);
  };
  return (
    <Modal open onOpenChange={(o) => !o && onClose()} title={t("grade.title", { title: obj.title })}>
      <form onSubmit={save} className="flex flex-col gap-4" data-grade-form>
        <ul className="m-0 flex list-none flex-col gap-3 p-0">
          {krs.map((k) => (
            <li key={k.id} className="flex flex-col gap-2 rounded-box border border-line p-3" data-grade-kr={k.title}>
              <div className="flex items-baseline justify-between gap-3">
                <b className="text-sm text-fg">{k.title}</b>
                <span className="text-xs text-fg-muted">{t("grade.final", { value: k.valueShort ?? k.valueText })} · {t("grade.calc", { score: (k.scoreCalc ?? 0).toFixed(1) })}</span>
              </div>
              <div className="grid grid-cols-3 gap-3">
                <Field label={`${t("grade.score")}: ${k.title}`}><TextInput type="number" min={0} max={1} step={0.1} value={scores[k.id]} onChange={(e) => { setScores({ ...scores, [k.id]: e.target.value }); setError(null); }} /></Field>
                {adjusted(k) && <div className="col-span-2"><Field label={t("grade.reason")}><TextInput maxLength={200} value={reasons[k.id]} onChange={(e) => { setReasons({ ...reasons, [k.id]: e.target.value }); setError(null); }} /></Field></div>}
              </div>
            </li>
          ))}
        </ul>
        <Field label={t("grade.decision")}><Select value={decision} onChange={(v) => { setDecision(v); setError(null); }} placeholder={t("grade.pick")} options={(["done", "carry", "drop"] as const).map((d) => ({ value: d, label: t(`grade.decision.${d}`) }))} /></Field>
        {decision === "carry" && <p className="m-0 text-sm text-fg-2">{nextLabel && !obj.carriedTo ? t("grade.carryNote", { label: nextLabel }) : obj.carriedTo ? t("carry.carriedTo", { label: obj.carriedTo }) : t("grade.noNext")}</p>}
        <Field label={t("grade.worked")}><TextInput maxLength={200} value={worked} onChange={(e) => setWorked(e.target.value)} /></Field>
        <Field label={t("grade.notWorked")}><TextInput maxLength={200} value={notWorked} onChange={(e) => setNotWorked(e.target.value)} /></Field>
        <Field label={t("grade.learning")}><TextInput maxLength={200} value={learning} onChange={(e) => setLearning(e.target.value)} /></Field>
        {error && <p role="alert" className="m-0 text-sm text-danger-fg">{error}</p>}
        <div className="flex justify-end gap-2">
          <Button type="button" onClick={onClose}>{t("common.cancel")}</Button>
          <Button type="submit" variant="primary">{t("grade.save")}</Button>
        </div>
      </form>
    </Modal>
  );
}

/** Execution › Close: the period's objectives with score, decision and learning; Grade opens the form. Rows open the objective. */
export function CloseList({ objectives, krs, nextLabel, toolbar }: { toolbar?: React.ReactNode; objectives: ObjectiveRow[]; krs: KrRow[]; nextLabel: string | null }) {
  const t = useT();
  const [grading, setGrading] = useState<string | null>(null);
  const byId = useMemo(() => new Map(krs.map((k) => [k.id, k])), [krs]);
  const columns: Column<ObjectiveRow>[] = [
    { key: "obj", header: t("grade.col.objective"), cell: (o) => <span className="flex flex-col py-1"><b className="text-fg">{o.title}</b><span className="text-xs text-fg-muted">{o.unitName}</span></span> },
    { key: "score", header: t("grade.col.score"), cell: (o) => <ScoreChip score={o.score} />, sort: (o) => o.score ?? -1 },
    { key: "krs", header: t("grade.col.krs"), cell: (o) => <span className="flex flex-wrap gap-1">{o.krIds.map((id) => byId.get(id)).filter((k): k is KrRow => !!k).map((k) => <span key={k.id} title={k.title}><ScoreChip score={k.score} /></span>)}</span> },
    { key: "decision", header: t("grade.col.decision"), cell: (o) => o.decision ? <b className="text-sm text-fg">{t(`grade.decision.${o.decision}`)}</b> : <span className="text-sm text-fg-muted">{t("grade.notGraded")}</span> },
    { key: "learning", header: t("grade.col.learning"), cell: (o) => <span className="block max-w-64 truncate text-sm text-fg-2" title={o.learning || undefined}>{o.learning || "—"}</span> },
    { key: "act", header: "", align: "right", cell: (o) => o.canGrade ? <Button size="sm" variant="outline" onClick={() => setGrading(o.id)} aria-label={`${t(o.decision ? "grade.edit" : "grade.action")}: ${o.title}`}>{t(o.decision ? "grade.edit" : "grade.action")}</Button> : null },
  ];
  const filters: ListFilter<ObjectiveRow>[] = [{ key: "graded", label: t("grade.filter.graded"), options: [{ value: "yes", label: t("grade.filter.yes") }, { value: "no", label: t("grade.filter.no") }], test: (o, v) => (v === "yes") === !!o.decision }];
  const g = objectives.find((o) => o.id === grading);
  if (!objectives.length) return <>{toolbar && <PageToolbar>{toolbar}</PageToolbar>}<ContentBox boxKey="execution.close" title={t("grade.box")}><EmptyState title={t("grade.empty")} /></ContentBox></>;
  const done = objectives.filter((o) => o.decision).length;
  return (
    <ListBox<ObjectiveRow> boxKey="execution.close" title={t("grade.box")} sub={`${done} / ${objectives.length}`}
      rows={objectives} rowKey={(o) => o.id} columns={columns} kind="obj" toolbar={toolbar}
      search={{ placeholder: t("grade.search"), text: (o) => `${o.title} ${o.unitName ?? ""}` }} filters={filters}>
      {g && <GradeForm key={g.id} obj={g} krs={g.krIds.map((id) => byId.get(id)).filter((k): k is KrRow => !!k)} nextLabel={nextLabel} onClose={() => setGrading(null)} />}
    </ListBox>
  );
}
