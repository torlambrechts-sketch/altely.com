"use client";
import { APP_NAME } from "@/lib/config";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { useState } from "react";
import { Icon } from "./Icon";
import { SidebarWidget } from "./SidebarWidget";
import type { SidebarWidgets } from "@/lib/db/homeDash";
import { useApp, useT } from "./Strings";
import { cn } from "./cn";
import { href, locate, tabPages, subTabs, type NavItem } from "./nav";
import { UnitSwitch, type SwitchUnit } from "./UnitSwitch";
import { PersonMenu, type MenuPerson } from "./PersonMenu";

export type ShellProps = {
  slug: string; orgName: string; nav: NavItem[]; badges: Record<string, number>; widgets: SidebarWidgets;
  units: SwitchUnit[]; me: MenuPerson; people: MenuPerson[]; isDemo: boolean; children: React.ReactNode;
};

/** Icon rail (modules) + section sidebar (pages) + top bar + top tabs. Everything comes from nav_items. */
export function AppShell({ slug, orgName, nav, badges, widgets, units, me, people, isDemo, children }: ShellProps) {
  const t = useT();
  const { t: strings } = useApp();
  const path = usePathname().replace(`/${slug}/`, "").replace(`/${slug}`, "");
  const query = useSearchParams();
  const unit = query.get("unit");
  const unitId = units.some((u) => u.id === unit) ? unit! : (units.find((u) => !u.parentId)?.id ?? "");
  const here = locate(nav, path, query);
  const [collapsed, setCollapsed] = useState(false);
  const mod = here?.module;
  const pages = mod ? tabPages(mod) : [];
  const subs = mod ? subTabs(mod, here?.page ?? null) : [];
  const tabOn = (p: NavItem) => isOn(p) || (p.kind === "section" && p.children.some(isOn));
  const main = nav.filter((m) => m.key !== "settings");
  const bottom = nav.filter((m) => m.key === "settings");
  // A badge key with a leading "!" is an alert (red count on the rail icon and tab, "n new" in the sidebar).
  // "key|ui.string" shows the count through that string (e.g. "19 due").
  // "a,b|ui.string" fills {n} and {m} from two counts (e.g. "3 · 4").
  const keys = (b: string) => b.replace(/^!/, "").split("|")[0]!.split(",");
  const badge = (b: string | null) => (b ? badges[keys(b)[0]!] : undefined);
  const badgeText = (b: string, n: number) => (b.startsWith("!") ? t("app.newN", { n }) : b.includes("|") ? t(b.split("|")[1]!, { n, m: badges[keys(b)[1] ?? ""] ?? 0 }) : n);
  const alertOf = (items: NavItem[]): number => items.reduce((n, i) => n + (i.badge?.startsWith("!") ? badge(i.badge) ?? 0 : 0) + alertOf(i.children), 0);
  const isOn = (i: NavItem) => here?.item.id === i.id || here?.page?.id === i.id;

  const railBtn = (m: NavItem) => (
    <Link prefetch={false} key={m.id} href={href(slug, m.route, unit)} title={m.label} aria-label={alertOf(m.children) > 0 ? `${m.label}, ${t("app.unread", { n: alertOf(m.children) })}` : m.label} aria-current={mod?.id === m.id ? "page" : undefined}
      className={cn("relative grid h-11 w-11 place-items-center rounded-xl text-white hover:bg-navy-2", mod?.id === m.id && "bg-white text-navy hover:bg-white")}>
      <Icon name={m.icon} size={21} />
      {alertOf(m.children) > 0 && <span className="absolute -right-1 -top-1 grid h-5 min-w-5 place-items-center rounded-full bg-[var(--badge)] px-1 text-[11px] font-bold text-white ring-2 ring-navy" aria-hidden>{alertOf(m.children)}</span>}
    </Link>
  );

  return (
    <div className="flex min-h-screen">
      <nav className="sticky top-0 flex h-screen shrink-0" aria-label={orgName}>
        <div className="flex w-[72px] flex-col items-center gap-1.5 bg-navy py-4">
          <Link prefetch={false} href={`/${slug}/home`} className="mb-3 grid h-10 w-10 place-items-center rounded-xl bg-white text-[17px] font-extrabold text-navy" aria-label={orgName}>
            {APP_NAME.slice(0, 1)}
          </Link>
          {main.map(railBtn)}
          <div className="mt-auto">{bottom.map(railBtn)}</div>
        </div>
        {!collapsed && mod && (
          <div className="w-[224px] overflow-y-auto border-r border-bd bg-white px-3.5 py-5">
            <div className="flex items-start justify-between px-2.5">
              <div>
                <div className="text-[12px] font-semibold uppercase tracking-[.1em] text-mut">{orgName}</div>
                <div className="mt-1 text-[20px] font-bold text-navy">{mod.label}</div>
              </div>
              <button onClick={() => setCollapsed(true)} aria-label={t("app.collapseMenu")} className="mt-1 text-mut hover:text-navy"><Icon name="chevron-left" size={18} /></button>
            </div>
            <ul className="mt-5 flex list-none flex-col gap-1 p-0">
              {mod.children.map((c) =>
                c.kind === "list" || c.kind === "card" ? <SidebarWidget key={c.id} item={c} data={widgets} slug={slug} href={(r) => href(slug, r, unit)} /> :
                c.kind === "section" ? (
                  <li key={c.id} className="mt-3">
                    <div className="kicker px-3 pb-1.5">{c.label}</div>
                    <ul className="flex list-none flex-col gap-1 p-0">{c.children.map((p) => <SideLink key={p.id} item={p} />)}</ul>
                  </li>
                ) : (
                  <SideLink key={c.id} item={c} />
                ),
              )}
            </ul>
          </div>
        )}
      </nav>

      <div className="min-w-0 flex-1">
        <header className="flex h-[72px] items-center gap-4 border-b border-bd bg-white px-6">
          <button onClick={() => setCollapsed((c) => !c)} aria-label={t("app.collapseMenu")} className="grid h-10 w-10 place-items-center rounded-btn border border-ibd text-ink hover:bg-soft">
            <Icon name="panel-left-close" size={18} />
          </button>
          <div className="flex-1 text-[15px] text-t2">
            {mod?.label}{here?.page && <> / <b className="font-semibold text-ink">{here.page.label}</b></>}
          </div>
          <input aria-label={t("common.search")} placeholder={t("app.search")} className="h-10 w-[200px] rounded-btn border border-ibd px-3 text-[15px] outline-none focus:border-navy" />
          <UnitSwitch units={units} selectedId={unitId} />
          <PersonMenu me={me} people={people} isDemo={isDemo} />
        </header>

        <div className="px-8 pb-16">
          {pages.length > 1 && (
            <div role="tablist" className="flex gap-9 border-b border-bd pt-6" aria-label={mod?.label}>
              {pages.map((p) => (
                <Link prefetch={false} key={p.id} role="tab" aria-selected={tabOn(p)} href={href(slug, p.route, unit)}
                  className={cn("-mb-px border-b-[3px] border-transparent pb-3 text-[14.5px] font-bold uppercase tracking-[.03em] text-ink hover:text-navy", tabOn(p) && "border-navy text-navy")}>
                  {p.label}
                  {p.badge?.startsWith("!") && (badge(p.badge) ?? 0) > 0 && <span className="ml-1.5 inline-grid h-5 min-w-5 place-items-center rounded-full bg-[var(--badge)] px-1 align-middle text-[11px] font-bold text-white">{badge(p.badge)}</span>}
                </Link>
              ))}
            </div>
          )}
          {subs.length > 0 && (
            <div role="tablist" aria-label={pages.find((p) => p.kind === "section" && tabOn(p))?.label} className="mt-5 inline-flex gap-1 rounded-box bg-soft p-1">
              {subs.map((p) => (
                <Link prefetch={false} key={p.id} role="tab" aria-selected={isOn(p)} href={href(slug, p.route, unit)}
                  className={cn("rounded-btn px-3 py-1.5 text-[14px] text-t2 hover:text-navy", isOn(p) && "bg-white font-semibold text-navy shadow-box")}>{p.label}</Link>
              ))}
            </div>
          )}
          <main className="pt-8">{children}</main>
          {/* Visual placeholder: Ask Betelos is not built yet (docs/hardcoded.md). */}
          <button type="button" tabIndex={-1} aria-hidden title={t("app.soon")} className="pointer-events-none fixed bottom-6 right-6 z-30 flex items-center gap-2 rounded-full bg-navy px-5 py-3.5 text-[15px] font-semibold text-white shadow-box">
            <Icon name="sparkles" size={18} />{t("app.ask")}
          </button>
        </div>
      </div>
    </div>
  );

  function SideLink({ item }: { item: NavItem }) {
    const n = badge(item.badge);
    // A short line under the label when ui_strings has one (nav.sub.<key>, e.g. the Map views).
    const sub = strings[`nav.sub.${item.key}`];
    const tabs = item.children.filter((c) => c.kind === "tab");
    const open = isOn(item) || tabs.some(isOn);
    return (
      <li>
        <Link prefetch={false} href={href(slug, item.route, unit)} aria-current={here?.item.id === item.id ? "page" : undefined}
          className={cn("flex items-center justify-between rounded-btn px-3 py-2 text-[15px] text-ink hover:bg-soft", open && "bg-sel font-semibold text-navy")}>
          {sub ? <span className="flex flex-col"><span>{item.label}</span><span className="text-[12.5px] font-normal text-t2">{sub}</span></span> : item.label}
          {n !== undefined && (!item.badge?.startsWith("!") || n > 0) && <span className="text-[13px] font-normal text-mut">{badgeText(item.badge!, n)}</span>}
        </Link>
        {open && tabs.length > 0 && (
          <ul className="mt-1 flex list-none flex-col gap-0.5 p-0 pl-4">
            {tabs.slice(1).map((tb) => (
              <li key={tb.id}>
                <Link prefetch={false} href={href(slug, tb.route, unit)} className={cn("block rounded-btn px-3 py-1.5 text-[14.5px] text-t2 hover:bg-soft", here?.item.id === tb.id && "bg-sel font-semibold text-navy")}>{tb.label}</Link>
              </li>
            ))}
          </ul>
        )}
      </li>
    );
  }
}
