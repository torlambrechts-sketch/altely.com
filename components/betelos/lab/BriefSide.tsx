"use client";
import { useCallback, useEffect, useState } from "react";
import { useApp, useT } from "../Strings";
import { useItem } from "../drawer/useItem";
import { BriefMoney, BriefOutcomes, Rows } from "../drawer/ItemDrawer";
import { PersonAvatar } from "../PersonAvatar";
import { StatusPill } from "../StatusPill";
import { Button } from "../Button";
import { Icon } from "../Icon";
import { cn } from "../cn";
import { loadItem } from "@/lib/db/itemActions";
import type { ItemDetailVM } from "@/lib/db/itemDetail";
import type { BriefVM } from "@/lib/db/brief";
import type { SpendHealth } from "@/lib/domain/brief";
import type { Status } from "@/lib/domain/enums";

const HEALTH_TONE: Record<SpendHealth, Status> = { on_plan: "on_track", watch: "at_risk", at_risk: "off_track" };

const TABS = ["outcomes", "money", "plan"] as const;
type Tab = (typeof TABS)[number];

/**
 * Executive brief › Portfolios: the side window beside the list (Tor's mockup; docs/decisions.md). It answers "what does this money buy?"
 * for the picked initiative — Outcomes (key results it moves, milestones, depends on and feeds), Money, Plan — and opens the full
 * item drawer from "Open initiative". Shown only while an initiative is picked; × closes it.
 */
export function BriefSide({ vm, itemKey, onClose }: { vm: BriefVM; itemKey: string; onClose: () => void }) {
  const [type, id] = itemKey.split(":") as ["initiative" | "pillar", string];
  const t = useT();
  const { slug } = useApp();
  const { open } = useItem();
  const [d, setD] = useState<ItemDetailVM | null>(null);
  const [tab, setTab] = useState<Tab>("outcomes");
  const load = useCallback(async () => setD(await loadItem(slug, itemKey)), [slug, itemKey]);
  useEffect(() => { void load(); }, [load]);
  useEffect(() => { window.addEventListener("bt-write", load); return () => window.removeEventListener("bt-write", load); }, [load]);
  // The picked item: one initiative, or a whole portfolio (pillar) and its initiatives.
  const ini = type === "initiative" ? vm.initiatives.find((i) => i.id === id) : undefined;
  const pil = type === "pillar" ? vm.pillars.find((p) => p.id === id) : vm.pillars.find((p) => p.id === ini?.pillarId);
  const head = ini ? { name: ini.name, ownerId: ini.ownerId, tone: ini.tone, status: t(`iniStatus.${ini.status}`), kicker: pil?.name ?? "" }
    : pil ? { name: pil.name, ownerId: pil.ownerId, tone: HEALTH_TONE[pil.money.health], status: t(`brief.health.${pil.money.health}`), kicker: t("brief.portfolioN", { n: vm.initiatives.filter((i) => i.pillarId === pil.id).length }) } : null;
  const owner = vm.people.find((p) => p.id === head?.ownerId);
  if (!head) return null;
  const list = d?.levels.find((l) => l.level === (type === "pillar" ? "initiative" : "task"));
  const progress = ini ? ini.progress : d?.progress ?? null;
  return (
    <aside aria-label={head.name} data-testid="brief-side" data-side={itemKey} className="sticky top-4 flex max-h-[calc(100vh-2rem)] flex-col overflow-hidden rounded-box border border-bd bg-white shadow-box">
      <header className="flex items-start gap-3 border-b border-bd px-5 pb-3 pt-4">
        <div className="min-w-0 flex-1">
          <span className="kicker block truncate text-t2">{head.kicker}</span>
          <h3 className="m-0 mt-1 text-[19px] font-bold leading-tight text-ink">{head.name}</h3>
          <span className="mt-1.5 flex items-center gap-2 text-[14px] text-t2">
            {owner && <><PersonAvatar initials={owner.initials} color={owner.color} size={20} />{owner.name} ·</>}
            <StatusPill status={head.tone} dot label={head.status} />
          </span>
        </div>
        <button type="button" onClick={onClose} aria-label={t("drawer.close")} title={t("drawer.close")} className="grid h-8 w-8 shrink-0 place-items-center rounded-btn text-t2 hover:bg-soft"><Icon name="x" size={18} /></button>
      </header>
      <div role="tablist" aria-label={head.name} className="flex gap-1 border-b border-bd px-3">
        {TABS.map((x) => (
          <button key={x} type="button" role="tab" aria-selected={tab === x} onClick={() => setTab(x)}
            className={cn("border-b-[3px] px-2.5 py-2.5 text-[14.5px] font-semibold", tab === x ? "border-navy text-navy" : "border-transparent text-t2 hover:text-navy")}>{t(`brief.tab.${x}`)}</button>
        ))}
      </div>
      <div className="flex-1 overflow-y-auto bg-[var(--bg)] p-3">
        {!d?.brief ? <p className="m-0 p-4 text-[14px] text-mut">{t("brief.loading")}</p>
          : tab === "outcomes" ? <BriefOutcomes b={d.brief} onOpen={open} />
          : tab === "money" ? <BriefMoney m={d.brief.money} />
          : (
            <div className="flex flex-col gap-3" data-testid="brief-side-plan">
              <section className="rounded-box border border-bd bg-white px-4 py-3">
                <dl className="m-0 flex flex-col">
                  {d.details.map((x) => (
                    <div key={x.labelKey} className="grid grid-cols-[110px_1fr] gap-3 border-t border-bd-2 py-2 text-[14px] first:border-0">
                      <dt className="text-t2">{t(x.labelKey)}</dt><dd className="m-0 text-right font-semibold text-ink">{x.value}</dd>
                    </div>
                  ))}
                  <div className="grid grid-cols-[110px_1fr] gap-3 border-t border-bd-2 py-2 text-[14px]"><dt className="text-t2">{t("brief.progress")}</dt><dd className="m-0 text-right font-semibold text-ink">{progress ?? "—"}%</dd></div>
                </dl>
              </section>
              {list && <section className="rounded-box border border-bd bg-white px-4 py-3"><h4 className="m-0 mb-1 text-[12.5px] font-bold uppercase tracking-[.1em] text-mut">{t(`drawer.level.${list.level}`)} · {list.rows.length}</h4><Rows rows={list.rows} onOpen={open} /></section>}
            </div>
          )}
      </div>
      <div className="border-t border-bd p-3">
        <Button variant="primary" className="w-full justify-center" onClick={() => open(itemKey)}><Icon name="chevron-right" size={16} />{t(type === "pillar" ? "brief.openPortfolio" : "brief.openIni")}</Button>
      </div>
    </aside>
  );
}
