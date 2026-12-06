"use client";
import { useMemo, useState } from "react";
import Link from "next/link";
import { ContentBox } from "../ContentBox";
import { FilterBar, type FilterValues } from "../FilterBar";
import { ViewSwitch } from "../ViewSwitch";
import { DataTable } from "../DataTable";
import { KanbanBoard } from "../KanbanBoard";
import { StatusPill } from "../StatusPill";
import { StrategyChip } from "../StrategyChip";
import { PersonAvatar } from "../PersonAvatar";
import { Button } from "../Button";
import { IconButton } from "../IconButton";
import { Modal } from "../Modal";
import { Field, Select, TextInput } from "../Field";
import { useApp, useT } from "../Strings";
import { useWrite } from "../useWrite";
import { addAction, setActionStatus, raiseIssue, rankIssue, voteIssue, solveIssue, saveMeetingTemplate, planTask } from "@/lib/db/meetingActions";
import type { Status } from "@/lib/domain/enums";

type People = Record<string, { name: string; initials: string; color: string }>;
const who = (people: People, id: string | null) => { const p = id ? people[id] : null; return p ? <span className="flex items-center gap-2"><PersonAvatar initials={p.initials} color={p.color} size={22} />{p.name}</span> : "—"; };
const dateLabel = (d: string) => new Date(d).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" });
const mStatus = (s: string): Status => (s === "held" ? "completed" : s === "cancelled" ? "off_track" : "not_started");

/** Operating rhythm: meeting templates × the quarter's 13 weeks. */
export function RhythmGrid({ weeks, current, rows }: { weeks: string[]; current: number; rows: { id: string; name: string; cadence: string; cells: { id: string; date: string; status: string }[][] }[] }) {
  const t = useT();
  const { slug } = useApp();
  return (
    <ContentBox boxKey="rhythm" title={t("mtg.rhythm.box")} sub={t("mtg.rhythm.sub", { n: current + 1 })}>
      <div className="overflow-x-auto pt-2">
        <table className="w-full border-collapse text-[13.5px]" aria-label={t("mtg.rhythm.box")}>
          <thead><tr>
            <th className="sticky left-0 w-[220px] border-b border-bd bg-white px-2 py-2 text-left font-semibold text-mut">{t("mtg.meeting")}</th>
            {weeks.map((w, i) => <th key={w} className={`border-b border-bd px-1 py-2 text-center font-semibold ${i === current ? "bg-sel text-navy" : "text-mut"}`}>{t("mtg.week", { n: i + 1 })}<div className="text-[11.5px] font-normal">{new Date(w).toLocaleDateString("en-GB", { day: "numeric", month: "short" })}</div></th>)}
          </tr></thead>
          <tbody>{rows.map((r) => (
            <tr key={r.id} data-row={r.name} className="border-b border-bd-2">
              <td className="sticky left-0 bg-white px-2 py-2"><b className="font-semibold">{r.name}</b><div className="text-[12.5px] text-mut">{r.cadence}</div></td>
              {r.cells.map((c, i) => (
                <td key={i} className={`px-1 py-1.5 text-center ${i === current ? "bg-sel/40" : ""}`}>
                  {c.map((m) => <Link key={m.id} href={`/${slug}/meetings/${m.id}`} aria-label={`${r.name} ${dateLabel(m.date)}`} className="mx-auto mb-0.5 block w-fit rounded px-1.5 py-0.5 text-[12px] font-semibold hover:ring-2 hover:ring-navy"
                    style={{ background: `var(--st-${m.status === "held" ? "done" : "ns"}-bg)`, color: `var(--st-${m.status === "held" ? "done" : "ns"}-tx)` }}>{new Date(m.date).getDate()}</Link>)}
                </td>
              ))}
            </tr>
          ))}</tbody>
        </table>
      </div>
    </ContentBox>
  );
}

export type MeetingRow = { id: string; name: string; date: string; time: string; minutes: number; chairId: string | null; status: string; template: string };

