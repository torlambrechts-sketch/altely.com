"use client";
import { useState } from "react";
import { useRouter, useSearchParams, usePathname } from "next/navigation";
import { PageHeader } from "../PageHeader";
import { ContentBox } from "../ContentBox";
import { DataTable, type Column } from "../DataTable";
import { FeedList } from "../FeedList";
import { KanbanBoard } from "../KanbanBoard";
import { SectionTabs } from "../SectionTabs";
import { StatusPill } from "../StatusPill";
import { ProgressBar } from "../ProgressBar";
import { PersonAvatar } from "../PersonAvatar";
import { Button } from "../Button";
import { IconButton } from "../IconButton";
import { Field, Select, TextArea, TextInput } from "../Field";
import { ListEditor, type EditRow } from "../ListEditor";
import { ConfirmDelete } from "../Modal";
import { OverviewMore, OverviewPanel, OverviewStats } from "../overview/OverviewBox";
import { WeekBars } from "../overview/Charts";
import { useApp, useT } from "../Strings";
import { useToast } from "../Toast";
import { useWrite } from "../useWrite";
import { useItemProps } from "../drawer/useItem";
import { addBacklogItem, addCommitment, deleteTeamRow, moveBacklogItem, postStandup, saveCharter, setCommitmentStatus, signCharter } from "@/lib/db/teamActions";
import { checkInKeyResult } from "@/lib/db/strategyActions";
import { BACKLOG_LANES, COMMITMENT_STATUSES, STATUSES, TEAM_STAGES, type Status } from "@/lib/domain/enums";
import { NOW_LIMIT } from "@/lib/domain/teams";
import type { TeamSpaceVM } from "@/lib/db/teams";
import type { Result } from "@/lib/db/actions";
import { cn } from "../cn";

