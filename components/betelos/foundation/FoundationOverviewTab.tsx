"use client";
import { Fragment } from "react";
import { useRouter } from "next/navigation";
import { useApp, useT } from "../Strings";
import { Button } from "../Button";
import { PersonAvatar } from "../PersonAvatar";
import { useItemProps } from "../drawer/useItem";
import { andList, lowerFirst } from "@/lib/domain/foundationStatus";
import type { FoundationOverviewVM } from "@/lib/db/foundationOverview";
import { cn } from "../cn";

const CHIP: Record<string, string> = { on_track: "on", at_risk: "risk", off_track: "off", breached: "off", within: "on", now: "now" };
const day = (d: string) => new Date(`${d}T00:00:00Z`).toLocaleDateString("en-GB", { weekday: "short", timeZone: "UTC" });
const num = (v: number, u: string) => `${v.toLocaleString("en-GB")}${u === "%" ? "%" : u ? ` ${u}` : ""}`;

/** A ui_string with {vars}; the values named in `bold` are shown bold (prototype ftOverview paragraph). */
function Rich({ text, vars, bold }: { text: string; vars: Record<string, string | number>; bold: string[] }) {
  const parts = text.split(/(\{\w+\})/);
  return <>{parts.map((p, i) => { const m = p.match(/^\{(\w+)\}$/); if (!m) return <Fragment key={i}>{p}</Fragment>; const v = String(vars[m[1]!] ?? ""); return bold.includes(m[1]!) ? <b key={i}>{v}</b> : <Fragment key={i}>{v}</Fragment>; })}</>;
}

