"use client";
import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { ContentBox } from "../ContentBox";
import { FilterBar, type FilterValues } from "../FilterBar";
import { ViewSwitch } from "../ViewSwitch";
import { DataTable } from "../DataTable";
import { KanbanBoard } from "../KanbanBoard";
import { StatusPill } from "../StatusPill";
import { PersonAvatar } from "../PersonAvatar";
import { IconButton } from "../IconButton";
import { OverviewRow, OverviewPanel } from "../overview/OverviewBox";
import { BarList } from "../overview/Charts";
import { useApp, useT } from "../Strings";
import { cn } from "../cn";
import type { AllMeetingsVM } from "@/lib/db/meetings";
import type { Status } from "@/lib/domain/enums";

const VIEWS = ["rhythm", "list", "calendar", "board"] as const;
const dateLabel = (d: string) => new Date(`${d}T00:00:00Z`).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });
const mStatus = (s: string): Status => (s === "held" ? "completed" : s === "cancelled" ? "off_track" : "not_started");
const cat = (i: number) => `var(--cat-${i})`;

/** Meetings overview (prototype ov meetings): next 30 days by type, recent meeting ratings, what is open from meetings. */
export function MeetingsOverview({ d }: { d: AllMeetingsVM }) {
  const t = useT();
  const { slug } = useApp();
  const router = useRouter();
  const tpl = (id: string) => d.templates.find((x) => x.id === id);
  const mx = Math.max(1, ...d.overview.next30.map((x) => x.n));
  const o = d.overview.open;
  const omx = Math.max(1, o.actions, o.overdue, o.toVote, o.issues);
  const rate = (r: number) => (r >= 8 ? "var(--ov-good)" : r >= 6.5 ? "var(--ov-warn)" : "var(--ov-off)");
  return (
    <OverviewRow>{[
      <OverviewPanel key="next" title={t("mtg.ov.next30")}><BarList rows={d.overview.next30.map((x) => ({ id: x.id, name: tpl(x.id)?.name ?? "", value: Math.round((x.n / mx) * 100), text: String(x.n), color: "var(--ov-on)" }))} /></OverviewPanel>,
      <OverviewPanel key="rate" title={t("mtg.ov.ratings")}><BarList rows={d.overview.ratings.map((x) => ({ id: x.id, name: x.name, value: x.rating * 10, text: x.rating.toFixed(1), color: rate(x.rating) }))} onPick={(id) => router.push(`/${slug}/meetings/${id}`)} pickLabel={(name) => t("mtg.ov.openMeeting", { name })} /></OverviewPanel>,
      <OverviewPanel key="open" title={t("mtg.ov.open")}><BarList rows={[
        { id: "actions", name: t("mtg.ov.actionsOpen"), value: (o.actions / omx) * 100, text: String(o.actions), color: "var(--ov-on)" },
        { id: "overdue", name: t("mtg.ov.actionsOverdue"), value: (o.overdue / omx) * 100, text: String(o.overdue), color: "var(--ov-off)" },
        { id: "vote", name: t("mtg.ov.toVote"), value: (o.toVote / omx) * 100, text: String(o.toVote), color: "var(--ov-warn)" },
        { id: "issues", name: t("mtg.ov.issues"), value: (o.issues / omx) * 100, text: String(o.issues), color: "var(--ov-warn)" },
      ]} onPick={(id) => router.push(`/${slug}/meetings/${id === "issues" ? "issues" : "actions"}`)} pickLabel={(name) => t("mtg.ov.openList", { name })} /></OverviewPanel>,
    ]}</OverviewRow>
  );
}

