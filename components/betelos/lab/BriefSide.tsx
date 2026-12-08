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

const TABS = ["outcomes", "money", "plan"] as const;
type Tab = (typeof TABS)[number];

/**
 * Executive brief › Portfolios: the side window beside the list (Tor's mockup; docs/decisions.md). It answers "what does this money buy?"
 * for the picked initiative — Outcomes (key results it moves, milestones, depends on and feeds), Money, Plan — and opens the full
 * item drawer from "Open initiative". Shown only while an initiative is picked; × closes it.
 */
export function BriefSide({ vm, id, onClose }: { vm: BriefVM; id: string; onClose: () => void }) {
  const t = useT();
  const { slug } = useApp();
  const { open } = useItem();
  const [d, setD] = useState<ItemDetailVM | null>(null);
  const [tab, setTab] = useState<Tab>("outcomes");
  const load = useCallback(async () => setD(await loadItem(slug, `initiative:${id}`)), [slug, id]);
  useEffect(() => { void load(); }, [load]);
  useEffect(() => { window.addEventListener("bt-write", load); return () => window.removeEventListener("bt-write", load); }, [load]);
  const ini = vm.initiatives.find((i) => i.id === id);
  const pillar = vm.pillars.find((p) => p.id === ini?.pillarId);
  const owner = vm.people.find((p) => p.id === ini?.ownerId);
  if (!ini) return null;
  const tasks = d?.levels.find((l) => l.level === "task");
  return (
    <aside aria-label={ini.name} data-testid="brief-side" className="sticky top-4 flex max-h-[calc(100vh-2rem)] flex-col overflow-hidden rounded-box border border-bd bg-white shadow-box">
      <header className="flex items-start gap-3 border-b border-bd px-5 pb-3 pt-4">
        <div className="min-w-0 flex-1">
          {pillar && <span className="kicker block truncate text-t2">{pillar.name}</span>}
          <h3 className="m-0 mt-1 text-[19px] font-bold leading-tight text-ink">{ini.name}</h3>
          <span className="mt-1.5 flex items-center gap-2 text-[14px] text-t2">
            {owner && <><PersonAvatar initials={owner.initials} color={owner.color} size={20} />{owner.name} ·</>}
            <StatusPill status={ini.tone} dot label={t(`iniStatus.${ini.status}`)} />
          </span>
        </div>
        <button type="button" onClick={onClose} aria-label={t("drawer.close")} title={t("drawer.close")} className="grid h-8 w-8 shrink-0 place-items-center rounded-btn text-t2 hover:bg-soft"><Icon name="x" size={18} /></button>
      </header>
      <div role="tablist" aria-label={ini.name} className="flex gap-1 border-b border-bd px-3">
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
                  <div className="grid grid-cols-[110px_1fr] gap-3 border-t border-bd-2 py-2 text-[14px]"><dt className="text-t2">{t("brief.progress")}</dt><dd className="m-0 text-right font-semibold text-ink">{ini.progress}%</dd></div>
                </dl>
              </section>
              {tasks && <section className="rounded-box border border-bd bg-white px-4 py-3"><h4 className="m-0 mb-1 text-[12.5px] font-bold uppercase tracking-[.1em] text-mut">{t("drawer.level.task")} · {tasks.rows.length}</h4><Rows rows={tasks.rows} onOpen={open} /></section>}
            </div>
          )}
      </div>
      <div className="border-t border-bd p-3">
        <Button variant="primary" className="w-full justify-center" onClick={() => open(`initiative:${id}`)}><Icon name="chevron-right" size={16} />{t("brief.openIni")}</Button>
      </div>
    </aside>
  );
}
