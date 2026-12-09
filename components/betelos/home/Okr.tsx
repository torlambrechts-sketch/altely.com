"use client";
import Link from "next/link";
import { useCallback } from "react";
import { useApp, useT } from "../Strings";
import { href } from "../nav";
import { cn } from "../cn";
import { Icon } from "../Icon";
import { StatusPill } from "../StatusPill";
import { ProgressBar } from "../ProgressBar";
import { PersonAvatar } from "../PersonAvatar";
import { EmptyState } from "../EmptyState";
import { DataTable } from "../DataTable";
import { ListBox } from "../templates/ListBox";
import { DetailDrawer } from "../templates/DetailDrawer";
import { useItem, useItemProps } from "../drawer/useItem";
import { ConfidenceRing } from "../overview/Charts";
import type { CheckinStatus } from "@/lib/domain/enums";
import type { Tone } from "@/lib/domain/okr";
import type { KrRow, ObjectiveRow, FeedRow, MemberLine, UnitLine, Tile, P } from "./types";

const STATUS_OF: Record<Tone, CheckinStatus | null> = { on: "on_track", risk: "at_risk", off: "off_track", ns: null };
const pillStatus = (s: CheckinStatus | null) => s ?? "not_started";
const barStatus = (s: CheckinStatus | null) => s ?? "not_started";

/** Status chip for a key result's latest check-in ("No check-in" when it has none). */
export function KrStatus({ status }: { status: CheckinStatus | null }) {
  const t = useT();
  return <StatusPill status={pillStatus(status)} label={t(`okr.status.${status ?? "none"}`)} dot />;
}

/** Owner first, then contributors, overlapping. */
export function Avatars({ people, size = 24 }: { people: P[]; size?: number }) {
  return (
    <span className="flex items-center" aria-label={people.map((p) => p.name).join(", ")} role="img">
      {people.map((p, i) => <span key={p.id} className={cn("rounded-full ring-2 ring-surface", i > 0 && "-ml-1")} title={p.name}><PersonAvatar initials={p.initials} color={p.color} size={size} /></span>)}
    </span>
  );
}

/**
 * One answer to a question on the overview row: the question (kicker), a short answer coloured by tone and one line of detail.
 * It links to a page (href) or opens a key result (openKr).
 */
export function AnswerTile({ tile }: { tile: Tile }) {
  const { slug } = useApp();
  const props = useItemProps()(tile.openKr ? `kr:${tile.openKr}` : null);
  const body = (
    <>
      <span className="kicker">{tile.question}</span>
      <span className="text-lg font-bold leading-tight" style={{ color: `var(--st-${tile.tone}-tx)` }}>{tile.answer}</span>
      <span className="line-clamp-2 text-sm text-fg-2">{tile.detail}</span>
    </>
  );
  const cls = "flex min-h-32 flex-col gap-2 rounded-box border border-line bg-surface p-4 text-left shadow-box outline-none hover:border-accent focus-visible:ring-2 focus-visible:ring-accent";
  if (tile.href) return <Link prefetch={false} data-tile={tile.id} href={href(slug, tile.href, null)} className={cls}>{body}</Link>;
  if (tile.openKr) return <div data-tile={tile.id} role="button" {...props} className={cls}>{body}</div>;
  return <div data-tile={tile.id} className={cls}>{body}</div>;
}

