"use client";
import { PageHeader } from "../PageHeader";
import { ContentBox } from "../ContentBox";
import { DataTable, type Column } from "../DataTable";
import { FeedList } from "../FeedList";
import { StatusPill } from "../StatusPill";
import { PersonAvatar } from "../PersonAvatar";
import { useT } from "../Strings";
import { useItem, useItemProps } from "../drawer/useItem";
import { OverviewMore, OverviewPanel, OverviewRow, OverviewStats } from "../overview/OverviewBox";
import { WeekBars } from "../overview/Charts";
import type { SimpleHomeVM } from "@/lib/db/simple";

type People = Record<string, { name: string; initials: string; color: string; title?: string }>;
const fmtDay = (d: string | null) => (d ? new Date(`${d}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" }) : "");
const signed = (n: number | null) => (n === null ? "—" : n > 0 ? `+${n}` : String(n));
const tone = (n: number | null) => (n === null ? undefined : n > 30 ? ("ok" as const) : n >= 0 ? ("risk" as const) : ("off" as const));

function Who({ id, people }: { id: string | null; people: People }) {
  const p = id ? people[id] : null;
  if (!p) return <span className="text-mut">—</span>;
  return <span className="flex items-center gap-2"><PersonAvatar initials={p.initials} color={p.color} size={24} /><span className="truncate">{p.name}</span></span>;
}


/** Simple app › Home (mockup WS01): four answers, check-ins by week, key-result health, every team, what moved. */
export function SimpleHome({ vm, kicker, help }: { vm: SimpleHomeVM; kicker: string; help: string | null }) {
  const t = useT();
  const { open } = useItem();
  const item = useItemProps();
  const a = vm.answers;
  const answer = (key: string, value: React.ReactNode, text: string, cta?: string, act?: () => void) => (
    <OverviewPanel key={key} title={t(`sx.q.${key}`)} footer={cta && act ? <button type="button" onClick={act} className="font-semibold text-white underline-offset-2 hover:underline">{cta} →</button> : undefined}>
      <div className="text-[24px] font-bold leading-tight">{value}</div>
      <div className="min-h-[40px] text-[13.5px] text-on-navy-2">{text}</div>
    </OverviewPanel>
  );
  const moved = a.moved.first ? t(a.moved.first.text.key, { ...a.moved.first.text.vars, to: a.moved.first.text.statusKey ? t(a.moved.first.text.statusKey) : String(a.moved.first.text.vars.to ?? "") }) : t("sx.nothingMoved");
  const cols: Column<SimpleHomeVM["teams"][number]>[] = [
    { key: "name", header: t("sx.col.team"), sort: (r) => r.name, cell: (r) => <span className="flex flex-col"><b className="font-semibold">{r.name}</b><span className="text-[13px] text-t2">{t(`unitType.${r.type}`)}</span></span> },
    { key: "lead", header: t("sx.col.lead"), width: "190px", cell: (r) => <Who id={r.leadId} people={vm.people} /> },
    { key: "members", header: t("sx.col.members"), width: "100px", align: "right", sort: (r) => r.members.length, cell: (r) => r.members.length },
    { key: "krs", header: t("sx.col.krs"), width: "120px", align: "right", sort: (r) => r.krs, cell: (r) => r.krs },
    { key: "health", header: t("sx.col.health"), width: "200px", cell: (r) => r.krs ? <span className="flex gap-1.5">{r.counts.on > 0 && <StatusPill status="on_track" label={String(r.counts.on)} dot />}{r.counts.risk > 0 && <StatusPill status="at_risk" label={String(r.counts.risk)} dot />}{r.counts.off > 0 && <StatusPill status="off_track" label={String(r.counts.off)} dot />}</span> : <span className="text-[13px] text-mut">{t("sx.noKrs")}</span> },
    { key: "conf", header: t("sx.col.confidence"), width: "120px", align: "right", sort: (r) => r.confidence ?? -999, cell: (r) => <b>{signed(r.confidence)}</b> },
    { key: "checked", header: t("sx.col.checkedIn"), width: "130px", align: "right", sort: (r) => (r.krs ? r.checked / r.krs : 0), cell: (r) => (r.krs ? `${r.checked} / ${r.krs}` : "—") },
  ];
  return (
    <div data-view="simple-home">
      <PageHeader kicker={kicker} title={t("sx.home")} help={help} helpLabel={t("app.help")}
        overview={{ boxKey: "sx-home", label: t("sx.thisWeek"), double: true, summary: t("sx.companySummary", { n: a.onTrack.n, total: a.onTrack.total, c: signed(a.onTrack.confidence) }), children: (
          <>
            <OverviewRow>{[
              answer("track", t("sx.ofOnTrack", { n: a.onTrack.n, total: a.onTrack.total }), t("sx.trackText", { c: signed(a.onTrack.confidence), d: signed(a.onTrack.change) })),
              answer("needs", t("sx.nNeeds", { n: a.needs.n }), a.needs.first || t("hd.nothingWaiting")),
              answer("moved", t("sx.nUpdated", { n: a.moved.n }), t("sx.movedText", { first: moved, m: a.moved.missing }), t("sx.seeFeed"), () => document.querySelector("[data-box=sx-moved]")?.scrollIntoView({ behavior: "smooth" })),
              answer("look", a.look ? a.look.name : t("sx.allGood"), a.look ? t("sx.lookText", { p: a.look.progress, s: t(`status.${a.look.status}`), o: a.look.objective }) : t("sx.allGoodText"), t("sx.openDetail"), () => a.look && open(`key_result:${a.look.id}`)),
            ]}</OverviewRow>
            <OverviewMore>{[
              <OverviewPanel key="weeks" title={t("sx.checkinsByWeek")}><WeekBars weeks={vm.weeks} label={t("sx.checkinsByWeek")} title={(w) => t("sx.weekTitle", { on: w.on, risk: w.risk, off: w.off })} /></OverviewPanel>,
              <OverviewPanel key="health" title={t("sx.krHealth")}><OverviewStats items={[
                { value: vm.counts.on, label: t("status.on_track"), tone: "ok" }, { value: vm.counts.risk, label: t("status.at_risk"), tone: "risk" }, { value: vm.counts.off, label: t("status.off_track"), tone: "off" }, { value: signed(a.onTrack.confidence), label: t("sx.confidence"), tone: tone(a.onTrack.confidence) },
              ]} /></OverviewPanel>,
            ]}</OverviewMore>
          </>
        ) }} />
      <ContentBox boxKey="sx-teams" title={t("sx.teams")} sub={t("sx.teamsSub", { n: vm.teams.length })}>
        <DataTable label={t("sx.teams")} columns={cols} rows={vm.teams} rowKey={(r) => r.id} />
      </ContentBox>
      <ContentBox boxKey="sx-moved" title={t("hd.moved")}>
        <FeedList label={t("hd.moved")} empty={t("hd.nothingMoved")} rowKey={(m) => m.id} groups={[{ key: "week", title: t("sx.recently"), items: vm.moved }]}
          renderRow={(m) => {
            const p = m.actorId ? vm.people[m.actorId] : null;
            return (
              <div {...item(m.key)} className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-2.5 rounded-btn px-3.5 py-3 text-[14px]">
                {p ? <PersonAvatar initials={p.initials} color={p.color} size={26} /> : <span />}
                <span className="flex flex-col"><b className="font-semibold">{t(m.text.key, { ...m.text.vars, to: m.text.statusKey ? t(m.text.statusKey) : String(m.text.vars.to ?? "") })}</b><span className="text-[13px] text-t2">{p?.name ?? ""} · {fmtDay(m.at)}</span></span>
              </div>
            );
          }} />
      </ContentBox>
    </div>
  );
}