const TABS = ["overview", "standup", "checkin", "backlog", "rhythm", "charter"] as const;
type Tab = (typeof TABS)[number];
const signed = (n: number | null) => (n === null ? "—" : n > 0 ? `+${n}` : String(n));
const fmtDay = (d: string | null) => (d ? new Date(`${d}T00:00:00Z`).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" }) : "");
const CS_TONE = { open: "not_started", kept: "on_track", renegotiated: "active", missed: "off_track", blocked: "at_risk" } as const;
type Del = { table: "standups" | "commitments" | "backlogItems"; id: string; name: string } | null;

/** Teams › Team space (mockups WT03, WT05, WT10–WT12, HP06, HP07): one team, its part of the company strategy and its rhythm. */
export function TeamSpace({ vm, help }: { vm: TeamSpaceVM; help: string | null }) {
  const t = useT();
  const { slug } = useApp();
  const router = useRouter();
  const path = usePathname();
  const params = useSearchParams();
  const tab: Tab = (TABS as readonly string[]).includes(params.get("tab") ?? "") ? (params.get("tab") as Tab) : "overview";
  const setTab = (v: string) => router.replace(v === "overview" ? path : `${path}?tab=${v}`, { scroll: false });
  const { run } = useWrite();
  const toast = useToast();
  const [del, setDel] = useState<Del>(null);
  const write = async (p: Promise<Result>) => { const r = await run(p); if (!r.ok) toast({ text: r.message }); return r; };
  const tm = vm.team;
  const st = vm.stats;
  const who = (id: string | null, size = 24) => {
    const p = id ? vm.people[id] : null;
    return p ? <span className="flex items-center gap-2"><PersonAvatar initials={p.initials} color={p.color} size={size} /><span className="truncate">{p.name}</span></span> : <span className="text-mut">—</span>;
  };
  const ctx: Ctx = { vm, t, who, write, setDel, slug };
  return (
    <div data-view="team-space">
      <PageHeader kicker={`${t("tm.teams")} · ${t(`tm.kind.${tm.kind}`)}${tm.parent ? ` · ${tm.parent}` : ""}`} title={tm.name} help={help} helpLabel={t("app.help")}
        meta={<StatusPill status={tm.kind === "dynamic" ? "invited" : "inactive"} label={t(`tm.kind.${tm.kind}`)} />}
        actions={<Button onClick={() => router.push(`/${slug}/s/teams`)}>{t("tm.allTeams")}</Button>}
        overview={{ boxKey: "tm-space", label: t("tm.atGlance"), double: true, summary: t("tm.spaceSummary", { n: st.krs, c: signed(st.confidence), k: st.kept === null ? "—" : `${st.kept} %` }), children: (
          <>
            <OverviewStats items={[
              { value: vm.members.length, label: t("sx.col.members") },
              { value: st.krs, label: t("tm.col.teamKrs"), sub: t("tm.plusCompany", { n: vm.strategy.company.length }) },
              { value: signed(st.confidence), label: t("sx.confidence"), tone: st.confidence === null ? undefined : st.confidence > 30 ? "ok" : st.confidence >= 0 ? "risk" : "off" },
              { value: `${st.checked} / ${st.total}`, label: t("sx.checkedThisWeek") },
              { value: st.kept === null ? "—" : `${st.kept} %`, label: t("tm.col.kept") },
            ]} />
            {tm.kind === "dynamic" && (
              <div className="mt-4 flex items-center gap-3 border-t border-white/15 pt-4 text-[13.5px]" data-testid="lifecycle">
                <b>{t("tm.lifecycle")}</b>
                {TEAM_STAGES.map((s, i) => <span key={s} className={cn("rounded-btn px-2.5 py-1", i < tm.life.index ? "bg-white/15" : i === tm.life.index ? "bg-white font-bold text-navy" : "text-on-navy-2")}>{t(`tm.stage.${s}`)}</span>)}
                <span className="ml-auto text-on-navy-2">{t("tm.dynamicMeta", { s: vm.people[tm.sponsorId ?? ""]?.name ?? "—", from: tm.startsOn ?? "", to: tm.endsOn ?? "", d: tm.life.daysLeft ?? 0 })}</span>
              </div>
            )}
            <OverviewMore>{[
              <OverviewPanel key="kept" title={t("tm.keptByWeek")}><WeekBars weeks={vm.rhythm.map((w, i) => ({ index: i + 1, on: w.kept, risk: w.renegotiated, off: w.missed + w.blocked }))} label={t("tm.keptByWeek")} title={(w) => t("tm.weekBar", { k: w.on, r: w.risk, m: w.off })} /></OverviewPanel>,
              <OverviewPanel key="pillars" title={t("tm.pillars")}><span className="text-[14px]">{vm.pillars.join(" · ") || "—"}</span></OverviewPanel>,
            ]}</OverviewMore>
          </>
        ) }} />
      <div className="mb-4"><SectionTabs label={t("tm.space")} tabs={TABS.map((x) => ({ value: x, label: t(`tm.tab.${x}`) }))} value={tab} onChange={setTab} /></div>
      {tab === "overview" && <OverviewTab c={ctx} />}
      {tab === "standup" && <StandupTab c={ctx} />}
      {tab === "checkin" && <CheckinTab c={ctx} />}
      {tab === "backlog" && <BacklogTab c={ctx} />}
      {tab === "rhythm" && <RhythmTab c={ctx} />}
      {tab === "charter" && <CharterTab c={ctx} />}
      <ConfirmDelete open={!!del} onOpenChange={(o) => !o && setDel(null)} title={t("tm.deleteTitle")} body={t("tm.deleteBody", { name: del?.name ?? "" })}
        onConfirm={async () => { if (del) await write(deleteTeamRow(slug, del.table, del.id)); setDel(null); }} />
    </div>
  );
}

type Ctx = { vm: TeamSpaceVM; t: ReturnType<typeof useT>; who: (id: string | null, size?: number) => React.ReactNode; write: (p: Promise<Result>) => Promise<Result>; setDel: (d: Del) => void; slug: string };
type Kr = TeamSpaceVM["krs"][number];

/** Overview: the team's part of the company strategy, its OKRs and its people. */
function OverviewTab({ c }: { c: Ctx }) {
  const { vm, t, who } = c;
  const item = useItemProps();
  const krCols: Column<Kr>[] = [
    { key: "name", header: t("sx.col.kr"), sort: (r) => r.name, cell: (r) => <span className="flex min-w-0 flex-col"><b className="font-semibold">{r.name}</b><span className="truncate text-[13px] text-t2">{r.objective}</span></span> },
    { key: "role", header: t("tm.col.relation"), width: "160px", cell: (r) => <StatusPill status={r.mine ? "inactive" : r.role === "owner" ? "active" : "invited"} label={r.mine ? t("tm.rel.team") : t(`tm.rel.${r.role}`)} /> },
    { key: "owner", header: t("sx.col.owner"), width: "170px", cell: (r) => who(r.ownerId) },
    { key: "progress", header: t("tm.col.progress"), width: "200px", sort: (r) => r.progress, cell: (r) => <span className="flex items-center gap-2"><ProgressBar value={r.progress} status={r.status as Status} width={100} label={r.name} /><span className="text-[13px] text-t2">{r.current} / {r.target}{r.unitLabel ? ` ${r.unitLabel}` : ""}</span></span> },
    { key: "status", header: t("tm.col.status"), width: "120px", sort: (r) => r.status, cell: (r) => <StatusPill status={r.status as Status} label={t(`status.${r.status}`)} dot /> },
  ];
  const memCols: Column<TeamSpaceVM["members"][number]>[] = [
    { key: "who", header: t("tm.col.person"), sort: (r) => vm.people[r.id]?.name ?? "", cell: (r) => <span className="flex items-center gap-2">{who(r.id)}{r.lead && <StatusPill status="active" label={t("sx.lead")} />}</span> },
    { key: "home", header: t("tm.col.home"), cell: (r) => <span className="text-[13px] text-t2">{r.home ?? t("tm.homeHere")}</span> },
    { key: "owned", header: t("tm.col.owns"), width: "120px", align: "right", sort: (r) => r.owned, cell: (r) => r.owned },
    { key: "due", header: t("tm.col.checkin"), width: "130px", cell: (r) => (r.owned === 0 ? <span className="text-mut">—</span> : r.due ? <StatusPill status="at_risk" label={t("tm.nDue", { n: r.due })} /> : <StatusPill status="on_track" label={t("tm.checked")} />) },
    { key: "standup", header: t("tm.col.standup"), width: "120px", cell: (r) => <span className="text-[13px] text-t2">{t(r.posted ? "tm.posted" : "tm.notYet")}</span> },
  ];
  return (
    <>
      {vm.team.kind === "dynamic" && vm.team.mission && (
        <ContentBox boxKey="tm-mission" title={t("tm.mission")}>
          <p className="m-0 px-2.5 py-2 text-[18px] font-semibold leading-snug text-ink">{vm.team.mission}</p>
        </ContentBox>
      )}
      <ContentBox boxKey="tm-strategy" title={t("tm.ourPart")} sub={vm.pillars.length ? t("tm.pillarsLine", { p: vm.pillars.join(" · ") }) : undefined}>
        <h3 className="m-0 px-2.5 pt-2 text-[13px] font-extrabold uppercase tracking-[.08em] text-navy">{t("tm.ourObjectives")}</h3>
        {vm.strategy.objectives.length ? (
          <ul className="m-0 list-none p-0">
            {vm.strategy.objectives.map((o) => (
              <li key={o.id} {...item(`objective:${o.id}`)} className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)] items-center gap-3 rounded-btn border-b border-bd-2 px-2.5 py-3 text-[14.5px]">
                <b className="font-semibold">{o.name}</b>
                <span className="text-[13.5px] text-t2">{o.supports ? t("tm.supportsObj", { o: o.supports }) : t("tm.supportsNone")}{o.pillar ? ` · ${o.pillar}` : ""}</span>
              </li>
            ))}
          </ul>
        ) : <p className="m-0 px-2.5 py-3 text-[13.5px] text-t2">{t("tm.noObjectives")}</p>}
        <h3 className="m-0 px-2.5 pt-4 text-[13px] font-extrabold uppercase tracking-[.08em] text-navy">{t("tm.companyKrs")}</h3>
        {vm.strategy.company.length
          ? <DataTable label={t("tm.companyKrs")} columns={krCols} rows={vm.krs.filter((k) => !k.mine)} rowKey={(r) => r.id} itemKey={(r) => `key_result:${r.id}`} />
          : <p className="m-0 px-2.5 py-3 text-[13.5px] text-t2">{t("tm.noCompanyKrs")}</p>}
      </ContentBox>
      <ContentBox boxKey="tm-okrs" title={t("tm.teamOkrs")} sub={t("tm.teamOkrsSub", { n: vm.krs.filter((k) => k.mine).length })}>
        {vm.krs.some((k) => k.mine) ? <DataTable label={t("tm.teamOkrs")} columns={krCols} rows={vm.krs.filter((k) => k.mine)} rowKey={(r) => r.id} itemKey={(r) => `key_result:${r.id}`} /> : <p className="m-0 px-2 py-6 text-center text-mut">{t("tm.noTeamKrs")}</p>}
      </ContentBox>
      <ContentBox boxKey="tm-people" title={t("tm.people")} sub={t("tm.peopleSub")}>
        <DataTable label={t("tm.people")} columns={memCols} rows={vm.members} rowKey={(r) => r.id} />
      </ContentBox>
    </>
  );
}

