"use client";
import { useState } from "react";
import Link from "next/link";
import { ContentBox } from "../ContentBox";
import { FilterBar } from "../FilterBar";
import { DataTable } from "../DataTable";
import { KanbanBoard } from "../KanbanBoard";
import { StatusPill } from "../StatusPill";
import { PersonAvatar } from "../PersonAvatar";
import { Button } from "../Button";
import { IconButton } from "../IconButton";
import { Modal } from "../Modal";
import { Field, Select, TextInput } from "../Field";
import { useApp, useT } from "../Strings";
import { useWrite } from "../useWrite";
import { saveMeetingTemplate, planTask, createMeeting } from "@/lib/db/meetingActions";
import { ViewSwitch } from "../ViewSwitch";
import type { MeetingTemplatesVM } from "@/lib/db/meetings";
import type { Status } from "@/lib/domain/enums";

type People = Record<string, { name: string; initials: string; color: string }>;
const who = (people: People, id: string | null) => { const p = id ? people[id] : null; return p ? <span className="flex items-center gap-2"><PersonAvatar initials={p.initials} color={p.color} size={22} />{p.name}</span> : "—"; };
const dateLabel = (d: string) => new Date(d).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" });
const mStatus = (s: string): Status => (s === "held" ? "completed" : s === "cancelled" ? "off_track" : "not_started");

