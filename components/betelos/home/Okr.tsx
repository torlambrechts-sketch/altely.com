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
import { ListBox } from "../templates/ListBox";
import { DetailDrawer } from "../templates/DetailDrawer";
import { useItem, useItemProps } from "../drawer/useItem";
import { ConfidenceRing } from "../overview/Charts";
import type { CheckinStatus } from "@/lib/domain/enums";
import { statusTone, type Tone } from "@/lib/domain/okr";
import type { KrRow, ObjectiveRow, FeedRow, MemberLine, UnitLine, Tile, P } from "./types";

const STATUS_OF: Record<Tone, CheckinStatus | null> = { on: "on_track", risk: "at_risk", off: "off_track", ns: null };
const pillStatus = (s: CheckinStatus | null) => s ?? "not_started";
const barStatus = (s: CheckinStatus | null) => s ?? "not_started";
const signed = (v: number | null) => (v === null ? "—" : `${v > 0 ? "" : v < 0 ? "−" : ""}${Math.abs(v)}`);

/** Status chip for a key result's latest check-in ("No check-in" when it has none). */
export function KrStatus({ status }: { status: CheckinStatus | null }) {
  const t = useT();
  return <StatusPill status={pillStatus(status)} label={t(`okr.status.${status ?? "none"}`)} dot />;
}