/** Meetings › All meetings (prototype vMeetings): Rhythm (rituals × 13 weeks with the selected ritual), List, Calendar and Board. */
export function AllMeetings({ d }: { d: AllMeetingsVM }) {
  const t = useT();
  const { slug } = useApp();
  const router = useRouter(); const path = usePathname(); const params = useSearchParams();
  const view = (VIEWS as readonly string[]).includes(params.get("view") ?? "") ? (params.get("view") as (typeof VIEWS)[number]) : "rhythm";
  const setView = (v: string) => { const q = new URLSearchParams(params); if (v === "rhythm") q.delete("view"); else q.set("view", v); router.replace(`${path}?${q}`, { scroll: false }); };
  const [q, setQ] = useState("");
  const [f, setF] = useState<FilterValues>({ show: "upcoming" });
  const tpl = (id: string | null) => d.templates.find((x) => x.id === id);
  const who = (id: string | null) => { const p = id ? d.people[id] : null; return p ? <span className="flex items-center gap-2"><PersonAvatar initials={p.initials} color={p.color} size={22} />{p.name}</span> : "—"; };
  const ms = d.meetings.filter((m) => (!q || `${m.name} ${tpl(m.templateId)?.name ?? ""}`.toLowerCase().includes(q.toLowerCase()))
    && (!f.type || m.templateId === f.type) && (f.show === "all" || (f.show === "past" ? m.date < d.today : f.show === "upcoming" || !f.show ? m.date >= d.today : true)));
  const rituals = d.templates.filter((x) => (!q || `${x.name} ${x.cadence} ${x.purpose}`.toLowerCase().includes(q.toLowerCase())) && (!f.cadence || x.cadence === f.cadence));
  const bar = view === "rhythm"
    ? <FilterBar filterSetId="meetings-rhythm" placeholder={t("mtg.searchRituals")} q={q} onQ={setQ} values={f} onValues={setF}
        inline={[{ key: "cadence", label: t("mtg.cadence"), all: t("mtg.allCadences"), options: [...new Set(d.templates.map((x) => x.cadence))].map((c) => ({ value: c, label: c })) }]}
        count={t("mtg.ritualsN", { n: rituals.length })} action={<Link prefetch={false} href={`/${slug}/meetings/templates`} className="inline-flex h-9 items-center rounded-btn bg-navy px-3.5 text-[14.5px] font-semibold text-white hover:opacity-90">{t("mtg.newRitual")}</Link>} />
    : <FilterBar filterSetId="meetings" placeholder={t("mtg.search")} q={q} onQ={setQ} values={f} onValues={setF}
        inline={[{ key: "show", label: t("mtg.show"), options: ["upcoming", "past", "all"].map((x) => ({ value: x, label: t(`mtg.show.${x}`) })) }]}
        filters={[{ key: "type", label: t("mtg.type"), options: d.templates.map((x) => ({ value: x.id, label: x.name })) }]}
        count={t("mtg.meetingsN", { n: ms.length })} />;
  return (
    <ContentBox boxKey="meetings" title={t("mtg.box")} sub={t(`mtg.view.${view}`)}
      actions={<ViewSwitch label={t("mtg.box")} options={VIEWS.map((v) => ({ value: v, label: t(`mtg.view.${v}`) }))} value={view} onChange={setView} />} bar={bar}>
      {view === "rhythm" && <Rhythm d={d} rituals={rituals} />}
      {view === "list" && <DataTable label={t("mtg.box")} rows={ms} rowKey={(r) => r.id} columns={[
        { key: "d", header: t("mtg.date"), sort: (r) => r.date + r.time, cell: (r) => <span className="whitespace-nowrap">{dateLabel(r.date)}{r.time ? ` · ${r.time}` : ""}</span> },
        { key: "n", header: t("mtg.meeting"), sort: (r) => r.name, cell: (r) => <Link href={`/${slug}/meetings/${r.id}`} className="font-semibold text-ink hover:text-navy">{r.name}</Link> },
        { key: "t", header: t("mtg.type"), cell: (r) => <span className="flex items-center gap-2 text-t2"><i aria-hidden className="h-2.5 w-2.5 rounded-full" style={{ background: cat(tpl(r.templateId)?.color ?? 0) }} />{tpl(r.templateId)?.name}</span> },
        { key: "c", header: t("mtg.chair"), cell: (r) => who(r.chairId) },
        { key: "a", header: t("mtg.outcomes"), cell: (r) => <span className="text-[13px] text-t2">{[r.actions ? t("mtg.actionsN", { n: r.actions }) : "", r.decisions ? t("mtg.decisionsN", { n: r.decisions }) : ""].filter(Boolean).join(" · ")}</span> },
        { key: "s", header: t("plan.col.status"), cell: (r) => <StatusPill status={mStatus(r.status)} label={t(`mtgStatus.${r.status}`)} /> },
      ]} />}
      {view === "calendar" && <Calendar d={d} rows={ms.length || f.show !== "upcoming" ? ms : d.meetings} />}
      {view === "board" && <KanbanBoard label={t("mtg.box")} cards={ms} cardKey={(m) => m.id} column={(m) => m.templateId ?? ""}
        columns={d.templates.filter((x) => ms.some((m) => m.templateId === x.id)).map((x) => ({ value: x.id, label: x.name }))}
        renderCard={(m) => <Link href={`/${slug}/meetings/${m.id}`} data-meeting={m.name} className="flex flex-col gap-1 text-[14px]"><b className="font-semibold text-ink">{m.name}</b><span className="text-[12.5px] text-mut">{dateLabel(m.date)}{m.time ? ` · ${m.time}` : ""} · {d.people[m.chairId ?? ""]?.name ?? ""}</span><StatusPill status={mStatus(m.status)} label={t(`mtgStatus.${m.status}`)} /></Link>} />}
    </ContentBox>
  );
}

