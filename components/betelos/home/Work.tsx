"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { href } from "../nav";
import { useApp, useT } from "../Strings";
import { useWrite } from "../useWrite";
import { Button } from "../Button";
import { Select } from "../Field";
import { StatusPill } from "../StatusPill";
import { Discussion } from "./Discussion";
import { InitiativeForm, INIT_PILL, taskSummary } from "../strategy/Initiatives";
import { TaskList } from "../TaskList";
import { krWork, linkInitiative, unlinkInitiative } from "@/lib/db/initiativeActions";
import type { KrRow } from "./types";

type W = Awaited<ReturnType<typeof krWork>>;

/** The key result's Work (F4): linked initiatives with status and tasks, "Work done, outcome not moving", blocked count, Add work and their threads. */
/** A key result's linked work (F4). `compact` (Overview tab) lists it read-only: title, status and tasks. */
export function KrWork({ kr, compact = false }: { kr: KrRow; compact?: boolean }) {
  const t = useT();
  const { slug } = useApp();
  const { run } = useWrite();
  const [d, setD] = useState<W | null>(null);
  const [pick, setPick] = useState(""); const [adding, setAdding] = useState(false); const [creating, setCreating] = useState(false);
  const load = () => krWork(slug, kr.id, kr.progress).then(setD);
  useEffect(() => { setD(null); setAdding(false); load(); }, [kr.id]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { const on = () => { load(); }; window.addEventListener("bt-write", on); return () => window.removeEventListener("bt-write", on); }, [kr.id]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!d || (!d.rows.length && !d.canEdit && !d.tasks.length && !d.canAddTask)) return null;
  // AC68: task completion beside the key result; task progress never moves it.
  const completion = d.completion.all ? <span className="text-xs text-fg-muted" data-task-completion title={t("task.completionNote")}>{t("task.completion", { done: d.completion.done, all: d.completion.all })}</span> : null;
  if (compact) return d.rows.length || d.tasks.length ? (
    <section className="flex flex-col gap-1" data-kr-work-summary>
      <h3 className="m-0 flex items-baseline gap-3 text-xs font-extrabold uppercase tracking-caps text-fg-muted">{t("init.workN", { n: d.rows.length })}{completion}</h3>
      <ul className="m-0 flex list-none flex-col p-0">{d.rows.map((r) => (
        <li key={r.id} className="flex items-center gap-3 border-b border-line-subtle py-3 text-sm last:border-0">
          <Link prefetch={false} href={href(slug, `strategy?tab=initiatives&open=init:${r.id}`, null)} className="min-w-0 flex-1 truncate font-semibold text-fg underline-offset-2 hover:underline">{r.title}</Link>
          <StatusPill status={INIT_PILL[r.status]} label={t(`init.status.${r.status}`)} />
          <span className="text-xs text-fg-muted">{taskSummary(t, r)}</span>
        </li>))}</ul>
    </section>) : null;
  const link = async () => { if (!pick) return; const r = await run(() => linkInitiative(slug, kr.id, pick)); if (r.ok) { setPick(""); setAdding(false); } };
  return (
    <section className="flex flex-col gap-2" data-kr-work>
      <div className="flex items-center gap-3">
        <h3 className="m-0 flex-1 text-base font-bold text-fg">{t("init.work")}</h3>
        {d.notMoving && <span data-not-moving><StatusPill status="at_risk" label={t("init.notMoving")} /></span>}
        {d.blocked > 0 && <StatusPill status="off_track" label={t("init.blockedN", { n: d.blocked })} />}
        {d.done !== null && <span className="text-xs text-fg-muted" data-work-done>{t("init.doneOf", { n: d.done })}</span>}
        {completion}
      </div>
      {d.rows.length ? <ul className="m-0 flex list-none flex-col gap-2 p-0">{d.rows.map((r) => (
        <li key={r.id} className="flex flex-col gap-2 rounded-box bg-page p-3" data-work-item>
          <span className="flex items-center gap-3 text-sm">
            <span className="flex min-w-0 flex-1 flex-col gap-1">
              <Link prefetch={false} href={href(slug, `strategy?tab=initiatives&open=init:${r.id}`, null)} className="font-semibold text-fg underline-offset-2 hover:underline">{r.title}</Link>
              <span className="text-xs text-fg-muted" data-init-counts>{taskSummary(t, r)}{r.milestone ? ` · ${r.milestone}` : ""}</span>
            </span>
            <StatusPill status={INIT_PILL[r.status]} label={t(`init.status.${r.status}`)} />
            {d.canEdit && <Button variant="ghost" onClick={() => run(() => unlinkInitiative(slug, kr.id, r.id))}>{t("init.unlink")}</Button>}
          </span>
          {(d.threads[r.id] ?? []).length > 0 && <Discussion on="initiative" entityId={r.id} threads={d.threads[r.id] ?? []} title={false} />}
        </li>))}</ul>
        : <p className="m-0 text-sm text-fg-muted">{t("init.noWork")}</p>}
      {d.canEdit && !adding && <span className="flex gap-2"><Button onClick={() => setAdding(true)}>{t("init.addWork")}</Button><Button variant="ghost" onClick={() => setCreating(true)}>{t("init.createWork")}</Button></span>}
      {adding && <div className="flex items-center gap-2" data-add-work>
        <Select value={pick} onChange={setPick} placeholder={t("init.pick")} options={d.options} />
        <Button variant="primary" onClick={link}>{t("init.link")}</Button><Button onClick={() => setAdding(false)}>{t("common.cancel")}</Button>
      </div>}
      <section className="flex flex-col gap-2 pt-4" data-kr-tasks>
        <h3 className="m-0 text-base font-bold text-fg">{t("task.krTasks")}</h3>
        <TaskList parent={{ keyResultId: kr.id }} tasks={d.tasks} canAdd={d.canAddTask} />
      </section>
      {creating && <InitiativeForm units={[{ value: kr.unitId, label: kr.unitName }]} krId={kr.id} onClose={() => setCreating(false)} />}
    </section>
  );
}
