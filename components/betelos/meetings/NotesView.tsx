"use client";
import { useState } from "react";
import Link from "next/link";
import { ContentBox } from "../ContentBox";
import { FilterBar, type FilterValues } from "../FilterBar";
import { ViewSwitch } from "../ViewSwitch";
import { DataTable } from "../DataTable";
import { Button } from "../Button";
import { IconButton } from "../IconButton";
import { useApp, useT } from "../Strings";
import { useWrite } from "../useWrite";
import { useItem } from "../drawer/useItem";
import { cn } from "../cn";
import { followUpMark, removeMark } from "@/lib/db/meetingActions";
import { excerpt, summary, noteGroup, MARK_KINDS, type MarkKind } from "@/lib/domain/notes";
import { addDays } from "@/lib/domain/myWork";
import type { NotesVM } from "@/lib/db/meetings";

type Note = NotesVM["notes"][number];
type Mark = Note["marks"][number];
const VIEWS = ["reader", "list", "timeline"] as const;
const TIMES = ["all", "7", "30", "90"] as const;
/** Mark colours (prototype MK): decision violet, task blue, info teal, roll over amber, risk red. */
const MK: Record<MarkKind, { fg: string; bg: string }> = {
  dec: { fg: "var(--cat-6)", bg: "var(--soft)" }, task: { fg: "var(--navy)", bg: "var(--sel)" }, info: { fg: "var(--st-on-tx)", bg: "var(--st-on-bg)" },
  roll: { fg: "var(--st-risk-tx)", bg: "var(--st-risk-bg)" }, risk: { fg: "var(--st-off-tx)", bg: "var(--st-off-bg)" },
};
const STATE: Record<string, string> = { shared: "on", final: "on", draft: "risk", missing: "off", not_started: "ns" };
const short = (d: string) => new Date(`${d}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });

/** Meetings › Notes (prototype vMNotes, nReader, nRead): Reader (list and the open note with its marks), List and Timeline. */
export function NotesView({ d }: { d: NotesVM }) {
  const t = useT();
  const [view, setView] = useState<(typeof VIEWS)[number]>("reader");
  const [q, setQ] = useState("");
  const [f, setF] = useState<FilterValues>({ time: "all" });
  const [sel, setSel] = useState<string | null>(null);
  const tpl = (id: string | null) => d.templates.find((x) => x.id === id);
  const list = d.notes.filter((n) => (!f.type || n.templateId === f.type) && (!f.time || f.time === "all" || n.date >= addDays(d.today, -Number(f.time)))
    && (!f.state || n.state === f.state) && (!f.marked || (f.marked === "any" ? n.marks.length > 0 : n.marks.some((m) => m.kind === f.marked)))
    && (!q || `${n.name} ${excerpt({ noteSections: n.sections, notes: n.other }, 9999)} ${n.marks.map((m) => m.text).join(" ")}`.toLowerCase().includes(q.toLowerCase())));
  const marks = list.reduce((a, n) => a + n.marks.length, 0);
  const open = list.find((n) => n.id === sel) ?? list[0];
  const groupLabel = (g: string) => (g === "week" ? t("note.g.week") : g === "soon" ? t("note.g.soon") : new Date(`${g}-01T00:00:00Z`).toLocaleDateString("en-GB", { month: "long", year: "numeric", timeZone: "UTC" }));
  const markCounts = (n: Note) => MARK_KINDS.map((k) => ({ k, n: n.marks.filter((m) => m.kind === k).length })).filter((x) => x.n);
  let last = "";
  return (
    <ContentBox boxKey="notes" title={t("note.box")} sub={t(`note.view.${view}`)}
      actions={<ViewSwitch label={t("note.box")} options={VIEWS.map((v) => ({ value: v, label: t(`note.view.${v}`) }))} value={view} onChange={(v) => setView(v as (typeof VIEWS)[number])} />}
      bar={<FilterBar filterSetId="notes" placeholder={t("note.search")} q={q} onQ={setQ} values={f} onValues={setF}
        inline={[{ key: "type", label: t("note.category"), all: t("note.allMeetings"), options: d.templates.map((x) => ({ value: x.id, label: x.name })) }, { key: "time", label: t("note.time"), options: TIMES.map((x) => ({ value: x, label: t(`note.time.${x}`) })) }]}
        filters={[{ key: "marked", label: t("note.marked"), options: [{ value: "any", label: t("note.hasMarks") }, ...MARK_KINDS.map((k) => ({ value: k, label: t(`note.mk.${k}`) }))] }, { key: "state", label: t("plan.col.status"), options: ["shared", "final", "draft", "missing"].map((s) => ({ value: s, label: t(`note.st.${s}`) })) }]}
        count={t("note.count", { n: list.length, m: marks })} />}>
      {view === "reader" && (
        <div className="grid grid-cols-[minmax(0,330px)_minmax(0,1fr)] items-start gap-4 pt-3">
          <nav aria-label={t("note.box")} className="flex max-h-[78vh] flex-col overflow-y-auto rounded-box border border-bd">
            {list.map((n) => {
              const g = noteGroup(n.date, d.today); const head = g !== last ? <div className="kicker bg-[var(--bg)] px-3 py-1.5">{groupLabel(g)}</div> : null; last = g;
              const on = open?.id === n.id;
              return (
                <div key={n.id}>{head}
                  <button type="button" aria-pressed={on} data-note={n.name} onClick={() => setSel(n.id)} className={cn("flex w-full flex-col gap-1 border-b border-bd-2 px-3 py-2.5 text-left hover:bg-soft", on && "bg-sel")} style={on ? { boxShadow: "inset 3px 0 0 var(--navy)" } : undefined}>
                    <span className="flex items-center gap-1.5 text-[12.5px] text-t2"><i aria-hidden className="h-2 w-2 rounded-sm" style={{ background: `var(--cat-${tpl(n.templateId)?.color ?? 0})` }} />{tpl(n.templateId)?.name} · {short(n.date)}</span>
                    <b className="text-[14.5px] text-ink">{n.name}</b>
                    <span className="line-clamp-2 text-[13px] text-t2">{excerpt({ noteSections: n.sections, notes: n.other }, 110) || t("note.none")}</span>
                    {markCounts(n).length > 0 && <span className="flex flex-wrap gap-1">{markCounts(n).map((x) => <span key={x.k} className="rounded px-1.5 py-0.5 text-[11.5px] font-semibold" style={{ background: MK[x.k].bg, color: MK[x.k].fg }}>{t(`note.mkN.${x.k}`, { n: x.n })}</span>)}</span>}
                  </button>
                </div>
              );
            })}
            {!list.length && <p className="m-0 p-4 text-mut">{t("note.noMatch")}</p>}
          </nav>
          {open ? <Reader d={d} n={open} /> : <p className="text-mut">{t("note.pick")}</p>}
        </div>
      )}
      {view === "list" && <DataTable label={t("note.box")} rows={list} rowKey={(n) => n.id} columns={[
        { key: "n", header: t("mtg.meeting"), sort: (n) => n.name, cell: (n) => <button type="button" onClick={() => { setSel(n.id); setView("reader"); }} className="text-left font-semibold text-ink hover:text-navy">{n.name}</button> },
        { key: "d", header: t("mtg.date"), sort: (n) => n.date, cell: (n) => short(n.date) },
        { key: "t", header: t("mtg.type"), cell: (n) => <span className="flex items-center gap-2"><i aria-hidden className="h-2.5 w-2.5 rounded-full" style={{ background: `var(--cat-${tpl(n.templateId)?.color ?? 0})` }} />{tpl(n.templateId)?.name}</span> },
        { key: "b", header: t("note.taker"), cell: (n) => d.people[n.noteBy ?? ""]?.name ?? "—" },
        { key: "s", header: t("plan.col.status"), cell: (n) => <State s={n.state} /> },
        { key: "m", header: t("note.marks"), align: "right", cell: (n) => n.marks.length || "—" },
        { key: "a", header: t("mtg.st.actions"), align: "right", cell: (n) => n.actions },
        { key: "x", header: t("mtg.st.decisions"), align: "right", cell: (n) => n.decisions },
        { key: "e", header: t("note.summary"), cell: (n) => <span className="text-[13px] text-t2">{excerpt({ noteSections: n.sections, notes: n.other }, 90)}</span> },
      ]} />}
      {view === "timeline" && (() => {
        const months = [...new Set(list.map((n) => n.date.slice(0, 7)))];
        return <div className="flex flex-col gap-4 pt-3">{months.map((mo) => (
          <section key={mo}><h3 className="m-0 mb-2 text-[16px] font-bold">{groupLabel(mo)} <span className="text-[14px] font-normal text-t2">· {list.filter((n) => n.date.startsWith(mo)).length}</span></h3>
            <ol className="m-0 ml-2 flex list-none flex-col gap-3 border-l-2 border-bd p-0 pl-5">{list.filter((n) => n.date.startsWith(mo)).map((n) => (
              <li key={n.id} className="grid grid-cols-[70px_minmax(0,1fr)] gap-2"><span className="pt-1 text-[14px] font-semibold text-t2">{short(n.date)}</span>
                <button type="button" onClick={() => { setSel(n.id); setView("reader"); }} className="flex flex-col gap-1 rounded-box border border-bd border-t-4 bg-white p-3 text-left hover:shadow-pop" style={{ borderTopColor: `var(--cat-${tpl(n.templateId)?.color ?? 0})` }}>
                  <span className="text-[12.5px] text-t2">{tpl(n.templateId)?.name}</span><b className="text-[15px] text-ink">{n.name}</b>
                  <span className="text-[13.5px] text-t2">{excerpt({ noteSections: n.sections, notes: n.other }, 170) || t("note.noneStart")}</span>
                  <span className="flex items-center gap-3 text-[12.5px] text-t2"><State s={n.state} />{t("note.outcomes", { a: n.actions, d: n.decisions })}</span>
                </button></li>))}</ol>
          </section>))}</div>;
      })()}
    </ContentBox>
  );
}

function State({ s }: { s: string }) {
  const t = useT();
  const k = STATE[s] ?? "ns";
  return <span className="rounded-full px-2 py-0.5 text-[12px] font-semibold" style={{ background: `var(--st-${k}-bg)`, color: `var(--st-${k}-tx)` }}>{t(`note.st.${s}`)}</span>;
}

/** The open note (prototype nRead): heading, summary, mark filter chips, sections with their marks and follow-ups. */
function Reader({ d, n }: { d: NotesVM; n: Note }) {
  const t = useT();
  const { slug } = useApp();
  const { run } = useWrite();
  const { open } = useItem();
  const [k, setK] = useState<"all" | MarkKind>("all");
  const tp = d.templates.find((x) => x.id === n.templateId);
  const sm = summary(n.sections);
  const show = (m: Mark) => k === "all" || m.kind === k;
  const counts = MARK_KINDS.map((x) => ({ x, n: n.marks.filter((m) => m.kind === x).length })).filter((c) => c.n);
  const Block = ({ m }: { m: Mark }) => {
    const roll = m.kind === "roll" ? n.rollTo[m.id] : null;
    return (
      <div data-mark={m.text} className="my-1.5 flex items-center gap-2.5 rounded-btn border px-3 py-2" style={{ background: MK[m.kind].bg, borderColor: MK[m.kind].bg }}>
        <span className="rounded px-1.5 py-0.5 text-[11.5px] font-bold text-white" style={{ background: MK[m.kind].fg }}>{t(`note.mk.${m.kind}`)}</span>
        <span className="flex-1 text-[14px] text-ink">{m.text}</span>
        {m.kind === "task" && (m.ref ? <button type="button" onClick={() => open(`task:${m.ref}`)} className="text-[13px] font-semibold" style={{ color: "var(--st-on-tx)" }}>{t("note.done.task")}</button> : <Button onClick={() => run(() => followUpMark(slug, n.id, m.id))}>{t("note.do.task")}</Button>)}
        {m.kind === "dec" && (m.ref ? <span className="text-[13px] font-semibold" style={{ color: "var(--st-on-tx)" }}>{t("note.done.dec")}</span> : <Button onClick={() => run(() => followUpMark(slug, n.id, m.id))}>{t("note.do.dec")}</Button>)}
        {m.kind === "risk" && (m.ref ? <span className="text-[13px] font-semibold" style={{ color: "var(--st-on-tx)" }}>{t("note.done.risk")}</span> : <Button onClick={() => run(() => followUpMark(slug, n.id, m.id))}>{t("note.do.risk")}</Button>)}
        {m.kind === "roll" && roll && <span className="text-[13px] font-semibold" style={{ color: MK.roll.fg }}>{t("note.rollTo", { name: roll.name, date: short(roll.date) })}</span>}
        <IconButton icon="x" label={t("note.removeMark", { name: m.text })} onClick={() => run(() => removeMark(slug, n.id, m.id))} />
      </div>
    );
  };
  const written = n.sections.filter((s) => s.body.trim() || n.marks.some((m) => m.section === s.heading));
  const rest = n.marks.filter((m) => show(m) && !n.sections.some((s) => s.heading === m.section));
  return (
    <section aria-live="polite" data-testid="note-reader" className="flex flex-col gap-3 rounded-box border border-bd p-5">
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <span className="kicker">{t("note.eyebrow", { type: tp?.name ?? "", date: new Date(`${n.date}T00:00:00Z`).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" }), n: n.minutes })}</span>
          <h2 className="m-0 text-[22px] font-bold text-ink">{n.name}</h2>
          <span className="text-[13.5px] text-t2">{t("note.by", { name: d.people[n.noteBy ?? ""]?.name ?? "—", n: n.attendees })} · {t(`note.st.${n.state}`)}</span>
        </div>
        <Link prefetch={false} href={`/${slug}/meetings/${n.id}`} className="inline-flex h-9 items-center rounded-btn border border-navy px-3.5 text-[14.5px] font-semibold text-navy hover:bg-sel">{t("note.edit")}</Link>
        <Link prefetch={false} href={`/${slug}/meetings/${n.id}`} className="inline-flex h-9 items-center rounded-btn border border-navy px-3.5 text-[14.5px] font-semibold text-navy hover:bg-sel">{t("note.openMeeting")}</Link>
      </div>
      {sm && <div className="rounded-btn bg-soft px-4 py-3"><b className="kicker">{t("note.summaryFirst")}</b><p className="m-0 mt-1 text-[14.5px] text-ink">{sm}</p></div>}
      {counts.length > 0 && <div role="group" aria-label={t("note.showMarks")} className="flex flex-wrap gap-2">
        {[{ x: "all" as const, n: n.marks.length }, ...counts].map((c) => <button key={c.x} type="button" aria-pressed={k === c.x} onClick={() => setK(c.x)} className={cn("rounded-full border px-3 py-1 text-[13px] font-semibold", k === c.x ? "border-navy bg-navy text-white" : "border-bd text-ink hover:bg-soft")}>{c.x === "all" ? t("note.allN", { n: c.n }) : t(`note.mkN.${c.x}`, { n: c.n })}</button>)}
      </div>}
      {written.map((s) => (
        <div key={s.heading} className="border-t border-bd-2 pt-3">
          <h3 className="kicker m-0 mb-1">{s.heading}</h3>
          {k === "all" && s.body && <p className="m-0 text-[14.5px] text-ink">{s.body}</p>}
          {n.marks.filter((m) => m.section === s.heading && show(m)).map((m) => <Block key={m.id} m={m} />)}
        </div>
      ))}
      {k === "all" && n.other.trim() && <div className="border-t border-bd-2 pt-3"><h3 className="kicker m-0 mb-1">{t("note.other")}</h3><p className="m-0 text-[14.5px] text-ink">{n.other}</p></div>}
      {rest.length > 0 && <div className="border-t border-bd-2 pt-3"><h3 className="kicker m-0 mb-1">{t("note.otherMarks")}</h3>{rest.map((m) => <Block key={m.id} m={m} />)}</div>}
      {!written.length && !n.other.trim() && !rest.length && <p className="m-0 py-6 text-center text-mut">{t("note.noneYet")} <Link href={`/${slug}/meetings/${n.id}`} className="font-semibold text-navy hover:underline">{t("note.start")}</Link></p>}
    </section>
  );
}