/** Rituals × the quarter's 13 weeks (prototype vLRhythm), with rhythm stats and the selected ritual's next agenda. */
function Rhythm({ d, rituals }: { d: AllMeetingsVM; rituals: AllMeetingsVM["templates"] }) {
  const t = useT();
  const { slug } = useApp();
  const [sel, setSel] = useState<string | null>(null);
  const s = rituals.find((x) => x.id === sel) ?? rituals.find((x) => x.next && x.cadence === "Monthly") ?? rituals[0];
  const next = s?.next ? d.meetings.find((m) => m.id === s.next) : undefined;
  const cells = (id: string) => d.weeks.map((w, i) => d.meetings.filter((m) => m.templateId === id && m.inQuarter && m.date >= w && (i === 12 || m.date < d.weeks[i + 1]!)));
  return (
    <div className="grid grid-cols-[minmax(0,1fr)_300px] items-start gap-4 pt-3">
      <section className="overflow-hidden rounded-box border border-bd" aria-label={t("mtg.rhythm.box")}>
        <table className="w-full border-collapse text-[13.5px]">
          <thead><tr className="border-b border-bd">
            <th className="w-[230px] px-3 py-2.5 text-left"><span className="kicker">{t("mtg.ritualQ")}</span></th>
            {d.weeks.map((w, i) => <th key={w} title={dateLabel(w)} className={cn("px-0.5 py-2.5 text-center text-[12px] font-bold", i === d.current ? "bg-navy text-white" : "text-ink")}>{t("mtg.week", { n: i + 1 })}</th>)}
          </tr></thead>
          <tbody>{rituals.map((r) => (
            <tr key={r.id} data-row={r.name} aria-selected={r.id === s?.id} onClick={() => setSel(r.id)} className={cn("cursor-pointer border-b border-bd-2 hover:bg-soft", r.id === s?.id && "bg-sel")} style={r.id === s?.id ? { boxShadow: "inset 3px 0 0 var(--navy)" } : undefined}>
              <td className="px-3 py-2"><button type="button" onClick={() => setSel(r.id)} className="text-left"><b className="block font-semibold text-ink">{r.name}</b><span className="text-[12.5px] text-mut">{t("mtg.cadenceMin", { cadence: r.cadence, n: r.minutes })}</span></button></td>
              {cells(r.id).map((c, i) => (
                <td key={i} className={cn("px-0.5 py-2 text-center", i === d.current && "bg-sel/60")}>
                  {c.slice(0, 1).map((m) => <Link key={m.id} href={`/${slug}/meetings/${m.id}`} aria-label={`${m.name} · ${dateLabel(m.date)}`} title={`${m.name} · ${dateLabel(m.date)}`}
                    className="mx-auto block h-4 w-4 rounded-[4px] outline-none hover:ring-2 hover:ring-navy focus-visible:ring-2 focus-visible:ring-navy" style={{ background: cat(r.color), opacity: m.date < d.today ? 0.45 : 1 }} />)}
                </td>
              ))}
            </tr>
          ))}</tbody>
        </table>
        <div className="grid grid-cols-4 gap-4 border-t border-bd bg-[var(--bg)] px-4 py-3" data-testid="rhythm-stats">
          {[[t("mtg.st.health"), `${d.stats.health}%`, t("mtg.st.healthSub")], [t("mtg.st.decisions"), String(d.stats.decisions), t("mtg.st.decisionsSub")], [t("mtg.st.actions"), t("mtg.st.actionsOpen", { n: d.stats.actionsOpen }), t("mtg.st.actionsDone", { n: d.stats.actionsDone })], [t("mtg.st.written"), String(d.stats.writtenBack), t("mtg.st.writtenSub")]].map(([k, v, sub]) => (
            <div key={k} className="flex flex-col"><span className="kicker">{k}</span><b className="text-[22px] text-navy">{v}</b><span className="text-[12.5px] text-t2">{sub}</span></div>
          ))}
        </div>
      </section>
      {s && (
        <aside className="flex flex-col gap-2 rounded-box border border-bd p-4" aria-label={t("mtg.selected")} data-testid="ritual-detail">
          <span className="kicker">{t("mtg.selected")}</span>
          <b className="text-[18px] text-ink">{s.name}</b>
          <span className="text-[13px] text-t2">{t("mtg.ritualMeta", { cadence: s.cadence, n: s.minutes, chair: s.chair })}</span>
          <p className="m-0 text-[14px] text-ink">{s.purpose}</p>
          {next ? (
            <>
              <span className="kicker mt-2">{t("mtg.nextOf", { name: next.name, date: dateLabel(next.date) })}</span>
              <ol className="m-0 flex list-none flex-col p-0">{s.agenda.slice(0, 6).map((a, i) => (
                <li key={i} className="border-b border-bd-2 py-1.5 text-[13.5px]">{i + 1}. {a.title}{a.source && <b className="ml-1 text-[12px] text-navy">{t("mtg.fromPlan")}</b>}</li>
              ))}</ol>
              <div className="mt-1 flex gap-2">
                <Link prefetch={false} href={`/${slug}/meetings/${next.id}`} className="inline-flex h-9 items-center rounded-btn border border-navy px-3.5 text-[14.5px] font-semibold text-navy hover:bg-sel">{t("mtg.prepare")}</Link>
                <Link prefetch={false} href={`/${slug}/meetings/${next.id}`} className="inline-flex h-9 items-center rounded-btn bg-navy px-3.5 text-[14.5px] font-semibold text-white hover:opacity-90">{t("mtg.startLive")}</Link>
              </div>
            </>
          ) : <span className="text-[13px] text-mut">{t("mtg.noNext")}</span>}
          <p className="m-0 mt-1 text-[12.5px] text-t2">{t("mtg.writeBack")}</p>
        </aside>
      )}
    </div>
  );
}