/** Standup (WT10): async done / next / blocked, linked to a key result; answers by day. */
function StandupTab({ c }: { c: Ctx }) {
  const { vm, t, who, write, slug, setDel } = c;
  const [f, setF] = useState({ done: "", next: "", blocked: "", keyResultId: "" });
  const post = async () => { const r = await write(postStandup(slug, vm.team.id, { ...f, keyResultId: f.keyResultId || null })); if (r.ok) setF({ done: "", next: "", blocked: "", keyResultId: "" }); };
  const days = [...new Set(vm.standups.map((s) => s.day))];
  return (
    <div className="grid items-start gap-x-5" style={{ gridTemplateColumns: "minmax(0,1fr) 380px" }}>
      <ContentBox boxKey="tm-standup-feed" title={t("tm.tab.standup")} sub={t("tm.standupSub", { n: vm.standups.filter((s) => s.day === vm.today).length, m: vm.members.length })}>
        <FeedList label={t("tm.tab.standup")} empty={t("tm.noStandups")} rowKey={(s) => s.id} groups={days.map((d) => ({ key: d, title: fmtDay(d), items: vm.standups.filter((s) => s.day === d) }))}
          renderRow={(s) => (
            <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-start gap-3 px-3.5 py-3 text-[14px]">
              {who(s.personId, 28)}
              <dl className="m-0 grid grid-cols-[90px_minmax(0,1fr)] gap-x-3 gap-y-1">
                {s.done && <><dt className="text-t2">{t("tm.done")}</dt><dd className="m-0">{s.done}</dd></>}
                {s.next && <><dt className="text-t2">{t("tm.next")}</dt><dd className="m-0">{s.next}</dd></>}
                {s.blocked && <><dt className="font-bold text-[var(--st-off-tx)]">{t("tm.blocked")}</dt><dd className="m-0">{s.blocked}</dd></>}
                {s.kr && <><dt className="text-t2">{t("tm.linked")}</dt><dd className="m-0"><StatusPill status="inactive" label={s.kr} /></dd></>}
              </dl>
              <IconButton icon="trash" danger label={t("common.delete")} onClick={() => setDel({ table: "standups", id: s.id, name: t("tm.standupOf", { who: vm.people[s.personId ?? ""]?.name ?? "" }) })} />
            </div>
          )} />
      </ContentBox>
      <ContentBox boxKey="tm-standup-form" title={t("tm.yourAnswer")}>
        <div className="flex flex-col gap-3 p-1">
          <Field label={t("tm.done")}><TextArea rows={2} value={f.done} onChange={(e) => setF({ ...f, done: e.target.value })} /></Field>
          <Field label={t("tm.next")}><TextArea rows={2} value={f.next} onChange={(e) => setF({ ...f, next: e.target.value })} /></Field>
          <Field label={t("tm.blocked")}><TextInput value={f.blocked} onChange={(e) => setF({ ...f, blocked: e.target.value })} placeholder={t("tm.nothing")} /></Field>
          <Field label={t("tm.linkTo")}><Select options={vm.krOptions} value={f.keyResultId} onChange={(v) => setF({ ...f, keyResultId: v })} placeholder={t("tm.noKr")} /></Field>
          <div><Button variant="primary" onClick={post} disabled={!f.done && !f.next}>{t("tm.post")}</Button></div>
        </div>
      </ContentBox>
    </div>
  );
}