/** A key result on one line: title and value, progress, owner and contributors, and whether it was checked in this week. */
export function KrLine({ kr }: { kr: KrRow }) {
  const t = useT();
  const props = useItemProps()(`kr:${kr.id}`);
  return (
    <div {...props} role="button" className="grid grid-cols-12 items-center gap-3 rounded-control px-2 py-2 outline-none hover:bg-page focus-visible:ring-2 focus-visible:ring-accent">
      <span className="col-span-5 min-w-0">
        <span className="block truncate text-sm font-semibold text-fg">{kr.title}</span>
        <span className="block text-xs text-fg-muted">{kr.valueText}</span>
      </span>
      <span className="col-span-3 flex items-center gap-2 text-xs text-fg-2"><ProgressBar value={kr.progress} status={barStatus(kr.status)} width={96} label={t("okr.progressOf", { n: kr.progress })} />{kr.progress}%</span>
      <span className="col-span-2"><Avatars people={[...(kr.owner ? [kr.owner] : []), ...kr.contributors]} /></span>
      <span className="col-span-2 flex items-center justify-end gap-1 text-xs" style={{ color: kr.checkedInThisWeek ? "var(--st-on-tx)" : "var(--fg-muted)" }}>
        <Icon name={kr.checkedInThisWeek ? "check" : "clock"} size={14} />{kr.checkedInThisWeek ? t("home.checkedIn") : t("home.notCheckedIn")}
      </span>
    </div>
  );
}

/** An objective with the key result it supports and its own key results. */
export function ObjectiveCard({ objective, krs }: { objective: ObjectiveRow; krs: KrRow[] }) {
  const t = useT();
  const supportProps = useItemProps()(objective.supports ? `kr:${objective.supports.krId}` : null);
  return (
    <article className="flex flex-col gap-2 border-b border-line-subtle pb-4 last:border-0 last:pb-0" data-objective={objective.id}>
      <header className="flex items-start gap-3">
        <span className="mt-1 text-accent"><Icon name="target" size={18} /></span>
        <div className="min-w-0 flex-1">
          <h3 className="m-0 text-base font-bold text-fg">{objective.title}</h3>
          {objective.supports && (
            <span {...supportProps} role="button" className="inline-flex items-center gap-1 rounded-control text-xs text-accent outline-none hover:underline focus-visible:ring-2 focus-visible:ring-accent">
              <Icon name="arrow-up-right" size={12} />{t("home.team.supports", { kr: objective.supports.title, unit: objective.supports.unitName })}
            </span>
          )}
        </div>
        {objective.owner && <Avatars people={[objective.owner]} />}
      </header>
      <div className="flex flex-col">{krs.map((k) => <KrLine key={k.id} kr={k} />)}</div>
    </article>
  );
}

/** A check-in in a feed: who, when, the key result, value, status and note. Opens the key result. */
export function FeedItem({ item }: { item: FeedRow }) {
  const props = useItemProps()(`kr:${item.krId}`);
  return (
    <div {...props} role="button" className="flex gap-3 rounded-control p-2 outline-none hover:bg-page focus-visible:ring-2 focus-visible:ring-accent" data-feed={item.id}>
      {item.author && <PersonAvatar initials={item.author.initials} color={item.author.color} size={32} />}
      <div className="min-w-0 flex-1">
        <div className="flex items-baseline justify-between gap-2 text-sm"><b className="text-fg">{item.author?.name}</b><span className="text-xs text-fg-muted">{item.atLabel}</span></div>
        <div className="truncate text-sm text-fg-2">{item.krTitle}</div>
        <div className="mt-1 flex items-center gap-2 text-xs text-fg-muted"><KrStatus status={item.status} />{item.valueText}</div>
        {item.note && <p className="m-0 mt-1 text-sm text-fg-2">{item.note}</p>}
      </div>
    </div>
  );
}

/** A team member: what they own and contribute to, and whether this week's check-ins are done. */
export function MemberRow({ m }: { m: MemberLine }) {
  const t = useT();
  return (
    <div className="flex items-center gap-3 py-2" data-member={m.person.id}>
      <PersonAvatar initials={m.person.initials} color={m.person.color} size={32} />
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2 text-sm font-semibold text-fg">{m.person.name}{m.lead && <span className="rounded-full bg-selected px-2 text-xs font-semibold text-accent">{t("home.team.leadBadge")}</span>}</div>
        <div className="truncate text-xs text-fg-muted">{[m.title, t("home.team.owns", { n: m.owns }), t("home.team.contributes", { n: m.contributes })].filter(Boolean).join(" · ")}</div>
      </div>
      {m.owns > 0 && (m.due ? <StatusPill status="at_risk" label={t("home.team.dueN", { n: m.due })} /> : <StatusPill status="on_track" label={t("home.team.done")} />)}
    </div>
  );
}