export type ActionRow = { id: string; title: string; ownerId: string | null; due: string | null; status: "open" | "done"; meeting: string };
export type DecisionRow = { id: string; title: string; status: string; ownerId: string | null; decidedAt: string | null; meeting: string };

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
export function TemplatesEditor({ templates, people, today }: { templates: MeetingTemplatesVM; people: People; today: string }) {
  const t = useT();
  const { slug } = useApp();
  const { run } = useWrite();
  type Ag = { title: string; minutes: number; kind: "info" | "review" | "plan" | "decide"; source: string };
  const [edit, setEdit] = useState<{ id: string | null; name: string; cadence: string; minutes: number; purpose: string; agenda: Ag[] } | null>(null);
  const [create, setCreate] = useState<Record<string, string> | null>(null);
  const [view, setView] = useState("cards");
  const [q, setQ] = useState("");
  const [f, setF] = useState<Record<string, string>>({});
  const kinds = ["info", "review", "plan", "decide"] as const;
  const sources = ["", "krs", "kpis", "tasks", "risks", "issues", "actions", "scorecard"];
  const ts = templates.filter((x) => (!q || `${x.name} ${x.purpose} ${x.cadence} ${x.chair}`.toLowerCase().includes(q.toLowerCase())) && (!f.cadence || x.cadence === f.cadence));
  const cads = [...new Set(templates.map((x) => x.cadence))];
  const dur = (m: number) => (m >= 120 ? t("mtg.hours", { n: Math.round(m / 6) / 10 }) : t("mtg.mins", { n: m }));
  const short = (d: string) => new Date(`${d}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
  const openEdit = (x: MeetingTemplatesVM[number]) => setEdit({ id: x.id, name: x.name, cadence: x.cadence, minutes: x.minutes, purpose: x.purpose, agenda: x.agenda.map((a) => ({ ...a })) });
  const openCreate = (x: MeetingTemplatesVM[number]) => setCreate({ templateId: x.id, name: x.name, date: today, time: "09:00", minutes: String(x.minutes), chairId: "" });
  const Card = ({ x }: { x: MeetingTemplatesVM[number] }) => (
    <article data-template={x.name} className="flex flex-col gap-2.5 rounded-box border border-bd border-t-4 bg-white p-4 shadow-box" style={{ borderTopColor: `var(--cat-${x.color})` }}>
      <button type="button" onClick={() => openEdit(x)} className="flex flex-col gap-1 text-left">
        <span className="flex items-center gap-2 text-[12.5px] font-semibold text-t2"><i aria-hidden className="h-2 w-2 rounded-full" style={{ background: `var(--cat-${x.color})` }} />{x.cadence} · {dur(x.minutes)}</span>
        <b className="text-[17px] text-ink">{x.name}</b><span className="text-[13.5px] text-t2">{x.purpose}</span>
      </button>
      <ol className="m-0 flex list-none flex-col gap-1 p-0 text-[13.5px]">{x.agenda.slice(0, 4).map((a, i) => <li key={i} className="flex gap-1.5"><span>{i + 1}.</span>{a.source && <span aria-label={t("mtg.insight")} style={{ color: "var(--st-risk-dot)" }}>⚡</span>}<span className="flex-1">{a.title}</span><span className="text-mut">{t("mtg.mins", { n: a.minutes })}</span></li>)}
        {x.agenda.length > 4 && <li className="text-mut">{t("five.more", { n: x.agenda.length - 4 })}</li>}</ol>
      <div className="flex flex-col gap-0.5 border-t border-bd-2 pt-2 text-[12.5px] text-t2">
        <span>{x.chair} · {t("mtg.tplStats", { n: x.agenda.length, i: x.insights })} · {x.rating != null ? t("mtg.ratedAvg", { r: x.rating }) : t("mtg.notRated")}</span>
        <span>{x.next ? t("mtg.nextOn", { date: short(x.next) }) : t("mtg.nothingPlanned")}</span>
      </div>
      <div className="mt-auto flex justify-end gap-2"><Button onClick={() => openEdit(x)} aria-label={`${t("mtg.editTpl")} ${x.name}`}>{t("mtg.editTpl")}</Button><Button variant="primary" onClick={() => openCreate(x)} aria-label={t("mtg.createFor", { name: x.name })}>{t("mtg.createMeeting")}</Button></div>
    </article>
  );
  return (
    <ContentBox boxKey="mtg-templates" title={t("mtg.templates")} sub={t(`mtg.tplView.${view}`)}
      actions={<ViewSwitch label={t("mtg.templates")} options={["cards", "list", "cadence"].map((v) => ({ value: v, label: t(`mtg.tplView.${v}`) }))} value={view} onChange={setView} />}
      bar={<FilterBar filterSetId="mtg-templates" placeholder={t("mtg.searchTpl")} q={q} onQ={setQ} values={f} onValues={setF}
        inline={[{ key: "cadence", label: t("mtg.cadence"), all: t("mtg.allCadences"), options: cads.map((c) => ({ value: c, label: c })) }]} count={t("mtg.tplN", { n: ts.length })}
        action={<Button variant="primary" onClick={() => setEdit({ id: null, name: "", cadence: "Weekly", minutes: 30, purpose: "", agenda: [{ title: "", minutes: 10, kind: "info", source: "" }] })}>{t("mtg.addTemplate")}</Button>} />}>
      {view === "cards" && <div className="grid grid-cols-3 gap-4 pt-3">{ts.map((x) => <Card key={x.id} x={x} />)}</div>}
      {view === "cadence" && cads.filter((c) => ts.some((x) => x.cadence === c)).map((c) => (
        <section key={c} className="pt-3"><h3 className="m-0 mb-2 text-[16px] font-bold">{c} <span className="text-[14px] font-normal text-t2">· {ts.filter((x) => x.cadence === c).length}</span></h3>
          <div className="grid grid-cols-3 gap-4">{ts.filter((x) => x.cadence === c).map((x) => <Card key={x.id} x={x} />)}</div></section>))}
      {view === "list" && <DataTable label={t("mtg.templates")} rows={ts} rowKey={(x) => x.id} columns={[
        { key: "n", header: t("mtg.template"), cell: (x) => <span className="flex items-center gap-2.5"><i aria-hidden className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: `var(--cat-${x.color})` }} /><span className="flex flex-col"><b className="font-semibold">{x.name}</b><span className="text-[13px] text-mut">{x.purpose}</span></span></span> },
        { key: "c", header: t("mtg.cadence"), cell: (x) => x.cadence },
        { key: "m", header: t("mtg.length"), align: "right", cell: (x) => dur(x.minutes) },
        { key: "h", header: t("mtg.chair"), cell: (x) => x.chair },
        { key: "a", header: t("mtg.items"), align: "right", cell: (x) => x.agenda.length },
        { key: "i", header: t("mtg.insights"), align: "right", cell: (x) => x.insights },
        { key: "u", header: t("mtg.upcoming"), align: "right", cell: (x) => x.upcoming },
        { key: "x", header: t("mtg.nextCol"), cell: (x) => (x.next ? short(x.next) : "—") },
        { key: "l", header: t("mtg.lastHeld"), cell: (x) => (x.last ? short(x.last) : "—") },
        { key: "e", header: "", cell: (x) => <span className="flex gap-1"><IconButton icon="pencil" label={`${t("common.edit")} ${x.name}`} onClick={() => openEdit(x)} /><Button variant="primary" onClick={() => openCreate(x)} aria-label={t("mtg.createFor", { name: x.name })}>{t("mtg.createMeeting")}</Button></span> },
      ]} />}
      {create && (
        <Modal open onOpenChange={(o) => !o && setCreate(null)} title={t("mtg.createMeeting")}
          actions={<><Button onClick={() => setCreate(null)}>{t("common.cancel")}</Button><Button variant="primary" onClick={async () => { const r = await run(() => createMeeting(slug, { templateId: create.templateId!, name: create.name!, date: create.date!, time: create.time ?? "", minutes: Number(create.minutes), chairId: create.chairId || null })); if (r.ok) setCreate(null); }}>{t("common.save")}</Button></>}>
          <Field label={t("plan.f.name")}><TextInput autoFocus value={create.name} onChange={(e) => setCreate({ ...create, name: e.target.value })} /></Field>
          <div className="grid grid-cols-3 gap-3">
            <Field label={t("mtg.date")}><TextInput type="date" value={create.date} onChange={(e) => setCreate({ ...create, date: e.target.value })} /></Field>
            <Field label={t("mtg.time")}><TextInput type="time" value={create.time} onChange={(e) => setCreate({ ...create, time: e.target.value })} /></Field>
            <Field label={t("mtg.minutes")}><TextInput type="number" value={create.minutes} onChange={(e) => setCreate({ ...create, minutes: e.target.value })} /></Field>
          </div>
          <Field label={t("mtg.chair")}><Select options={Object.entries(people).map(([value, p]) => ({ value, label: p.name }))} placeholder={t("common.none")} value={create.chairId ?? ""} onChange={(v) => setCreate({ ...create, chairId: v })} /></Field>
        </Modal>
      )}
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