/** Weekly check-in (WT11): value, status and a note per key result, using the week's standups. */
function CheckinTab({ c }: { c: Ctx }) {
  const { vm, t, who, write, slug } = c;
  const [f, setF] = useState<Record<string, { current: string; status: string; note: string }>>({});
  const get = (k: Kr) => f[k.id] ?? { current: String(k.current), status: k.status, note: "" };
  const save = async (k: Kr) => { const v = get(k); const r = await write(checkInKeyResult(slug, k.id, { current: Number(v.current), status: v.status as Status, note: v.note, next: "" })); if (r.ok) setF((x) => { const n = { ...x }; delete n[k.id]; return n; }); };
  const blockers = vm.standups.filter((s) => s.blocked);
  return (
    <ContentBox boxKey="tm-checkin" title={t("tm.weeklyCheckin")} sub={t("tm.checkinSub", { n: vm.krs.filter((k) => !k.checkedIn).length, b: blockers.length })}>
      <ul className="m-0 flex list-none flex-col gap-3 p-1">
        {vm.krs.map((k) => {
          const v = get(k);
          return (
            <li key={k.id} data-kr={k.id} className={cn("rounded-box border border-bd p-3.5", !k.checkedIn && "border-l-4 border-l-[var(--st-risk-dot)]")}>
              <div className="flex items-center gap-3">
                <StatusPill status={k.status as Status} label={t(`status.${k.status}`)} dot />
                <b className="flex-1 text-[15px]">{k.name}</b>
                <span className="text-[13px] text-t2">{k.checkedIn ? t("tm.checked") : t("tm.dueThisWeek")}</span>
                {who(k.ownerId)}
              </div>
              {k.last && <p className="m-0 mt-1.5 text-[13px] text-t2">{t("tm.lastNote", { n: k.last, d: fmtDay(k.lastAt) })}</p>}
              <div className="mt-3 grid items-end gap-3" style={{ gridTemplateColumns: "150px 170px minmax(0,1fr) auto" }}>
                <Field label={t("tm.value", { target: `${k.target}${k.unitLabel ? ` ${k.unitLabel}` : ""}` })}><TextInput type="number" value={v.current} onChange={(e) => setF({ ...f, [k.id]: { ...v, current: e.target.value } })} /></Field>
                <Field label={t("tm.col.status")}><Select options={STATUSES.filter((s) => s !== "not_started").map((s) => ({ value: s, label: t(`status.${s}`) }))} value={v.status} onChange={(x) => setF({ ...f, [k.id]: { ...v, status: x } })} /></Field>
                <Field label={t("tm.whatHappened")}><TextInput value={v.note} onChange={(e) => setF({ ...f, [k.id]: { ...v, note: e.target.value } })} /></Field>
                <Button variant="primary" onClick={() => save(k)}>{t("hd.checkIn")}</Button>
              </div>
            </li>
          );
        })}
        {!vm.krs.length && <li className="py-6 text-center text-mut">{t("tm.noTeamKrs")}</li>}
      </ul>
    </ContentBox>
  );
}