/** The team's header card: name, people and lead, confidence ring and progress. */
export function TeamHeader({ unit }: { unit: { name: string; people: number; lead: P | null; confidence: number | null; tone: Tone; progress: number; krCount: number } }) {
  const t = useT();
  return (
    <section className="flex items-center gap-6 rounded-box border border-line bg-surface px-6 py-4 shadow-box" data-team-header>
      <div className="min-w-0 flex-1">
        <h2 className="m-0 text-lg font-bold text-fg">{unit.name}</h2>
        <div className="mt-1 flex items-center gap-3 text-sm text-fg-2">
          <span>{unit.people === 1 ? t("home.team.person") : t("home.team.people", { n: unit.people })}</span>
          {unit.lead && <span className="flex items-center gap-2"><PersonAvatar initials={unit.lead.initials} color={unit.lead.color} size={20} />{t("home.team.lead", { name: unit.lead.name })}</span>}
          <span>{t("home.team.krCount", { n: unit.krCount })}</span>
        </div>
      </div>
      <div className="flex items-center gap-3"><ConfidenceRing value={unit.confidence} tone={unit.tone} size="lg" label={t("home.confidence")} /><span className="text-sm text-fg-muted">{t("home.confidence")}</span></div>
      <div className="flex flex-col gap-1 text-sm"><span className="text-fg-muted">{t("okr.progress")}</span><span className="flex items-center gap-2 font-bold text-fg"><ProgressBar value={unit.progress} status={STATUS_OF[unit.tone] ?? "not_started"} width={120} label={t("okr.progressOf", { n: unit.progress })} />{unit.progress}%</span></div>
    </section>
  );
}

/** Departments (or teams) on one line each: members, confidence and progress. */
export function UnitLines({ units }: { units: UnitLine[] }) {
  const t = useT();
  return (
    <DataTable label={t("home.teams")} rowKey={(u) => u.id} rows={units} columns={[
      { key: "name", header: t("okr.col.department"), sort: (u) => u.name, cell: (u) => <span className="font-semibold">{u.name}</span> },
      { key: "members", header: t("okr.col.members"), align: "right", sort: (u) => u.members, cell: (u) => u.members },
      { key: "krs", header: t("okr.col.krs"), align: "right", sort: (u) => u.krs, cell: (u) => u.krs },
      { key: "conf", header: t("okr.col.confidence"), align: "center", sort: (u) => u.confidence ?? -999, cell: (u) => <ConfidenceRing value={u.confidence} tone={u.tone} size="sm" label={t("okr.col.confidence")} /> },
      { key: "progress", header: t("okr.col.progress"), align: "right", sort: (u) => u.progress, cell: (u) => <span className="flex items-center justify-end gap-3"><ProgressBar value={u.progress} status={STATUS_OF[u.tone] ?? "not_started"} width={96} label={t("okr.progressOf", { n: u.progress })} />{u.progress}%</span> },
    ]} />
  );
}