/** Month grid of meetings. */
function Calendar({ d, rows }: { d: AllMeetingsVM; rows: AllMeetingsVM["meetings"] }) {
  const t = useT();
  const { slug } = useApp();
  const [m, setM] = useState(d.today.slice(0, 7));
  const first = new Date(`${m}-01T00:00:00Z`);
  const lead = (first.getUTCDay() + 6) % 7;
  const days = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0)).getUTCDate();
  const shift = (n: number) => { const x = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + n, 1)); setM(x.toISOString().slice(0, 7)); };
  const color = (id: string | null) => cat(d.templates.find((x) => x.id === id)?.color ?? 0);
  return (
    <div className="pt-2">
      <div className="mb-2 flex items-center gap-3"><IconButton icon="chevron-left" label={t("mtg.prev")} onClick={() => shift(-1)} /><b className="text-[16px]">{first.toLocaleDateString("en-GB", { month: "long", year: "numeric", timeZone: "UTC" })}</b><IconButton icon="chevron-right" label={t("mtg.next")} onClick={() => shift(1)} /></div>
      <div className="grid grid-cols-7 gap-px overflow-hidden rounded-btn border border-bd bg-[var(--bd)]">
        {["mon", "tue", "wed", "thu", "fri", "sat", "sun"].map((x) => <div key={x} className="bg-soft px-2 py-1.5 text-[12px] font-bold uppercase text-mut">{t(`day.${x}`)}</div>)}
        {Array.from({ length: lead }, (_, i) => <div key={`x${i}`} className="min-h-[96px] bg-[var(--bg)]" />)}
        {Array.from({ length: days }, (_, i) => {
          const ds = `${m}-${String(i + 1).padStart(2, "0")}`;
          return <div key={ds} data-day={ds} className={cn("min-h-[96px] bg-white p-1.5", ds === d.today && "ring-2 ring-inset ring-navy")}><div className="text-[12px] font-semibold text-mut">{i + 1}</div>
            {rows.filter((r) => r.date === ds).map((r) => <Link key={r.id} href={`/${slug}/meetings/${r.id}`} className="mb-0.5 flex items-center gap-1 truncate rounded bg-sel px-1.5 py-0.5 text-[12px] font-semibold text-navy"><i aria-hidden className="h-2 w-2 shrink-0 rounded-full" style={{ background: color(r.templateId) }} />{r.time ? `${r.time} ` : ""}{r.name}</Link>)}
          </div>;
        })}
      </div>
    </div>
  );
}