/** A small square in the status colour, with the status as its accessible name. */
export function StatusMark({ status }: { status: CheckinStatus | null }) {
  const t = useT();
  return <i role="img" aria-label={t(`okr.status.${status ?? "none"}`)} className="inline-block h-3 w-3 shrink-0 rounded-control" style={{ background: `var(--st-${statusTone(status)}-dot)` }} />;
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
 * One answer on the overview row: a tone edge, the question (kicker), a short answer, a sentence of detail and a link.
 * It goes to a page (href) or opens a key result (openKr).
 */
export function AnswerTile({ tile }: { tile: Tile }) {
  const { slug } = useApp();
  const props = useItemProps()(tile.openKr ? `kr:${tile.openKr}` : null);
  const body = (
    <>
      <span className="text-xs font-bold uppercase tracking-caps text-fg-muted">{tile.question}</span>
      <span className="text-lg font-bold leading-tight text-fg">{tile.answer}</span>
      <span className="flex-1 text-sm text-fg-2">{tile.detail}</span>
      {tile.action && <span className="flex items-center gap-1 text-sm font-semibold text-accent">{tile.action}<Icon name="arrow-right" size={14} /></span>}
    </>
  );
  const cls = "flex min-h-40 flex-col gap-2 rounded-box border border-line border-t-4 bg-surface p-4 text-left shadow-box outline-none hover:shadow-pop focus-visible:ring-2 focus-visible:ring-accent";
  const edge = { borderTopColor: `var(--st-${tile.tone}-dot)` };
  if (tile.href) return <Link prefetch={false} data-tile={tile.id} href={href(slug, tile.href.split("#")[0] ?? "", null) + (tile.href.includes("#") ? `#${tile.href.split("#")[1]}` : "")} className={cls} style={edge}>{body}</Link>;
  if (tile.openKr) return <div data-tile={tile.id} role="button" {...props} className={cls} style={{ ...props.style, ...edge }}>{body}</div>;
  return <div data-tile={tile.id} className={cls} style={edge}>{body}</div>;
}

/** A key result on one line: status, title, value over its progress bar, owner and contributors, and this week's check-in. */
export function KrLine({ kr }: { kr: KrRow }) {
  const t = useT();
  const props = useItemProps()(`kr:${kr.id}`);
  return (
    <div {...props} role="button" className="grid grid-cols-12 items-center gap-3 border-b border-line-subtle px-2 py-3 outline-none last:border-0 hover:bg-page focus-visible:ring-2 focus-visible:ring-accent">
      <span className="col-span-6 flex min-w-0 items-center gap-3"><StatusMark status={kr.status} /><span className="truncate text-sm font-semibold text-fg">{kr.title}</span></span>
      <span className="col-span-3 flex flex-col gap-1">
        <span className="text-xs font-bold" style={{ color: `var(--st-${kr.tone}-tx)` }}>{kr.valueText}</span>
        <ProgressBar value={kr.progress} status={barStatus(kr.status)} width={128} label={t("okr.progressOf", { n: kr.progress })} />
      </span>
      <span className="col-span-1"><Avatars people={[...(kr.owner ? [kr.owner] : []), ...kr.contributors]} size={24} /></span>
      <span className="col-span-2 flex items-center justify-end gap-1 text-xs" style={{ color: kr.checkedInThisWeek ? "var(--st-on-tx)" : "var(--fg-muted)" }}>
        <Icon name={kr.checkedInThisWeek ? "check" : "clock"} size={14} />{kr.checkedInThisWeek ? t("home.checkedIn") : t("home.notCheckedIn")}
      </span>
    </div>
  );
}

/** An objective: an OBJ chip, its title, the key result it supports (opens it) and its own key results. */
export function ObjectiveCard({ objective, krs }: { objective: ObjectiveRow; krs: KrRow[] }) {
  const t = useT();
  const supportProps = useItemProps()(objective.supports ? `kr:${objective.supports.krId}` : null);
  return (
    <article className="flex flex-col" data-objective={objective.id}>
      <header className="flex flex-wrap items-center gap-2 border-b border-line-subtle pb-3">
        <span className="rounded-control px-2 text-xs font-bold uppercase tracking-caps" style={{ background: "var(--unit-company-bg)", color: "var(--unit-company-tx)" }}>{t("home.objective")}</span>
        <h3 className="m-0 text-base font-bold text-fg">{objective.title}</h3>
        {objective.supports && (
          <>
            <span className="text-sm text-fg-muted">{t("home.team.supportsLabel")}</span>
            <span {...supportProps} role="button" title={objective.supports.unitName} className="rounded-full bg-selected px-3 text-xs font-bold text-accent outline-none hover:underline focus-visible:ring-2 focus-visible:ring-accent">{objective.supports.title}</span>
          </>
        )}
      </header>
      <div className="flex flex-col">{krs.map((k) => <KrLine key={k.id} kr={k} />)}</div>
    </article>
  );
}

/** A check-in in a feed: "Emma B. checked in Partner pipeline · Fri", the value with its status, and the note. Opens the key result. */
export function FeedItem({ item }: { item: FeedRow }) {
  const t = useT();
  const props = useItemProps()(`kr:${item.krId}`);
  return (
    <div {...props} role="button" className="flex gap-3 border-b border-line-subtle py-3 outline-none last:border-0 hover:bg-page focus-visible:ring-2 focus-visible:ring-accent" data-feed={item.id}>
      {item.author && <PersonAvatar initials={item.author.initials} color={item.author.color} size={32} />}
      <div className="min-w-0 flex-1 text-sm">
        <div className="text-fg-2"><b className="text-fg">{item.author?.name}</b> {t("home.checkedInFeed")} <b className="text-fg">{item.krTitle}</b> · {item.atLabel}</div>
        <div className="mt-1 flex items-center gap-2 font-bold text-fg"><StatusMark status={item.status} />{item.valueText}</div>
        {item.note && <p className="m-0 mt-1 text-fg-2">{item.note}</p>}
      </div>
    </div>
  );
}

/** A team member: lead, what they own and contribute to, and whether this week's check-ins are done. */
export function MemberRow({ m }: { m: MemberLine }) {
  const t = useT();
  const sub = [m.lead ? t("home.team.leadBadge") : "", m.owns ? t("home.team.owns", { n: m.owns }) : "", m.contributes ? t("home.team.contributes", { n: m.contributes }) : ""].filter(Boolean).join(" · ");
  return (
    <div className="flex items-center gap-3 border-b border-line-subtle py-3 last:border-0" data-member={m.person.id}>
      <PersonAvatar initials={m.person.initials} color={m.person.color} size={32} />
      <div className="min-w-0 flex-1">
        <div className="text-sm font-semibold text-fg">{m.person.name}</div>
        <div className="truncate text-xs text-fg-muted">{sub || m.title}</div>
      </div>
      {m.owns + m.contributes > 0 && (m.due ? <StatusPill status="at_risk" label={t("home.team.dueN", { n: m.due })} /> : <StatusPill status="on_track" label={t("home.team.done")} />)}
    </div>
  );
}

/** The team's header card: name, member avatars, people and lead, confidence ring and progress. */
export function TeamHeader({ unit, people }: { unit: { name: string; people: number; lead: P | null; confidence: number | null; tone: Tone; progress: number }; people: P[] }) {
  const t = useT();
  return (
    <section className="flex items-center gap-6 rounded-box border border-line bg-surface px-6 py-4 shadow-box" data-team-header>
      <h2 className="m-0 text-xl font-bold text-fg">{unit.name}</h2>
      <Avatars people={people.slice(0, 6)} size={32} />
      <span className="flex-1 text-sm text-fg-2">{[unit.people === 1 ? t("home.team.person") : t("home.team.people", { n: unit.people }), unit.lead ? t("home.team.lead", { name: unit.lead.name }) : ""].filter(Boolean).join(" · ")}</span>
      <ConfidenceRing value={unit.confidence} tone={unit.tone} size="md" label={t("home.confidence")} />
      <span className="flex flex-col"><b className="text-lg leading-tight text-fg">{unit.progress}%</b><span className="text-sm text-fg-muted">{t("okr.progressWord")}</span></span>
    </section>
  );
}

/** Units on one line each: lead, name, a few members, confidence (coloured) and progress. */
export function UnitLines({ units }: { units: UnitLine[] }) {
  const t = useT();
  if (!units.length) return <EmptyState title={t("home.noTeams")} />;
  return (
    <ul className="m-0 flex list-none flex-col p-0" aria-label={t("home.teams")}>
      {units.map((u) => (
        <li key={u.id} className="flex items-center gap-3 border-b border-line-subtle py-3 last:border-0" data-unit-line={u.id}>
          {u.lead ? <PersonAvatar initials={u.lead.initials} color={u.lead.color} size={28} /> : <span className="h-7 w-7" />}
          <span className="min-w-0 flex-1 truncate text-sm font-semibold text-fg">{u.name}</span>
          <Avatars people={u.people} size={20} />
          <span className="w-12 text-right text-sm font-bold" style={{ color: `var(--st-${u.tone}-tx)` }} title={t("okr.col.confidence")}>{signed(u.confidence)}</span>
          <ProgressBar value={u.progress} status={STATUS_OF[u.tone] ?? "completed"} width={96} label={t("okr.progressOf", { n: u.progress })} />
          <span className="w-12 text-right text-xs text-fg-2">{u.progress}%</span>
        </li>
      ))}
    </ul>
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
