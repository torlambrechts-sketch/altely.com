"use client";
import { useT } from "../Strings";
import { ContentBox } from "../ContentBox";
import { PersonAvatar } from "../PersonAvatar";
import { EmptyState } from "../EmptyState";
import { useItemProps } from "../drawer/useItem";
import { StatusMark } from "../home/Okr";
import type { KrRow, P, PillarCard as Pillar } from "../home/types";

/** Purpose and ambition, side by side, at the top of the foundation. */
export function StrategyStatement({ purpose, ambition, horizon }: { purpose: string; ambition: string; horizon: string }) {
  const t = useT();
  return (
    <section className="grid grid-cols-2 gap-8 rounded-box border border-line bg-surface px-8 py-6 shadow-box" data-statement>
      <div className="flex flex-col gap-2"><h2 className="kicker m-0">{t("strategy.purpose")}</h2><p className="m-0 text-lg font-bold text-fg">{purpose}</p></div>
      <div className="flex flex-col gap-2"><h2 className="kicker m-0">{t("strategy.ambition", { horizon })}</h2><p className="m-0 text-lg font-bold text-fg">{ambition}</p></div>
    </section>
  );
}

function PillarKr({ kr }: { kr: KrRow }) {
  const props = useItemProps()(`kr:${kr.id}`);
  return (
    <li>
      <div {...props} role="button" className="flex items-start gap-2 rounded-control px-2 py-1 text-sm outline-none hover:bg-page focus-visible:ring-2 focus-visible:ring-accent">
        <StatusMark status={kr.status} />
        <span className="min-w-0 flex-1 text-fg-2">{kr.title}</span>
        <span className="shrink-0 whitespace-nowrap text-xs font-semibold" style={{ color: `var(--st-${kr.tone}-tx)` }}>{kr.valueText}</span>
      </div>
    </li>
  );
}

function Owner({ p }: { p: P | null }) {
  const t = useT();
  if (!p) return null;
  return <span className="flex items-center gap-2 text-xs text-fg-muted"><PersonAvatar initials={p.initials} color={p.color} size={20} />{t("strategy.pillarOwner")}: {p.name}</span>;
}

/** One pillar: a coloured top edge, the title, its owner and its company objectives with their key results (status, value of target). */
export function PillarCard({ pillar }: { pillar: Pillar }) {
  const t = useT();
  return (
    <article className="flex flex-col gap-4 rounded-box border border-t-4 border-line bg-surface p-6 shadow-box" style={{ borderTopColor: `var(--pillar-${pillar.tone})` }} data-pillar>
      <header className="flex flex-col gap-1">
        <span className="kicker">{t("strategy.pillar")}</span>
        <h3 className="m-0 text-base font-bold text-fg">{pillar.title}</h3>
        <Owner p={pillar.owner} />
      </header>
      {!pillar.objectives.length ? <EmptyState title={t("strategy.noObjectives")} /> : pillar.objectives.map((o) => (
        <section key={o.id} className="flex flex-col gap-1">
          <h4 className="m-0 text-sm font-semibold text-fg">{o.title}</h4>
          <ul className="m-0 flex list-none flex-col p-0">{o.krs.map((k) => <PillarKr key={k.id} kr={k} />)}</ul>
        </section>
      ))}
    </article>
  );
}

/** The pillars, side by side. */
export function PillarGrid({ pillars }: { pillars: Pillar[] }) {
  const t = useT();
  return (
    <section aria-label={t("strategy.pillars")} className="grid gap-4" style={{ gridTemplateColumns: `repeat(${Math.max(1, Math.min(4, pillars.length))}, minmax(0,1fr))` }} data-pillars>
      {pillars.map((p) => <PillarCard key={p.id} pillar={p} />)}
    </section>
  );
}

/** "How we work": short numbered rules. */
export function HowWeWork({ items }: { items: string[] }) {
  const t = useT();
  return (
    <ContentBox boxKey="strategy.how" title={t("strategy.howWeWork")}>
      <ol className="m-0 flex list-none flex-col gap-3 p-0">
        {items.map((x, i) => (
          <li key={i} className="flex items-start gap-3 text-sm text-fg-2">
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-selected text-xs font-bold text-accent">{i + 1}</span>
            <span className="pt-1">{x}</span>
          </li>
        ))}
      </ol>
    </ContentBox>
  );
}

export type PeriodInfo = { horizon: string; current: string; nextReview: string; owner: P | null; ownerNote: string; published: string | null };

/** The strategy period: horizon, current period, next review, owner, and when it was published. */
export function StrategyPeriod({ period }: { period: PeriodInfo }) {
  const t = useT();
  const rows: [string, React.ReactNode][] = [
    [t("strategy.horizon"), period.horizon],
    [t("strategy.current"), period.current],
    [t("strategy.nextReview"), period.nextReview],
    [t("strategy.owner"), period.owner ? <span className="flex items-center gap-2"><PersonAvatar initials={period.owner.initials} color={period.owner.color} size={20} /><span>{[period.owner.name, period.ownerNote].filter(Boolean).join(" ")}</span></span> : "—"],
  ];
  return (
    <ContentBox boxKey="strategy.period" title={t("strategy.period")}
      actions={period.published ? <span className="whitespace-nowrap rounded-full px-3 py-1 text-xs font-bold" style={{ background: "var(--st-on-bg)", color: "var(--st-on-tx)" }}>{t("strategy.published", { date: period.published })}</span> : undefined}>
      <dl className="m-0 flex flex-col gap-3">
        {rows.map(([k, v]) => (
          <div key={k} className="flex flex-col gap-1 border-b border-line-subtle pb-3 last:border-0 last:pb-0">
            <dt className="text-xs font-semibold text-fg-muted">{k}</dt>
            <dd className="m-0 text-sm text-fg">{v}</dd>
          </div>
        ))}
      </dl>
    </ContentBox>
  );
}