/** Backlog (WT12): now / next / later / done, each item linked to a key result; Now has a limit. */
function BacklogTab({ c }: { c: Ctx }) {
  const { vm, t, who, write, slug, setDel } = c;
  const [f, setF] = useState({ name: "", ownerId: "", keyResultId: "", lane: "next" });
  const add = async () => { const r = await write(addBacklogItem(slug, vm.team.id, { name: f.name, ownerId: f.ownerId || null, keyResultId: f.keyResultId || null, lane: f.lane as "next" })); if (r.ok) setF({ ...f, name: "" }); };
  const h = vm.backlogHealth;
  return (
    <ContentBox boxKey="tm-backlog" title={t("tm.tab.backlog")} sub={t("tm.backlogSub", { l: h.linked, n: h.open, now: h.now, max: NOW_LIMIT })}
      bar={<div className="grid items-end gap-3 py-2" style={{ gridTemplateColumns: "minmax(0,1fr) 180px 220px 140px auto" }}>
        <Field label={t("tm.newItem")}><TextInput value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} onKeyDown={(e) => e.key === "Enter" && f.name && add()} /></Field>
        <Field label={t("sx.col.owner")}><Select options={vm.memberOptions} value={f.ownerId} onChange={(v) => setF({ ...f, ownerId: v })} placeholder={t("tm.noOwnerYet")} /></Field>
        <Field label={t("tm.linkTo")}><Select options={vm.krOptions} value={f.keyResultId} onChange={(v) => setF({ ...f, keyResultId: v })} placeholder={t("tm.noKr")} /></Field>
        <Field label={t("tm.lane")}><Select options={BACKLOG_LANES.filter((l) => l !== "done").map((l) => ({ value: l, label: t(`tm.lane.${l}`) }))} value={f.lane} onChange={(v) => setF({ ...f, lane: v })} /></Field>
        <Button variant="primary" onClick={add} disabled={!f.name}>{t("common.add")}</Button>
      </div>}>
      {h.overLimit && <p className="m-0 px-2 pt-2 text-[13.5px] font-semibold text-[var(--st-risk-tx)]">{t("tm.overLimit", { max: NOW_LIMIT })}</p>}
      <KanbanBoard label={t("tm.tab.backlog")} columns={BACKLOG_LANES.map((l) => ({ value: l, label: t(`tm.lane.${l}`), tone: l === "now" ? "risk" : l === "done" ? "on" : undefined }))} cards={vm.backlog} column={(i) => i.lane} cardKey={(i) => i.id}
        onMove={(i, to) => write(moveBacklogItem(slug, i.id, to))}
        renderCard={(i) => (
          <div className="flex flex-col gap-1.5">
            <div className="flex items-start gap-2"><b className="flex-1 text-[14px]">{i.name}</b><IconButton icon="trash" danger label={`${t("common.delete")} ${i.name}`} onClick={() => setDel({ table: "backlogItems", id: i.id, name: i.name })} /></div>
            {i.kr ? <StatusPill status="inactive" label={`→ ${i.kr}`} /> : <StatusPill status="at_risk" label={t("tm.notLinked")} />}
            <span className="text-[13px]">{who(i.ownerId, 20)}</span>
          </div>
        )} />
    </ContentBox>
  );
}