const STATUS_FILTER = ["on_track", "at_risk", "off_track", "none"] as const;
/** Key results as a list with search and a status filter. Rows open the key result drawer (KrDrawer on the page). */
export function KrList({ boxKey, title, krs, status, lastCheckIn = false }: { boxKey: string; title: string; krs: KrRow[]; status?: string; lastCheckIn?: boolean }) {
  const t = useT();
  return (
    <div id={boxKey}>
      <ListBox<KrRow> key={status ?? ""} boxKey={boxKey} title={title} rows={krs} rowKey={(k) => k.id} kind="kr"
        search={{ placeholder: t("okr.search"), text: (k) => `${k.title} ${k.objective} ${k.unitName} ${k.owner?.name ?? ""}` }}
        filters={[{ key: "status", label: t("okr.filter.status"), options: STATUS_FILTER.map((s) => ({ value: s, label: t(`okr.status.${s}`) })), test: (k, v) => (k.status ?? "none") === v }]}
        initialFilters={status ? { status } : undefined}
        columns={[
          { key: "title", header: t("okr.col.kr"), sort: (k) => k.title, cell: (k) => <span className="block min-w-0"><span className="block font-semibold">{k.title}</span><span className="block text-xs text-fg-muted">{k.objective}</span></span> },
          { key: "unit", header: t("okr.col.unit"), sort: (k) => k.unitName, cell: (k) => <span className="text-fg-2">{k.unitName}</span> },
          { key: "owner", header: t("okr.col.owner"), sort: (k) => k.owner?.name ?? "", cell: (k) => k.owner ? <span className="flex items-center gap-2"><PersonAvatar initials={k.owner.initials} color={k.owner.color} size={24} />{k.owner.name}</span> : "—" },
          { key: "status", header: t("okr.col.status"), sort: (k) => k.status ?? "", cell: (k) => <KrStatus status={k.status} /> },
          ...(lastCheckIn ? [{ key: "last", header: t("okr.col.last"), sort: (k: KrRow) => k.history[0]?.at ?? "", cell: (k: KrRow) => <span className="text-fg-2">{k.lastCheckIn ?? "—"}</span> }] : []),
          { key: "progress", header: t("okr.col.progress"), align: "right", sort: (k) => k.progress, cell: (k) => <span className="flex items-center justify-end gap-3"><ProgressBar value={k.progress} status={barStatus(k.status)} width={96} label={t("okr.progressOf", { n: k.progress })} />{k.progress}%</span> },
        ]} />
    </div>
  );
}

/** The key result drawer for a page (?open=kr:<id>): objective, owner, contributors, progress and check-in history. */
export function KrDrawer({ krs }: { krs: KrRow[] }) {
  const t = useT();
  const { selected, close } = useItem();
  const onClose = useCallback(() => close(), [close]);
  const kr = selected?.startsWith("kr:") ? krs.find((k) => k.id === selected.slice(3)) : undefined;
  return (
    <DetailDrawer open={!!kr} onClose={onClose} item={kr ? {
      kicker: `${t("okr.kicker")} · ${kr.unitName}`,
      title: kr.title,
      subtitle: kr.objective,
      fields: [
        { label: t("okr.objective"), value: kr.objective },
        { label: t("okr.owner"), value: kr.owner ? <span className="flex items-center gap-2"><PersonAvatar initials={kr.owner.initials} color={kr.owner.color} size={24} />{kr.owner.name}</span> : null },
        { label: t("okr.contributors"), value: kr.contributors.length ? kr.contributors.map((c) => c.name).join(", ") : null },
        { label: t("okr.col.status"), value: <KrStatus status={kr.status} /> },
        { label: t("okr.progress"), value: <span className="flex items-center gap-3"><ProgressBar value={kr.progress} status={barStatus(kr.status)} width={120} label={t("okr.progressOf", { n: kr.progress })} />{kr.progress}% · {kr.valueText}</span> },
      ],
      content: (
        <section className="flex flex-col gap-2">
          <h3 className="m-0 text-base font-bold text-fg">{t("okr.history")}</h3>
          {!kr.history.length ? <EmptyState title={t("okr.noHistory")} /> : (
            <ol className="m-0 flex list-none flex-col gap-3 p-0" data-history>
              {kr.history.map((c) => (
                <li key={c.id} className="flex gap-3 border-b border-line-subtle pb-3 last:border-0">
                  <span className="w-12 shrink-0 text-xs font-semibold text-fg-muted">{c.weekLabel}</span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 text-sm"><KrStatus status={c.status} /><span className="text-fg-2">{c.valueText}</span></div>
                    {c.note && <p className="m-0 mt-1 text-sm text-fg-2">{c.note}</p>}
                    <div className="mt-1 text-xs text-fg-muted">{[c.author?.name, c.atLabel].filter(Boolean).join(" · ")}</div>
                  </div>
                </li>
              ))}
            </ol>
          )}
        </section>
      ),
    } : null} />
  );
}