/** Foundation › Overview (prototype ftOverview): the strategy in one paragraph, what changed recently, a tile per tab, and what needs attention. */
export function FoundationOverviewTab({ vm, ambition, year, way, people, onTab }: {
  vm: FoundationOverviewVM; way: number; ambition: { label: string; targetLabel: string }[]; year: string | number | null;
  people: Record<string, { name: string; initials: string; color: string }>; onTab: (tab: string) => void;
}) {
  const t = useT();
  const { slug } = useApp();
  const router = useRouter();
  const item = useItemProps();
  const x = vm.tiles;
  const and = t("common.and");
  const para = {
    customers: lowerFirst(vm.para.customers), countries: vm.para.countries, how: andList(vm.para.how.map((h) => h.toLowerCase()), and),
    horizon: vm.para.horizon, p: way, targets: andList(ambition.map((a) => `${a.targetLabel} ${lowerFirst(a.label)}`), and), year: year ?? "",
  };
  const chip = (s: string, label: string) => <span className={cn("whitespace-nowrap rounded-full px-2 py-0.5 text-[11.5px] font-bold", s === "now" ? "bg-navy text-white" : `bg-[var(--st-${CHIP[s] ?? "ns"}-bg)] text-[var(--st-${CHIP[s] ?? "ns"}-tx)]`)}>{label}</span>;
  const tile = (tab: string, st: string, stLabel: string, big: string, line: string, note: string) => (
    <button key={tab} type="button" data-tile={tab} onClick={() => onTab(tab)} className="flex flex-col gap-2 rounded-box border border-bd bg-white p-4 text-left hover:border-navy">
      <span className="flex items-start justify-between gap-2"><b className="text-[12.5px] font-extrabold uppercase tracking-[.1em] text-navy">{t(`fnd.tab.${tab}`)}</b>{chip(st, stLabel)}</span>
      <strong className="text-[21px] leading-tight text-ink">{big}</strong>
      <span className="text-[13.5px] text-t2">{line}</span>
      <em className="mt-auto text-[13px] not-italic text-t2">{note}</em>
    </button>
  );
  const att = [vm.attention.pillar && t("fnd.att.pillar", { name: vm.attention.pillar }), vm.attention.guard && t("fnd.att.guard", { name: lowerFirst(vm.attention.guard) }), vm.attention.vote && t("fnd.att.vote", { title: vm.attention.vote })].filter(Boolean) as string[];
  return (
    <div className="flex flex-col gap-4" data-testid="foundation-overview">
      <div className="grid grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)] gap-4">
        <section className="flex flex-col gap-3 rounded-box bg-sel p-5">
          <span className="text-[12px] font-extrabold uppercase tracking-[.1em] text-navy">{t("fnd.paraTitle")}</span>
          <p className="m-0 text-[16px] leading-relaxed text-ink"><Rich text={t("fnd.para")} vars={para} bold={["customers", "countries", "how", "horizon"]} /></p>
          <span className="flex gap-2"><Button variant="primary" onClick={() => router.push(`/${slug}/map/plans`)}>{t("fnd.presentMap")}</Button><Button onClick={() => onTab("pillars")}>{t("fnd.seePillars")}</Button></span>
        </section>
        <section className="flex flex-col">
          <h3 className="m-0 flex items-baseline gap-2 pb-2 text-[16px] font-bold text-ink">{t("fnd.changed")}<span className="text-[13px] font-normal text-t2">{t("fnd.fromCheckIns")}</span></h3>
          <ul className="m-0 list-none p-0" data-testid="foundation-feed">
            {vm.feed.map((f) => { const p = f.by ? people[f.by] : null; return (
              <li key={f.id} {...item(`key_result:${f.krId}`)} className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-start gap-2.5 rounded-btn border-b border-bd-2 px-1 py-2.5 text-[13.5px]">
                {p ? <PersonAvatar initials={p.initials} color={p.color} size={26} /> : <span />}
                <span className="flex flex-col"><b className="font-semibold">{f.name} {num(f.from, f.unit)} → {num(f.to, f.unit)}</b>{f.note && <span className="text-t2">{f.note}</span>}</span>
                <small className="whitespace-nowrap text-[12.5px] text-t2">{p?.name ?? ""} · {day(f.at)}</small>
              </li>); })}
            {!vm.feed.length && <li className="text-[13.5px] text-t2">{t("fnd.noUpdates")}</li>}
          </ul>
        </section>
      </div>
      <div className="grid grid-cols-5 gap-3" data-testid="foundation-tiles">
        {tile("pillars", x.pillars.status, t(`status.${x.pillars.status}`), t("fnd.tile.delivered", { n: x.pillars.avg }), t("fnd.tile.pillarsLine", { n: x.pillars.n, off: x.pillars.off, risk: x.pillars.risk }), x.pillars.weakest ? t("fnd.tile.weakest", { name: x.pillars.weakest.name, p: x.pillars.weakest.p }) : "")}
        {tile("wtp", x.wtp.status, t(`status.${x.wtp.status}`), t("fnd.tile.held", { n: x.wtp.held, of: x.wtp.n }), x.wtp.behind.length ? t("fnd.tile.behind", { names: andList(x.wtp.behind, and) }) : t("fnd.tile.allHeld"), t("fnd.tile.wtpNote"))}
        {tile("htw", x.htw.proven === x.htw.n ? "on_track" : "at_risk", t(x.htw.proven === x.htw.n ? "status.on_track" : "status.at_risk"), t("fnd.tile.proven", { n: x.htw.proven, of: x.htw.n }), t("fnd.tile.provenLine"), x.htw.open.join(" · ") || t("fnd.tile.allProven"))}
        {tile("horizons", "now", t("fnd.now"), t("fnd.tile.horizon", { name: x.horizon.name, p: x.horizon.used }), x.horizon.next ? t("fnd.tile.frameNext", { b: x.horizon.budget, next: x.horizon.next }) : t("fnd.tile.frame", { b: x.horizon.budget }), x.horizon.vote ? t("fnd.tile.vote", { title: x.horizon.vote }) : t("fnd.tile.noVote"))}
        {tile("values", x.guards.breached.length ? "breached" : "within", t(x.guards.breached.length ? "fnd.st.breached" : "fnd.st.within"), t(x.guards.breached.length === 1 ? "fnd.tile.breached1" : "fnd.tile.breachedN", { n: x.guards.breached.length }),
          x.guards.breached.map((g) => t("fnd.tile.against", { name: g.key, now: g.now, limit: g.limit })).join(" · ") || t("fnd.tile.allWithin"), t("fnd.tile.noData", { n: x.guards.noData }))}
      </div>
      {att.length > 0 && (
        <div className="flex flex-wrap items-center gap-3 rounded-box bg-[var(--st-risk-bg)] px-4 py-3 text-[14px]" data-testid="foundation-attention">
          <b className="text-[var(--st-risk-tx)]">{t("fnd.attention")}</b><span className="text-ink">{att.join(" · ")}.</span>
          <Button className="ml-auto" onClick={() => router.push(`/${slug}/meetings`)}>{t("fnd.addToReview")}</Button>
        </div>
      )}
    </div>
  );
}