/** Rhythm (HP07): this week's commitments, made Monday and closed Friday; kept by week; the team's rituals. */
function RhythmTab({ c }: { c: Ctx }) {
  const { vm, t, who, write, slug, setDel } = c;
  const [f, setF] = useState({ name: "", ownerId: "", keyResultId: "" });
  const add = async () => { const r = await write(addCommitment(slug, vm.team.id, { name: f.name, ownerId: f.ownerId || null, keyResultId: f.keyResultId || null })); if (r.ok) setF({ ...f, name: "" }); };
  type Cm = TeamSpaceVM["commitments"][number];
  const cols: Column<Cm>[] = [
    { key: "name", header: t("tm.col.commitment"), cell: (r) => <span className="flex flex-col"><b className="font-semibold">{r.name}</b>{(r.note || r.kr) && <span className="text-[13px] text-t2">{[r.kr && `→ ${r.kr}`, r.note].filter(Boolean).join(" · ")}</span>}</span> },
    { key: "owner", header: t("sx.col.owner"), width: "170px", cell: (r) => who(r.ownerId) },
    { key: "status", header: t("tm.col.status"), width: "200px", cell: (r) => <span className="flex items-center gap-2" data-status={CS_TONE[r.status]}><Select aria-label={`${t("tm.col.status")} ${r.name}`} options={COMMITMENT_STATUSES.map((s) => ({ value: s, label: t(`tm.cs.${s}`) }))} value={r.status} onChange={(v) => write(setCommitmentStatus(slug, r.id, v))} className="w-[130px]" /></span> },
    { key: "del", header: "", width: "48px", cell: (r) => <IconButton icon="trash" danger label={`${t("common.delete")} ${r.name}`} onClick={() => setDel({ table: "commitments", id: r.id, name: r.name })} /> },
  ];
  const last4 = vm.rhythm.slice(-4);
  return (
    <>
      <ContentBox boxKey="tm-commitments" title={t("tm.thisWeek", { d: fmtDay(vm.thisWeek) })} sub={t("tm.commitSub", { k: vm.commitments.filter((x) => x.status === "kept" || x.status === "renegotiated").length, n: vm.commitments.length })}
        bar={<div className="grid items-end gap-3 py-2" style={{ gridTemplateColumns: "minmax(0,1fr) 180px 240px auto" }}>
          <Field label={t("tm.newCommitment")}><TextInput value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} onKeyDown={(e) => e.key === "Enter" && f.name && add()} /></Field>
          <Field label={t("sx.col.owner")}><Select options={vm.memberOptions} value={f.ownerId} onChange={(v) => setF({ ...f, ownerId: v })} placeholder={t("tm.noOwnerYet")} /></Field>
          <Field label={t("tm.linkTo")}><Select options={vm.krOptions} value={f.keyResultId} onChange={(v) => setF({ ...f, keyResultId: v })} placeholder={t("tm.noKr")} /></Field>
          <Button variant="primary" onClick={add} disabled={!f.name}>{t("common.add")}</Button>
        </div>}>
        {vm.commitments.length ? <DataTable label={t("tm.col.commitment")} columns={cols} rows={vm.commitments} rowKey={(r) => r.id} /> : <p className="m-0 px-2 py-6 text-center text-mut">{t("tm.noCommitments")}</p>}
      </ContentBox>
      <div className="grid items-start gap-x-5" style={{ gridTemplateColumns: "minmax(0,1fr) minmax(0,1fr)" }}>
        <ContentBox boxKey="tm-kept" title={t("tm.keptByWeek")} sub={t("tm.keptSub", { r: vm.stats.kept === null ? "—" : `${vm.stats.kept} %`, w: last4.length })}>
          <DataTable label={t("tm.keptByWeek")} rows={[...vm.rhythm].reverse()} rowKey={(r) => r.week} columns={[
            { key: "week", header: t("tm.col.week"), cell: (r) => fmtDay(r.week) },
            { key: "made", header: t("tm.col.made"), align: "right", cell: (r) => r.made },
            { key: "kept", header: t("tm.cs.kept"), align: "right", cell: (r) => r.kept },
            { key: "ren", header: t("tm.cs.renegotiated"), align: "right", cell: (r) => r.renegotiated },
            { key: "miss", header: t("tm.cs.missed"), align: "right", cell: (r) => r.missed + r.blocked },
            { key: "rate", header: t("tm.col.rate"), align: "right", cell: (r) => (r.rate === null ? "—" : <b>{r.rate} %</b>) },
          ]} />
        </ContentBox>
        <ContentBox boxKey="tm-rituals" title={t("tm.rituals")} sub={t("tm.ritualsSub")}>
          {vm.charter?.rituals.length ? (
            <ul className="m-0 list-none p-0">{vm.charter.rituals.map((r, i) => <li key={i} className="grid grid-cols-[minmax(0,1fr)_140px] gap-2 border-b border-bd-2 px-2.5 py-3 text-[14px]"><span><b className="font-semibold">{r.name}</b><span className="block text-[13px] text-t2">{r.what}</span></span><span className="text-[13px] text-t2">{r.when}</span></li>)}</ul>
          ) : <p className="m-0 px-2 py-6 text-center text-mut">{t("tm.noRituals")}</p>}
        </ContentBox>
      </div>
    </>
  );
}