/** Meetings: List or Calendar (month grid). */
export function MeetingsView({ rows, people, month }: { rows: MeetingRow[]; people: People; month: string }) {
  const t = useT();
  const { slug } = useApp();
  const [view, setView] = useState("list");
  const [q, setQ] = useState("");
  const [f, setF] = useState<FilterValues>({});
  const [m, setM] = useState(month);
  const list = rows.filter((r) => (!q || r.name.toLowerCase().includes(q.toLowerCase())) && (!f.template || r.template === f.template) && (!f.status || r.status === f.status));
  const first = new Date(`${m}-01`);
  const lead = (first.getDay() + 6) % 7;
  const days = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
  const shift = (n: number) => { const d = new Date(first.getFullYear(), first.getMonth() + n, 1); setM(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`); };
  return (
    <ContentBox boxKey="meetings" title={t("mtg.box")} sub={t("plan.items", { n: list.length })}
      actions={<ViewSwitch label={t("mtg.box")} options={[{ value: "list", label: t("inbox.list") }, { value: "calendar", label: t("mtg.calendar") }]} value={view} onChange={setView} />}
      bar={<FilterBar filterSetId="meetings" placeholder={t("mtg.search")} q={q} onQ={setQ} values={f} onValues={setF} count={t("plan.items", { n: list.length })}
        filters={[{ key: "template", label: t("mtg.type"), options: [...new Set(rows.map((r) => r.template).filter(Boolean))].map((x) => ({ value: x, label: x })) }, { key: "status", label: t("plan.f.status"), options: ["planned", "held", "cancelled"].map((s) => ({ value: s, label: t(`mtgStatus.${s}`) })) }]} />}>
      {view === "list" && <DataTable label={t("mtg.box")} rows={list} rowKey={(r) => r.id} columns={[
        { key: "d", header: t("mtg.date"), sort: (r) => r.date + r.time, cell: (r) => <span className="whitespace-nowrap">{dateLabel(r.date)}{r.time ? ` · ${r.time}` : ""}</span> },
        { key: "n", header: t("mtg.meeting"), sort: (r) => r.name, cell: (r) => <Link href={`/${slug}/meetings/${r.id}`} className="font-semibold text-ink hover:text-navy">{r.name}</Link> },
        { key: "t", header: t("mtg.type"), cell: (r) => <span className="text-t2">{r.template}</span> },
        { key: "c", header: t("mtg.chair"), cell: (r) => who(people, r.chairId) },
        { key: "s", header: t("plan.col.status"), cell: (r) => <StatusPill status={mStatus(r.status)} label={t(`mtgStatus.${r.status}`)} /> },
      ]} />}
      {view === "calendar" && (
        <div className="pt-2">
          <div className="mb-2 flex items-center gap-3"><IconButton icon="chevron-left" label={t("mtg.prev")} onClick={() => shift(-1)} /><b className="text-[16px]">{first.toLocaleDateString("en-GB", { month: "long", year: "numeric" })}</b><IconButton icon="chevron-right" label={t("mtg.next")} onClick={() => shift(1)} /></div>
          <div className="grid grid-cols-7 gap-px overflow-hidden rounded-btn border border-bd bg-[var(--bd)]">
            {["mon", "tue", "wed", "thu", "fri", "sat", "sun"].map((d) => <div key={d} className="bg-soft px-2 py-1.5 text-[12px] font-bold uppercase text-mut">{t(`day.${d}`)}</div>)}
            {Array.from({ length: lead }, (_, i) => <div key={`x${i}`} className="min-h-[96px] bg-[var(--bg)]" />)}
            {Array.from({ length: days }, (_, i) => {
              const ds = `${m}-${String(i + 1).padStart(2, "0")}`;
              return <div key={ds} data-day={ds} className="min-h-[96px] bg-white p-1.5"><div className="text-[12px] font-semibold text-mut">{i + 1}</div>
                {list.filter((r) => r.date === ds).map((r) => <Link key={r.id} href={`/${slug}/meetings/${r.id}`} className="mb-0.5 block truncate rounded px-1.5 py-0.5 text-[12px] font-semibold" style={{ background: "var(--sel)", color: "var(--navy)" }}>{r.time ? `${r.time} ` : ""}{r.name}</Link>)}
              </div>;
            })}
          </div>
        </div>
      )}
    </ContentBox>
  );
}

export type ActionRow = { id: string; title: string; ownerId: string | null; due: string | null; status: "open" | "done"; meeting: string };
export type DecisionRow = { id: string; title: string; status: string; ownerId: string | null; decidedAt: string | null; meeting: string };

/** Actions and decisions: two lists, each with its own search and filter. */
export function ActionsDecisions({ actions, decisions, people }: { actions: ActionRow[]; decisions: DecisionRow[]; people: People }) {
  const t = useT();
  const { slug } = useApp();
  const { run } = useWrite();
  const [qa, setQa] = useState(""); const [fa, setFa] = useState<FilterValues>({ status: "open" });
  const [qd, setQd] = useState(""); const [fd, setFd] = useState<FilterValues>({});
  const [add, setAdd] = useState<Record<string, string> | null>(null);
  const al = actions.filter((a) => (!qa || `${a.title} ${a.meeting}`.toLowerCase().includes(qa.toLowerCase())) && (!fa.status || a.status === fa.status) && (!fa.owner || a.ownerId === fa.owner));
  const dl = decisions.filter((d) => (!qd || `${d.title} ${d.meeting}`.toLowerCase().includes(qd.toLowerCase())) && (!fd.status || d.status === fd.status));
  return (
    <>
      <ContentBox boxKey="mtg-actions" title={t("mtg.actions")} sub={t("plan.items", { n: al.length })}
        bar={<FilterBar filterSetId="mtg-actions" placeholder={t("mtg.searchActions")} q={qa} onQ={setQa} values={fa} onValues={setFa} count={t("plan.items", { n: al.length })}
          filters={[{ key: "status", label: t("plan.f.status"), options: [{ value: "open", label: t("act.open") }, { value: "done", label: t("act.done") }] }, { key: "owner", label: t("plan.f.owner"), options: Object.entries(people).map(([value, p]) => ({ value, label: p.name })) }]}
          action={<Button variant="primary" onClick={() => setAdd({ title: "", ownerId: "", due: "" })}>{t("mtg.addAction")}</Button>} />}>
        <DataTable label={t("mtg.actions")} rows={al} rowKey={(a) => a.id} columns={[
          { key: "t", header: t("mtg.action"), cell: (a) => <span className="flex flex-col"><b className={`font-semibold ${a.status === "done" ? "text-mut line-through" : ""}`}>{a.title}</b>{a.meeting && <span className="text-[13px] text-mut">{a.meeting}</span>}</span> },
          { key: "o", header: t("plan.col.owner"), cell: (a) => who(people, a.ownerId) },
          { key: "d", header: t("plan.f.due"), sort: (a) => a.due ?? "", cell: (a) => a.due ?? "—" },
          { key: "s", header: "", cell: (a) => <Button variant="ghost" onClick={() => run(() => setActionStatus(slug, a.id, a.status === "open" ? "done" : "open"))}>{t(a.status === "open" ? "act.markDone" : "act.reopen")}</Button> },
        ]} />
      </ContentBox>
      <ContentBox boxKey="mtg-decisions" title={t("health.view.decisions")} sub={t("plan.items", { n: dl.length })}
        bar={<FilterBar filterSetId="mtg-decisions" placeholder={t("mtg.searchDecisions")} q={qd} onQ={setQd} values={fd} onValues={setFd} count={t("plan.items", { n: dl.length })}
          filters={[{ key: "status", label: t("plan.f.status"), options: ["proposed", "approved", "rejected"].map((s) => ({ value: s, label: t(`decision.${s}`) })) }]} />}>
        <DataTable label={t("health.view.decisions")} rows={dl} rowKey={(d) => d.id} columns={[
          { key: "t", header: t("health.decision"), cell: (d) => <span className="flex flex-col"><b className="font-semibold">{d.title}</b>{d.meeting && <span className="text-[13px] text-mut">{d.meeting}</span>}</span> },
          { key: "o", header: t("plan.col.owner"), cell: (d) => who(people, d.ownerId) },
          { key: "s", header: t("plan.col.status"), cell: (d) => <StrategyChip kind={d.status === "approved" ? "approved" : d.status === "rejected" ? "looser" : "sent"} label={t(`decision.${d.status}`)} /> },
          { key: "d", header: t("mtg.date"), cell: (d) => d.decidedAt ?? "—" },
        ]} />
      </ContentBox>
      {add && <ActionModal people={people} values={add} onChange={setAdd} onClose={() => setAdd(null)} onSave={async () => { const r = await run(() => addAction(slug, { title: add.title ?? "", ownerId: add.ownerId || null, due: add.due || null, meetingId: null })); if (r.ok) setAdd(null); }} />}
    </>
  );
}

export function ActionModal({ people, values, onChange, onClose, onSave }: { people: People; values: Record<string, string>; onChange: (v: Record<string, string>) => void; onClose: () => void; onSave: () => void }) {
  const t = useT();
  return (
    <Modal open onOpenChange={(o) => !o && onClose()} title={t("mtg.addAction")} actions={<><Button onClick={onClose}>{t("common.cancel")}</Button><Button variant="primary" onClick={onSave}>{t("common.save")}</Button></>}>
      <Field label={t("mtg.action")}><TextInput autoFocus value={values.title} onChange={(e) => onChange({ ...values, title: e.target.value })} /></Field>
      <div className="grid grid-cols-2 gap-4">
        <Field label={t("plan.f.owner")}><Select options={Object.entries(people).map(([value, p]) => ({ value, label: p.name }))} placeholder={t("common.none")} value={values.ownerId ?? ""} onChange={(v) => onChange({ ...values, ownerId: v })} /></Field>
        <Field label={t("plan.f.due")}><TextInput type="date" value={values.due} onChange={(e) => onChange({ ...values, due: e.target.value })} /></Field>
      </div>
    </Modal>
  );
}

export type IssueRow = { id: string; title: string; raisedBy: string | null; rank: number; votes: string[]; status: "open" | "solved"; solvedBy: string | null; solvedAt: number | null; solution: string; at: number };

/** Issues: raise, rank (up/down and votes), solve with who and when. */
export function IssuesView({ issues, people }: { issues: IssueRow[]; people: People }) {
  const t = useT();
  const { slug } = useApp();
  const { run } = useWrite();
  const [view, setView] = useState("open");
  const [q, setQ] = useState("");
  const [raise, setRaise] = useState<string | null>(null);
  const [solve, setSolve] = useState<{ id: string; title: string; solution: string } | null>(null);
  const list = useMemo(() => issues.filter((i) => i.status === view && (!q || i.title.toLowerCase().includes(q.toLowerCase()))), [issues, view, q]);
  const when = (x: number) => new Date(x).toLocaleDateString("en-GB", { day: "numeric", month: "short" });
  return (
    <ContentBox boxKey="issues" title={t("iss.box")} sub={t("plan.items", { n: list.length })}
      actions={<ViewSwitch label={t("iss.box")} options={[{ value: "open", label: t("iss.open", { n: issues.filter((i) => i.status === "open").length }) }, { value: "solved", label: t("iss.solved", { n: issues.filter((i) => i.status === "solved").length }) }]} value={view} onChange={setView} />}
      bar={<FilterBar filterSetId="issues" placeholder={t("iss.search")} q={q} onQ={setQ} count={t("plan.items", { n: list.length })} action={<Button variant="primary" onClick={() => setRaise("")}>{t("iss.raise")}</Button>} />}>
      <DataTable label={t("iss.box")} rows={list} rowKey={(i) => i.id} columns={[
        ...(view === "open" ? [{ key: "r", header: t("iss.rank"), width: "110px", cell: (i: IssueRow) => <span className="flex items-center gap-1"><IconButton icon="chevron-up" label={`${t("iss.up")} ${i.title}`} onClick={() => run(() => rankIssue(slug, i.id, 1))} /><b className="w-6 text-center text-navy" data-rank={i.title}>{i.rank}</b><IconButton icon="chevron-down" label={`${t("iss.down")} ${i.title}`} onClick={() => run(() => rankIssue(slug, i.id, -1))} /></span> }] : []),
        { key: "t", header: t("iss.issue"), cell: (i) => <span className="flex flex-col"><b className="font-semibold">{i.title}</b>{i.solution && <span className="text-[13px] text-t2">{i.solution}</span>}</span> },
        { key: "b", header: t("iss.raisedBy"), cell: (i) => <span className="flex flex-col">{who(people, i.raisedBy)}<span className="text-[12.5px] text-mut">{when(i.at)}</span></span> },
        ...(view === "open"
          ? [{ key: "v", header: t("health.votes"), cell: (i: IssueRow) => <Button variant="ghost" onClick={() => run(() => voteIssue(slug, i.id))}>▲ {i.votes.length}</Button> },
             { key: "s", header: "", cell: (i: IssueRow) => <Button aria-label={`${t("iss.solve")} ${i.title}`} onClick={() => setSolve({ id: i.id, title: i.title, solution: "" })}>{t("iss.solve")}</Button> }]
          : [{ key: "w", header: t("iss.solvedBy"), cell: (i: IssueRow) => <span data-solved={i.title} className="flex flex-col">{who(people, i.solvedBy)}<span className="text-[12.5px] text-mut">{i.solvedAt ? when(i.solvedAt) : ""}</span></span> }]),
      ]} />
      {raise !== null && (
        <Modal open onOpenChange={(o) => !o && setRaise(null)} title={t("iss.raise")} actions={<><Button onClick={() => setRaise(null)}>{t("common.cancel")}</Button><Button variant="primary" onClick={async () => { const r = await run(() => raiseIssue(slug, raise)); if (r.ok) setRaise(null); }}>{t("common.save")}</Button></>}>
          <Field label={t("iss.issue")}><TextInput autoFocus value={raise} onChange={(e) => setRaise(e.target.value)} /></Field>
        </Modal>
      )}
      {solve && (
        <Modal open onOpenChange={(o) => !o && setSolve(null)} title={`${t("iss.solve")} · ${solve.title}`} actions={<><Button onClick={() => setSolve(null)}>{t("common.cancel")}</Button><Button variant="primary" onClick={async () => { const r = await run(() => solveIssue(slug, solve.id, solve.solution)); if (r.ok) setSolve(null); }}>{t("iss.markSolved")}</Button></>}>
          <Field label={t("iss.solution")}><TextInput autoFocus value={solve.solution} onChange={(e) => setSolve({ ...solve, solution: e.target.value })} /></Field>
        </Modal>
      )}
    </ContentBox>
  );
}

/** Weekly scorecard: KPIs × weeks; misses in red. */
export function ScorecardView({ weeks, rows, people }: { weeks: string[]; rows: { id: string; name: string; unitLabel: string; target: number; direction: string; ownerId: string | null; cells: { value: number | null; status: Status }[] }[]; people: People }) {
  const t = useT();
  const tone = (s: Status) => (s === "on_track" ? "on" : s === "off_track" ? "off" : "ns");
  return (
    <ContentBox boxKey="scorecard" title={t("sc.box")}>
      <div className="overflow-x-auto pt-2">
        <table className="w-full border-collapse text-[13.5px]" aria-label={t("sc.box")}>
          <thead><tr><th className="border-b border-bd px-2 py-2 text-left font-semibold text-mut">{t("health.kpi")}</th><th className="border-b border-bd px-2 py-2 text-left font-semibold text-mut">{t("plan.col.owner")}</th><th className="border-b border-bd px-2 py-2 text-right font-semibold text-mut">{t("plan.f.target")}</th>
            {weeks.map((w, i) => <th key={w} className="border-b border-bd px-1 py-2 text-center font-semibold text-mut">{t("mtg.week", { n: i + 1 })}</th>)}</tr></thead>
          <tbody>{rows.map((r) => (
            <tr key={r.id} data-row={r.name} className="border-b border-bd-2">
              <td className="px-2 py-1.5 font-semibold">{r.name}</td><td className="px-2 py-1.5">{who(people, r.ownerId)}</td>
              <td className="px-2 py-1.5 text-right text-t2">{r.direction === "down" ? "≤" : "≥"} {r.target}{r.unitLabel === "%" ? " %" : r.unitLabel ? ` ${r.unitLabel}` : ""}</td>
              {r.cells.map((c, i) => <td key={i} className="px-1 py-1.5 text-center" style={c.value !== null ? { background: `var(--st-${tone(c.status)}-bg)`, color: `var(--st-${tone(c.status)}-tx)`, fontWeight: 600 } : undefined}>{c.value ?? ""}</td>)}
            </tr>
          ))}</tbody>
        </table>
      </div>
    </ContentBox>
  );
}

/** Meeting templates: list and an editor for cadence, length and agenda. */
export function TemplatesEditor({ templates }: { templates: { id: string; name: string; cadence: string; minutes: number; chair: string; purpose: string; agenda: { title: string; minutes: number; kind: "info" | "review" | "plan" | "decide"; source: string }[] }[] }) {
  const t = useT();
  const { slug } = useApp();
  const { run } = useWrite();
  type Ag = { title: string; minutes: number; kind: "info" | "review" | "plan" | "decide"; source: string };
  const [edit, setEdit] = useState<{ id: string | null; name: string; cadence: string; minutes: number; purpose: string; agenda: Ag[] } | null>(null);
  const kinds = ["info", "review", "plan", "decide"] as const;
  const sources = ["", "krs", "kpis", "tasks", "risks", "issues", "actions", "scorecard"];
  return (
    <ContentBox boxKey="mtg-templates" title={t("mtg.templates")} actions={<Button variant="primary" onClick={() => setEdit({ id: null, name: "", cadence: "Weekly", minutes: 30, purpose: "", agenda: [{ title: "", minutes: 10, kind: "info", source: "" }] })}>{t("mtg.addTemplate")}</Button>}>
      <DataTable label={t("mtg.templates")} rows={templates} rowKey={(x) => x.id} columns={[
        { key: "n", header: t("mtg.meeting"), cell: (x) => <span className="flex flex-col"><b className="font-semibold">{x.name}</b><span className="text-[13px] text-mut">{x.purpose}</span></span> },
        { key: "c", header: t("mtg.cadence"), cell: (x) => x.cadence },
        { key: "m", header: t("mtg.minutes"), align: "right", cell: (x) => x.minutes },
        { key: "a", header: t("mtg.agenda"), cell: (x) => <span className="text-t2">{x.agenda.length}</span> },
        { key: "e", header: "", cell: (x) => <IconButton icon="pencil" label={`${t("common.edit")} ${x.name}`} onClick={() => setEdit({ id: x.id, name: x.name, cadence: x.cadence, minutes: x.minutes, purpose: x.purpose, agenda: x.agenda.map((a) => ({ ...a })) })} /> },
      ]} />
      {edit && (
        <Modal open onOpenChange={(o) => !o && setEdit(null)} title={t(edit.id ? "mtg.editTemplate" : "mtg.addTemplate")}
          actions={<><Button onClick={() => setEdit(null)}>{t("common.cancel")}</Button><Button variant="primary" onClick={async () => { const r = await run(() => saveMeetingTemplate(slug, edit.id, { name: edit.name, cadence: edit.cadence, minutes: edit.minutes, purpose: edit.purpose, agenda: edit.agenda.filter((a) => a.title.trim()) as never })); if (r.ok) setEdit(null); }}>{t("common.save")}</Button></>}>
          <div className="grid grid-cols-3 gap-3">
            <Field label={t("plan.f.name")}><TextInput value={edit.name} onChange={(e) => setEdit({ ...edit, name: e.target.value })} /></Field>
            <Field label={t("mtg.cadence")}><TextInput value={edit.cadence} onChange={(e) => setEdit({ ...edit, cadence: e.target.value })} /></Field>
            <Field label={t("mtg.minutes")}><TextInput type="number" value={String(edit.minutes)} onChange={(e) => setEdit({ ...edit, minutes: Number(e.target.value) })} /></Field>
          </div>
          <Field label={t("mtg.purpose")}><TextInput value={edit.purpose} onChange={(e) => setEdit({ ...edit, purpose: e.target.value })} /></Field>
          <div className="flex flex-col gap-2" role="group" aria-label={t("mtg.agenda")}>
            <span className="text-[13px] font-semibold text-mut">{t("mtg.agenda")}</span>
            {edit.agenda.map((a, i) => (
              <div key={i} className="grid grid-cols-[1fr_70px_110px_120px_32px] items-center gap-2">
                <TextInput aria-label={`${t("mtg.agendaItem")} ${i + 1}`} value={a.title} onChange={(e) => setEdit({ ...edit, agenda: edit.agenda.map((x, j) => (j === i ? { ...x, title: e.target.value } : x)) })} />
                <TextInput aria-label={`${t("mtg.minutes")} ${i + 1}`} type="number" value={String(a.minutes)} onChange={(e) => setEdit({ ...edit, agenda: edit.agenda.map((x, j) => (j === i ? { ...x, minutes: Number(e.target.value) } : x)) })} />
                <Select aria-label={`${t("mtg.kind")} ${i + 1}`} options={kinds.map((k) => ({ value: k, label: t(`agKind.${k}`) }))} value={a.kind} onChange={(v) => setEdit({ ...edit, agenda: edit.agenda.map((x, j) => (j === i ? { ...x, kind: v as Ag["kind"] } : x)) })} />
                <Select aria-label={`${t("mtg.source")} ${i + 1}`} options={sources.map((k) => ({ value: k, label: t(`agSource.${k || "none"}`) }))} value={a.source} onChange={(v) => setEdit({ ...edit, agenda: edit.agenda.map((x, j) => (j === i ? { ...x, source: v } : x)) })} />
                <IconButton icon="trash" danger label={`${t("common.remove")} ${i + 1}`} onClick={() => setEdit({ ...edit, agenda: edit.agenda.filter((_, j) => j !== i) })} />
              </div>
            ))}
            <div><Button variant="ghost" onClick={() => setEdit({ ...edit, agenda: [...edit.agenda, { title: "", minutes: 10, kind: "info", source: "" }] })}>{t("fnd.addRow")}</Button></div>
          </div>
        </Modal>
      )}
    </ContentBox>
  );
}

/** My week: tasks per day against capacity. Over capacity shows in red. */
export function MyWeek({ days, load, tasks }: { days: string[]; load: { day: string; hours: number; capacity: number; over: boolean }[]; tasks: { id: string; name: string; estimate: number; plannedOn: string | null; due: string | null; status: string }[] }) {
  const t = useT();
  const { slug } = useApp();
  const { run } = useWrite();
  const cols = [{ value: "", label: t("week.unplanned") }, ...days.map((d) => { const l = load.find((x) => x.day === d)!; return { value: d, label: `${dateLabel(d)} · ${t("week.load", { h: l.hours, c: l.capacity })}`, tone: l.over ? "off" : l.hours ? "on" : "ns" }; })];
  return (
    <ContentBox boxKey="my-week" title={t("week.box")} sub={t("week.sub", { n: load.filter((l) => l.over).length })}>
      <div className="mb-2 grid grid-cols-5 gap-2">
        {load.map((l) => <div key={l.day} data-load={l.day} data-over={l.over} className="rounded-btn px-3 py-2 text-[13.5px] font-semibold" style={{ background: l.over ? "var(--st-off-bg)" : "var(--soft)", color: l.over ? "var(--st-off-tx)" : "var(--t2)" }}>{dateLabel(l.day)}: {t("week.load", { h: l.hours, c: l.capacity })}{l.over ? ` · ${t("week.over")}` : ""}</div>)}
      </div>
      <KanbanBoard label={t("week.box")} columns={cols} cards={tasks} cardKey={(x) => x.id} column={(x) => (x.plannedOn && days.includes(x.plannedOn) ? x.plannedOn : "")}
        onMove={(x, to) => run(() => planTask(slug, x.id, to || null))}
        renderCard={(x) => (
          <div className="flex flex-col gap-1.5 text-[14px]">
            <b className="font-semibold">{x.name}</b>
            <span className="text-[12.5px] text-mut">{t("week.hours", { h: x.estimate })}{x.due ? ` · ${t("plan.f.due")} ${x.due}` : ""}</span>
            <Select aria-label={`${t("week.planFor")} ${x.name}`} className="h-8 w-full text-[13px]" options={days.map((d) => ({ value: d, label: dateLabel(d) }))} placeholder={t("week.unplanned")} value={x.plannedOn && days.includes(x.plannedOn) ? x.plannedOn : ""} onChange={(v) => run(() => planTask(slug, x.id, v || null))} />
          </div>
        )} />
    </ContentBox>
  );
}

/** Notes from every meeting. */
export function NotesList({ rows }: { rows: { id: string; name: string; date: string; notes: string }[] }) {
  const t = useT();
  const { slug } = useApp();
  const [q, setQ] = useState("");
  const list = rows.filter((r) => !q || `${r.name} ${r.notes}`.toLowerCase().includes(q.toLowerCase()));
  return (
    <ContentBox boxKey="mtg-notes" title={t("mtg.notes")} bar={<FilterBar filterSetId="mtg-notes" placeholder={t("mtg.searchNotes")} q={q} onQ={setQ} count={t("plan.items", { n: list.length })} />}>
      <DataTable label={t("mtg.notes")} rows={list} rowKey={(r) => r.id} columns={[
        { key: "d", header: t("mtg.date"), sort: (r) => r.date, cell: (r) => <span className="whitespace-nowrap">{dateLabel(r.date)}</span> },
        { key: "n", header: t("mtg.meeting"), cell: (r) => <Link href={`/${slug}/meetings/${r.id}`} className="font-semibold text-ink hover:text-navy">{r.name}</Link> },
        { key: "x", header: t("mtg.notes"), cell: (r) => <span className="line-clamp-2 text-t2">{r.notes}</span> },
      ]} />
    </ContentBox>
  );
}

/** This week: meetings, actions due, top issues — three boxes on one page, each its own list. */
export function ThisWeek({ d }: { d: { meetings: { id: string; name: string; date: string; time: string; status: string }[]; actions: ActionRow[]; issues: IssueRow[]; people: People } }) {
  const t = useT();
  const { slug } = useApp();
  return (
    <>
      <ContentBox boxKey="week-meetings" title={t("mtg.box")} sub={t("plan.items", { n: d.meetings.length })}>
        <DataTable label={t("mtg.box")} rows={d.meetings} rowKey={(m) => m.id} columns={[
          { key: "d", header: t("mtg.date"), cell: (m) => <span className="whitespace-nowrap">{dateLabel(m.date)}{m.time ? ` · ${m.time}` : ""}</span> },
          { key: "n", header: t("mtg.meeting"), cell: (m) => <Link href={`/${slug}/meetings/${m.id}`} className="font-semibold text-ink hover:text-navy">{m.name}</Link> },
          { key: "s", header: t("plan.col.status"), cell: (m) => <StatusPill status={mStatus(m.status)} label={t(`mtgStatus.${m.status}`)} /> },
        ]} />
      </ContentBox>
      <ContentBox boxKey="week-actions" title={t("mtg.actionsDue")} sub={t("plan.items", { n: d.actions.length })}>
        <DataTable label={t("mtg.actionsDue")} rows={d.actions} rowKey={(a) => a.id} columns={[
          { key: "t", header: t("mtg.action"), cell: (a) => <b className="font-semibold">{a.title}</b> },
          { key: "o", header: t("plan.col.owner"), cell: (a) => who(d.people, a.ownerId) },
          { key: "d", header: t("plan.f.due"), cell: (a) => a.due ?? "—" },
        ]} />
      </ContentBox>
      <ContentBox boxKey="week-issues" title={t("mtg.topIssues")}>
        <DataTable label={t("mtg.topIssues")} rows={d.issues} rowKey={(i) => i.id} columns={[
          { key: "r", header: t("iss.rank"), cell: (i) => <b className="text-navy">{i.rank}</b> },
          { key: "t", header: t("iss.issue"), cell: (i) => <b className="font-semibold">{i.title}</b> },
          { key: "b", header: t("iss.raisedBy"), cell: (i) => who(d.people, i.raisedBy) },
        ]} />
      </ContentBox>
    </>
  );
}
