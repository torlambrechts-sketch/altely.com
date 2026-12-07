"use client";
import { useState } from "react";
import { ContentBox } from "../ContentBox";
import { FilterBar, type FilterValues } from "../FilterBar";
import { ViewSwitch } from "../ViewSwitch";
import { DataTable } from "../DataTable";
import { KanbanBoard } from "../KanbanBoard";
import { StatusPill } from "../StatusPill";
import { TypeChip } from "../TypeChip";
import { PersonAvatar } from "../PersonAvatar";
import { ProgressBar } from "../ProgressBar";
import { Button } from "../Button";
import { Modal } from "../Modal";
import { Field, Select, TextInput } from "../Field";
import { OverviewRow, OverviewPanel } from "../overview/OverviewBox";
import { BarList } from "../overview/Charts";
import { useApp, useT } from "../Strings";
import { useWrite } from "../useWrite";
import { useItem } from "../drawer/useItem";
import { createSprint } from "@/lib/db/workActions";
import type { SprintsVM, LinkChip } from "@/lib/db/work";
import type { Status } from "@/lib/domain/enums";

type Sprint = SprintsVM["sprints"][number];
type People = SprintsVM["people"];
const ST = ["active", "planned", "completed"] as const;
const TONE: Record<string, Status> = { active: "on_track", planned: "not_started", completed: "completed" };
const short = (d: string | null) => (d ? new Date(`${d}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" }) : "");
const dot = (s: Status) => `var(--st-${({ on_track: "on", at_risk: "risk", off_track: "off", completed: "done", not_started: "ns" } as const)[s]}-dot)`;

/** Strategy chips (prototype linkChips): type, name and a status dot; a chip opens the item in the drawer. */
export function LinkChips({ links }: { links: LinkChip[] }) {
  const t = useT();
  const { open } = useItem();
  if (!links.length) return null;
  return (
    <span className="flex flex-wrap gap-1.5">{links.map((l) => (
      <button key={l.key} type="button" onClick={(e) => { e.stopPropagation(); open(l.key); }} title={`${l.name} · ${t(`status.${l.status}`)}`}
        className="inline-flex max-w-full items-center gap-1.5 rounded-btn border border-bd bg-white py-0.5 pl-0.5 pr-2 text-[12.5px] text-ink hover:border-navy">
        <TypeChip type={l.type} label={t(l.type === "kpi" ? "plan.type.kpi" : `plan.type.${l.type}`)} /><span className="truncate">{l.name}</span><i aria-hidden className="h-2 w-2 shrink-0 rounded-full" style={{ background: dot(l.status) }} />
      </button>))}
    </span>
  );
}
export function Avatars({ ids, people, size = 22 }: { ids: string[]; people: People; size?: number }) {
  return <span className="flex -space-x-1.5">{ids.slice(0, 6).map((id) => people[id] && <PersonAvatar key={id} initials={people[id]!.initials} color={people[id]!.color} size={size} className="ring-2 ring-white" />)}{ids.length > 6 && <span className="ml-2.5 text-[12px] text-mut">+{ids.length - 6}</span>}</span>;
}

/** Sprints overview (prototype ov sprints): by status, active sprint progress, delivered vs committed. */
export function SprintsOverview({ d, onPick }: { d: SprintsVM; onPick?: (s: string) => void }) {
  const t = useT();
  const n = (s: string) => d.sprints.filter((x) => x.status === s).length;
  const mx = Math.max(1, ...ST.map(n));
  const done = d.sprints.filter((x) => x.status === "completed" && x.points.total).slice(-5);
  return (
    <OverviewRow>{[
      <OverviewPanel key="st" title={t("sp.ov.status")}><BarList rows={ST.map((s) => ({ id: s, name: t(`sprintStatus.${s}`), value: (n(s) / mx) * 100, text: String(n(s)), color: s === "completed" ? "var(--ov-good)" : s === "active" ? "var(--ov-on)" : "var(--white)" }))} onPick={onPick} pickLabel={(name) => t("iss.ov.show", { name })} /></OverviewPanel>,
      <OverviewPanel key="act" title={t("sp.ov.active")}><BarList rows={d.sprints.filter((x) => x.status === "active").map((x) => ({ id: x.id, name: x.name, value: x.points.pct, text: t("sp.pts", { d: x.points.done, t: x.points.total }), color: "var(--ov-on)" }))} /></OverviewPanel>,
      <OverviewPanel key="del" title={t("sp.ov.delivered")}>{done.length ? <BarList rows={done.map((x) => ({ id: x.id, name: x.name, value: x.points.pct, text: `${x.points.done}/${x.points.total}`, color: x.points.pct >= 90 ? "var(--ov-good)" : x.points.pct >= 70 ? "var(--ov-warn)" : "var(--ov-off)" }))} /> : <p className="m-0 text-[13.5px] text-on-navy-2">{t("sp.ov.noneDone")}</p>}</OverviewPanel>,
    ]}</OverviewRow>
  );
}

/** Work › Sprints (prototype vSprints, spCard, spListAll, spTimeline): Cards (Active, Planned, Completed), List, Kanban and Timeline. */
export function SprintsView({ d }: { d: SprintsVM }) {
  const { units, workspaces } = d;
  const t = useT();
  const { slug } = useApp();
  const { run } = useWrite();
  const [view, setView] = useState("cards");
  const [q, setQ] = useState("");
  const [f, setF] = useState<FilterValues>({});
  const [add, setAdd] = useState<Record<string, string> | null>(null);
  const list = d.sprints.filter((s) => (!q || `${s.name} ${s.goal} ${s.team}`.toLowerCase().includes(q.toLowerCase())) && (!f.person || s.members.includes(f.person))
    && (!f.type || s.type === f.type) && (!f.status || s.status === f.status));
  const people = Object.entries(d.people).filter(([id]) => d.sprints.some((s) => s.members.includes(id))).map(([value, p]) => ({ value, label: p.name }));
  const Card = ({ s }: { s: Sprint }) => (
    <article data-sprint={s.name} className="flex flex-col gap-2 rounded-box border border-bd bg-white p-4 shadow-box">
      <div className="flex items-center gap-2"><span className="kicker min-w-0 flex-1 truncate">{t(`sp.kicker.${s.type}`, { team: s.team })}{s.type === "team" && !s.goal ? ` · ${t("sp.needsGoal")}` : ""}</span>
        <StatusPill status={TONE[s.status]!} dot label={t(`sprintStatus.${s.status}`)} />{s.health && <StatusPill status={s.health} dot label={t(`status.${s.health}`)} />}</div>
      <b className="text-[18px] text-navy">{s.name}</b>
      <span className="text-[14px] text-t2">{s.goal || t("sp.noGoal")}</span>
      <span className="flex items-center gap-3"><span className="flex-1"><ProgressBar value={s.points.pct} status="on_track" width={420} label={s.name} /></span><b className="whitespace-nowrap text-[13px]">{t("sp.pts", { d: s.points.done, t: s.points.total })}</b></span>
      <span className="flex flex-wrap items-center gap-3 text-[13px] text-t2"><Avatars ids={s.members} people={d.people} /><span>{short(s.start)} – {short(s.end)}</span>{s.status === "active" && <span>{t("sp.dayOf", { i: s.day.i, n: s.day.n })}</span>}</span>
      <LinkChips links={s.links} />
    </article>
  );
  const sections = ST.map((st) => ({ st, rows: list.filter((s) => s.status === st) })).filter((x) => x.rows.length || x.st !== "completed");
  return (
    <ContentBox boxKey="work-sprints" title={t("work.sprints")} sub={t(`sp.view.${view}`)}
      actions={<ViewSwitch label={t("work.sprints")} options={["cards", "list", "kanban", "timeline"].map((v) => ({ value: v, label: t(`sp.view.${v}`) }))} value={view} onChange={setView} />}
      bar={<FilterBar filterSetId="work-sprints" placeholder={t("sp.search")} q={q} onQ={setQ} values={f} onValues={setF}
        inline={[{ key: "person", label: t("sp.person"), all: t("sp.everyone"), options: people }]}
        filters={[{ key: "type", label: t("sp.type"), options: ["team", "individual"].map((x) => ({ value: x, label: t(`sp.type.${x}`) })) }, { key: "status", label: t("plan.col.status"), options: ST.map((s) => ({ value: s, label: t(`sprintStatus.${s}`) })) }]}
        count={t("sp.count", { n: list.length })}
        action={<Button variant="primary" onClick={() => setAdd({ name: "", unitId: units[0]?.id ?? "", workspaceId: "", start: d.today, end: d.today, goal: "" })}>{t("sp.new")}</Button>} />}>
      {view === "cards" && sections.map((x) => (
        <section key={x.st} className="pt-3"><h3 className="m-0 mb-2 text-[18px] font-bold">{t(`sprintStatus.${x.st}`)} <span className="text-[14px] font-normal text-t2">{x.rows.length}</span></h3>
          {x.st === "completed" ? <SprintTable rows={x.rows} /> : <div className="grid grid-cols-2 gap-4">{x.rows.map((s) => <Card key={s.id} s={s} />)}{!x.rows.length && <p className="m-0 text-mut">{t(`sp.empty.${x.st}`)}</p>}</div>}
        </section>))}
      {view === "list" && <SprintTable rows={list} />}
      {view === "kanban" && <KanbanBoard label={t("work.sprints")} cards={list} cardKey={(s) => s.id} column={(s) => s.status} columns={ST.map((s) => ({ value: s, label: t(`sprintStatus.${s}`) }))}
        renderCard={(s) => <div data-sprint={s.name} className="flex flex-col gap-1.5 text-[14px]"><b className="font-semibold">{s.name}</b><span className="text-[12.5px] text-mut">{s.team} · {short(s.start)} – {short(s.end)}</span><ProgressBar value={s.points.pct} status="on_track" width={200} label={s.name} /><span className="flex items-center justify-between text-[12.5px] text-t2"><Avatars ids={s.members} people={d.people} size={20} />{t("sp.pts", { d: s.points.done, t: s.points.total })}</span></div>} />}
      {view === "timeline" && <SprintTimeline rows={list} today={d.today} />}
      {add && (
        <Modal open onOpenChange={(o) => !o && setAdd(null)} title={t("sp.newTitle")} actions={<><Button onClick={() => setAdd(null)}>{t("common.cancel")}</Button><Button variant="primary" onClick={async () => { const r = await run(() => createSprint(slug, { name: add.name!, unitId: add.unitId || null, workspaceId: add.workspaceId || null, start: add.start!, end: add.end!, goal: add.goal ?? "" })); if (r.ok) setAdd(null); }}>{t("common.save")}</Button></>}>
          <Field label={t("plan.f.name")}><TextInput autoFocus value={add.name} onChange={(e) => setAdd({ ...add, name: e.target.value })} /></Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label={t("sp.team")}><Select options={units.map((u) => ({ value: u.id, label: u.name }))} placeholder={t("sp.personal")} value={add.unitId ?? ""} onChange={(v) => setAdd({ ...add, unitId: v })} /></Field>
            <Field label={t("work.workspace")}><Select options={workspaces.map((w) => ({ value: w.id, label: w.name }))} placeholder={t("common.none")} value={add.workspaceId ?? ""} onChange={(v) => setAdd({ ...add, workspaceId: v })} /></Field>
            <Field label={t("sp.start")}><TextInput type="date" value={add.start} onChange={(e) => setAdd({ ...add, start: e.target.value })} /></Field>
            <Field label={t("sp.end")}><TextInput type="date" value={add.end} onChange={(e) => setAdd({ ...add, end: e.target.value })} /></Field>
          </div>
          <Field label={t("sp.goal")}><TextInput value={add.goal} onChange={(e) => setAdd({ ...add, goal: e.target.value })} /></Field>
        </Modal>
      )}
    </ContentBox>
  );

  function SprintTable({ rows }: { rows: Sprint[] }) {
    return <DataTable label={t("work.sprints")} rows={rows} rowKey={(s) => s.id} columns={[
      { key: "n", header: t("sp.col.sprint"), sort: (s) => s.name, cell: (s) => <span className="flex flex-col"><b className="font-semibold">{s.name}</b><span className="text-[13px] text-t2">{s.team} · {t(`sp.type.${s.type}`)}</span></span> },
      { key: "s", header: t("plan.col.status"), cell: (s) => <span className="flex gap-1.5"><StatusPill status={TONE[s.status]!} label={t(`sprintStatus.${s.status}`)} />{s.health && <StatusPill status={s.health} dot label={t(`status.${s.health}`)} />}</span> },
      { key: "d", header: t("sp.col.dates"), sort: (s) => s.start ?? "", cell: (s) => <span className="whitespace-nowrap">{short(s.start)} – {short(s.end)}</span> },
      { key: "p", header: t("sp.col.progress"), cell: (s) => <span className="flex items-center gap-2"><ProgressBar value={s.points.pct} status="on_track" width={110} label={s.name} /><b className="whitespace-nowrap text-[13px]">{s.points.done}/{s.points.total}</b></span> },
      { key: "g", header: t("sp.goal"), cell: (s) => <span className="text-[14px] text-t2">{s.goal}</span> },
    ]} />;
  }
}

/** Sprints on a month axis, one row per team (prototype spTimeline). */
function SprintTimeline({ rows, today }: { rows: Sprint[]; today: string }) {
  const t = useT();
  const dated = rows.filter((s) => s.start && s.end);
  if (!dated.length) return <p className="py-6 text-center text-mut">{t("sp.empty.all")}</p>;
  const min = dated.map((s) => s.start!).sort()[0]!.slice(0, 7), maxEnd = dated.map((s) => s.end!).sort().pop()!;
  const s0 = Date.parse(`${min}-01T00:00:00Z`); const e = new Date(Date.parse(`${maxEnd}T00:00:00Z`)); const s1 = Date.UTC(e.getUTCFullYear(), e.getUTCMonth() + 1, 1);
  const X = (d: string) => ((Date.parse(`${d}T00:00:00Z`) - s0) / (s1 - s0)) * 100;
  const months: { x: number; label: string }[] = [];
  for (let d = new Date(s0); d.getTime() < s1; d = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1))) months.push({ x: X(d.toISOString().slice(0, 10)), label: d.toLocaleDateString("en-GB", { month: "short", timeZone: "UTC" }) });
  const teams = [...new Set(dated.map((s) => s.team))];
  return (
    <div className="relative pt-3" data-testid="sprint-timeline">
      <div className="grid grid-cols-[180px_minmax(0,1fr)] border-b border-bd pb-1"><span className="kicker">{t("sp.team")}</span><div className="relative h-5">{months.map((m) => <span key={m.x} className="kicker absolute" style={{ left: `${m.x}%` }}>{m.label}</span>)}</div></div>
      {teams.map((tm) => (
        <div key={tm} className="grid grid-cols-[180px_minmax(0,1fr)] items-center border-b border-bd-2 py-2"><b className="text-[14px]">{tm}</b>
          <div className="relative h-8">{dated.filter((s) => s.team === tm).map((s) => (
            <span key={s.id} title={`${s.name} · ${short(s.start)} – ${short(s.end)}`} className="absolute top-1 flex h-6 items-center truncate rounded px-1.5 text-[11.5px] font-semibold text-white"
              style={{ left: `${X(s.start!)}%`, width: `${Math.max(1, X(s.end!) - X(s.start!))}%`, background: s.status === "completed" ? "var(--st-ns-dot)" : "var(--navy)", opacity: s.status === "planned" ? 0.55 : 1 }}>{s.name.split(" · ").pop()}</span>))}</div>
        </div>))}
      {today >= dated[0]!.start! && <i aria-hidden className="pointer-events-none absolute bottom-0 top-3 w-0.5" style={{ left: `calc(180px + (100% - 180px) * ${X(today) / 100})`, background: "var(--st-off-dot)" }} />}
    </div>
  );
}