/** Charter (HP06): purpose, how we work together, who decides, rituals; every member signs; a change asks for new signatures. */
function CharterTab({ c }: { c: Ctx }) {
  const { vm, t, who, write, slug } = c;
  const ch = vm.charter;
  const [edit, setEdit] = useState(false);
  const [purpose, setPurpose] = useState(ch?.purpose ?? "");
  const [norms, setNorms] = useState<EditRow[]>((ch?.norms ?? []).map((n) => ({ key: n, text: "", value: "" })));
  const [dec, setDec] = useState<EditRow[]>((ch?.decisions ?? []).map((d) => ({ key: d.what, text: "", value: d.who })));
  const [rit, setRit] = useState<EditRow[]>((ch?.rituals ?? []).map((r) => ({ key: r.name, text: r.what, value: r.when })));
  const save = async () => {
    const r = await write(saveCharter(slug, vm.team.id, { purpose, norms: norms.map((n) => n.key).filter(Boolean), decisions: dec.filter((d) => d.key && d.value).map((d) => ({ what: d.key, who: d.value })), rituals: rit.filter((x) => x.key).map((x) => ({ name: x.key, what: x.text, when: x.value })) }));
    if (r.ok) setEdit(false);
  };
  const signed = ch?.signedBy ?? [];
  const relation = vm.strategy.objectives.filter((o) => o.supports).map((o) => o.supports);
  return (
    <>
      <ContentBox boxKey="tm-purpose" title={t("tm.purpose")} actions={edit ? <span className="flex gap-2"><Button onClick={() => setEdit(false)}>{t("common.cancel")}</Button><Button variant="primary" onClick={save}>{t("common.save")}</Button></span> : <Button onClick={() => setEdit(true)}>{t("common.edit")}</Button>}>
        {edit ? <div className="p-1"><TextArea aria-label={t("tm.purpose")} value={purpose} onChange={(e) => setPurpose(e.target.value)} placeholder={t("tm.purposeHint")} /></div>
          : <p className="m-0 px-2.5 py-2 text-[20px] font-bold leading-snug text-ink">{ch?.purpose || t("tm.noPurpose")}</p>}
        <p className="m-0 px-2.5 pb-2 text-[13.5px] text-t2">{relation.length ? t("tm.charterRelation", { o: [...new Set(relation)].join(" · ") }) : vm.pillars.length ? t("tm.charterPillars", { p: vm.pillars.join(" · ") }) : t("tm.charterNoRelation")}</p>
      </ContentBox>
      <div className="grid items-start gap-x-5" style={{ gridTemplateColumns: "minmax(0,1fr) minmax(0,1fr)" }}>
        <ContentBox boxKey="tm-norms" title={t("tm.norms")}>
          {edit ? <div className="p-1"><ListEditor label={t("tm.norms")} rows={norms} onChange={setNorms} fields={[{ name: "key", label: t("tm.norm") }]} /></div>
            : <ol className="m-0 flex list-decimal flex-col gap-2 py-2 pl-8 text-[14.5px]">{(ch?.norms ?? []).map((n, i) => <li key={i}>{n}</li>)}{!ch?.norms.length && <li className="list-none text-mut">{t("tm.none")}</li>}</ol>}
        </ContentBox>
        <ContentBox boxKey="tm-decisions" title={t("tm.whoDecides")}>
          {edit ? <div className="p-1"><ListEditor label={t("tm.whoDecides")} rows={dec} onChange={setDec} fields={[{ name: "key", label: t("tm.what") }, { name: "value", label: t("tm.who"), width: "200px" }]} /></div>
            : <ul className="m-0 list-none p-0">{(ch?.decisions ?? []).map((d, i) => <li key={i} className="grid grid-cols-[minmax(0,1fr)_200px] gap-2 border-b border-bd-2 px-2.5 py-3 text-[14px]"><span>{d.what}</span><b className="font-semibold">{d.who}</b></li>)}{!ch?.decisions.length && <li className="px-2.5 py-3 text-mut">{t("tm.none")}</li>}</ul>}
        </ContentBox>
      </div>
      <div className="grid items-start gap-x-5" style={{ gridTemplateColumns: "minmax(0,1fr) minmax(0,1fr)" }}>
        <ContentBox boxKey="tm-charter-rituals" title={t("tm.rituals")}>
          {edit ? <div className="p-1"><ListEditor label={t("tm.rituals")} rows={rit} onChange={setRit} fields={[{ name: "key", label: t("tm.ritual") }, { name: "text", label: t("tm.what") }, { name: "value", label: t("tm.when"), width: "140px" }]} /></div>
            : <ul className="m-0 list-none p-0">{(ch?.rituals ?? []).map((r, i) => <li key={i} className="grid grid-cols-[minmax(0,1fr)_140px] gap-2 border-b border-bd-2 px-2.5 py-3 text-[14px]"><span><b className="font-semibold">{r.name}</b><span className="block text-[13px] text-t2">{r.what}</span></span><span className="text-[13px] text-t2">{r.when}</span></li>)}{!ch?.rituals.length && <li className="px-2.5 py-3 text-mut">{t("tm.none")}</li>}</ul>}
        </ContentBox>
        <ContentBox boxKey="tm-signed" title={t("tm.signatures")} sub={t("tm.signedOf", { n: signed.length, m: vm.members.length })}
          actions={ch && vm.isMember && !signed.includes(vm.meId) ? <Button variant="primary" onClick={() => write(signCharter(slug, vm.team.id))}>{t("tm.sign")}</Button> : undefined}>
          <ul className="m-0 list-none p-0">
            {vm.members.map((m) => <li key={m.id} className="flex items-center justify-between border-b border-bd-2 px-2.5 py-2.5 text-[14px]">{who(m.id)}{signed.includes(m.id) ? <StatusPill status="on_track" label={t("tm.signed")} /> : <StatusPill status="not_started" label={t("tm.pending")} />}</li>)}
          </ul>
        </ContentBox>
      </div>
    </>
  );
}
