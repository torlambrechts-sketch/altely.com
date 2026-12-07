"use client";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useT } from "./Strings";
import { Icon } from "./Icon";
import { cn } from "./cn";
import type { NavItem } from "./nav";
import type { SidebarWidgets } from "@/lib/db/homeDash";

const DOT: Record<string, string> = { on_track: "on", at_risk: "risk", off_track: "off", completed: "done", not_started: "ns" };

/** Sidebar rows that show data instead of pages (nav kind "list" or "card"; `badge` names the data): the pillars list and the next-ritual card (prototype planPanel). */
export function SidebarWidget({ item, data, slug, href }: { item: NavItem; data: SidebarWidgets; slug: string; href: (route: string | null) => string }) {
  const t = useT();
  const params = useSearchParams();
  if (item.kind === "list" && item.badge === "pillars") {
    const on = params.get("pillar");
    const row = "flex items-center justify-between gap-2 rounded-btn px-3 py-2 text-[14.5px] text-ink hover:bg-soft";
    return (
      <li className="mt-3" data-widget="pillars">
        <div className="flex items-center justify-between px-3 pb-1.5"><span className="kicker">{item.label}</span>
          <Link prefetch={false} href={href(item.route)} aria-label={t("nav.addPillar")} title={t("nav.addPillar")} className="text-navy hover:opacity-80"><Icon name="plus" size={16} /></Link></div>
        <ul className="m-0 flex list-none flex-col gap-1 p-0">
          <li><Link prefetch={false} href={`/${slug}/strategy/plan`} className={cn(row, !on && "bg-sel font-semibold text-navy")}>{t("nav.allPillars")}<span className="text-[13px] font-normal text-mut">{data.pillars.length}</span></Link></li>
          {data.pillars.map((p, i) => (
            <li key={p.id}><Link prefetch={false} href={`/${slug}/strategy/plan?pillar=${p.id}`} className={cn(row, "items-start", on === p.id && "bg-sel font-semibold text-navy")}>
              <span className="flex items-start gap-2"><i aria-hidden className="mt-1.5 h-2 w-2 shrink-0 rounded-full" style={{ background: `var(--st-${DOT[p.status] ?? "ns"}-dot)` }} /><span>{i + 1}. {p.name}</span></span>
              <span className="text-[13px] font-normal text-mut">{p.progress}%</span>
            </Link></li>
          ))}
        </ul>
      </li>
    );
  }
  if (item.kind === "list" && item.badge === "links") return (
    <li className="mt-3" data-widget="links"><div className="kicker px-3 pb-1.5">{item.label}</div>
      <Link prefetch={false} href={href(item.route)} className="block px-3 text-[13.5px] text-t2 hover:text-navy">{t("nav.linksLine", { n: data.links.n, b: data.links.blockers })}</Link></li>
  );
  if (item.kind === "card" && item.badge === "nextRitual" && data.nextRitual) {
    const r = data.nextRitual;
    const date = new Date(`${r.date}T00:00:00Z`).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });
    return (
      <li className="mt-5" data-widget="next-ritual">
        <div className="flex flex-col gap-3 rounded-box bg-soft p-3">
          <Link prefetch={false} href={`/${slug}/meetings/${r.id}`} className="block rounded-btn border-l-4 border-[var(--st-risk-dot)] bg-white px-3 py-2 hover:bg-sel">
            <span className="block text-[12.5px] text-mut">{t("nav.next", { date })}</span>
            <b className="block text-[13.5px] text-ink">{r.name}</b>
          </Link>
          <Link prefetch={false} href={href(item.route)} className="self-start rounded-btn border border-navy bg-white px-3 py-1.5 text-[14px] font-semibold text-navy hover:bg-sel">{item.label}</Link>
        </div>
      </li>
    );
  }
  return null;
}
