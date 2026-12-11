"use client";
import { APP_NAME } from "@/lib/config";
import { Logo } from "./Logo";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { useState } from "react";
import { Icon } from "./Icon";
import { useT } from "./Strings";
import { cn } from "./cn";
import { href, locate, shellNav, type NavItem } from "./nav";
import { SectionsProvider } from "./Sections";
import { UnitSwitch, type SwitchUnit } from "./UnitSwitch";
import { PersonMenu, type MenuPerson } from "./PersonMenu";
import { AskAltely } from "./AskAltely";

export type ShellProps = {
  slug: string; orgName: string; nav: NavItem[]; badges: Record<string, number>;
  units: SwitchUnit[]; me: MenuPerson; people: MenuPerson[]; isDemo: boolean; children: React.ReactNode;
};

/** Icon rail (modules) + top bar (collapse, breadcrumb Altely / Module / Tab / Section, Ask Altely, organisation, inbox, person) + one tab row directly under it; sections go to the toolbar's section switch (spec v16 page anatomy). Everything comes from lib/nav.ts. */
export function AppShell({ slug, orgName, nav, badges, units, me, people, isDemo, children }: ShellProps) {
  const t = useT();
  const path = usePathname().replace(`/${slug}/`, "").replace(`/${slug}`, "");
  const query = useSearchParams();
  const unit = query.get("unit");
  const unitId = units.some((u) => u.id === unit) ? unit! : (units.find((u) => !u.parentId)?.id ?? "");
  const here = locate(nav, path, query);
  const [collapsed, setCollapsed] = useState(false);
  const mod = here?.module;
  const { tabs: allTabs, activeTab, sections: secs, activeSection: activeSec, crumbs } = shellNav(here);
  // Tabs scoped to a unit (the team page) show only once a unit is chosen.
  const tabs = allTabs.filter((p) => p.scope !== "unit" || !!unit);
  const shownCrumbs = crumbs.filter((c) => c.scope !== "unit" || !!unit);
  const sections = secs.length ? { label: activeTab!.label, activeId: activeSec?.id ?? null, items: secs.map((x) => ({ id: x.id, label: x.label, href: href(slug, x.route, unit), count: x.badge && !x.badge.includes("|") ? badges[x.badge] : undefined })) } : null;
  const main = nav.filter((m) => m.key !== "settings" && m.key !== "inbox");
  const inbox = nav.find((m) => m.key === "inbox");
  const bottom = nav.filter((m) => m.key === "settings");
  // A badge key with a leading "!" is an alert (red count on the rail icon and tab, "n new" in the sidebar).
  // "!key|ui.string" is an alert shown through that string (e.g. "2 overdue").
  // "key|ui.string" shows the count through that string (e.g. "19 due").
  // "a,b|ui.string" fills {n} and {m} from two counts (e.g. "3 · 4").
  const keys = (b: string) => b.replace(/^!/, "").split("|")[0]!.split(",");
  const badge = (b: string | null) => (b ? badges[keys(b)[0]!] : undefined);
  const alertOf = (items: NavItem[]): number => items.reduce((n, i) => n + (i.badge?.startsWith("!") ? badge(i.badge) ?? 0 : 0) + alertOf(i.children), 0);

  const railBtn = (m: NavItem) => (
    <Link prefetch={false} key={m.id} href={href(slug, m.route, unit)} title={m.label} aria-label={alertOf(m.children) > 0 ? `${m.label}, ${t("app.unread", { n: alertOf(m.children) })}` : m.label} aria-current={mod?.id === m.id ? "page" : undefined}
      className={cn("relative grid h-11 w-11 place-items-center rounded-box text-on-accent hover:bg-accent-hover", mod?.id === m.id && "bg-surface text-accent hover:bg-surface")}>
      <Icon name={m.icon} size={21} />
      {alertOf(m.children) > 0 && <span className="absolute -right-1 -top-1 grid h-5 min-w-5 place-items-center rounded-full bg-danger px-1 text-xs font-bold text-on-accent ring-2 ring-accent" aria-hidden>{alertOf(m.children)}</span>}
    </Link>
  );

  return (
    <div className="flex min-h-screen">
      <nav data-no-print className="sticky top-0 flex h-screen shrink-0" aria-label={orgName}>
        <div className={cn("flex w-(--size-rail) flex-col items-center gap-2 bg-accent py-4", collapsed && "hidden")} data-rail>
          <Link prefetch={false} href={`/${slug}/home`} className="mb-3 grid h-10 w-10 place-items-center rounded-box bg-surface" aria-label={`${APP_NAME} · ${orgName}`}>
            <Logo size={24} />
          </Link>
          {main.map(railBtn)}
          <div className="mt-auto">{bottom.map(railBtn)}</div>
        </div>
      </nav>

      <div className="min-w-0 flex-1">
        <header data-shell-topbar className="flex h-(--size-topbar) items-center gap-4 border-b border-line bg-surface px-8 wide:px-12">
          <button onClick={() => setCollapsed((c) => !c)} aria-label={t("app.collapseMenu")} className="grid h-10 w-10 place-items-center rounded-control border border-line-input text-fg hover:bg-soft">
            <Icon name="panel-left-close" size={18} />
          </button>
          <nav className="flex-1 text-base text-fg-2" aria-label={t("app.breadcrumb")} data-breadcrumb>
            <Link prefetch={false} href={`/${slug}/home`} className="hover:text-accent">{APP_NAME}</Link>
            {shownCrumbs.map((c, i) => <span key={c.id}> / {i < shownCrumbs.length - 1 ? <Link prefetch={false} href={href(slug, c.route, unit)} className="hover:text-accent">{c.label}</Link> : <b className="font-semibold text-fg">{c.label}</b>}</span>)}
          </nav>
          <AskAltely nav={nav} />
          <UnitSwitch units={units} selectedId={unitId} />
          {inbox && (() => { const n = alertOf(inbox.children); return (
            <Link prefetch={false} href={href(slug, inbox.route, unit)} title={inbox.label} data-topbar-inbox aria-current={mod?.id === inbox.id ? "page" : undefined}
              aria-label={n > 0 ? `${inbox.label}, ${t("app.unread", { n })}` : inbox.label}
              className={cn("relative grid h-10 w-10 place-items-center rounded-control border border-line-input text-fg hover:bg-soft", mod?.id === inbox.id && "border-accent text-accent")}>
              <Icon name="bell" size={18} />
              {n > 0 && <span className="absolute -right-1 -top-1 grid h-5 min-w-5 place-items-center rounded-full bg-danger px-1 text-xs font-bold text-on-accent" aria-hidden>{n}</span>}
            </Link>); })()}
          <PersonMenu me={me} people={people} isDemo={isDemo} />
        </header>

        <div className="px-8 pb-16 wide:px-12">
          {tabs.length > 0 && (
            <div role="tablist" className="mt-4 flex h-12 items-end gap-6 border-b border-line" aria-label={mod?.label} data-tab-row>
              {tabs.map((p) => (
                <Link prefetch={false} key={p.id} role="tab" aria-selected={p.id === activeTab?.id} href={href(slug, p.route, unit)}
                  className={cn("-mb-px flex items-center border-b-3 border-transparent pb-3 text-sm font-bold uppercase tracking-caps text-fg hover:text-accent", p.id === activeTab?.id && "border-accent text-accent")}>
                  {p.label}
                  {p.badge?.startsWith("!") && (badge(p.badge) ?? 0) > 0 && <span className="ml-2 inline-grid h-5 min-w-5 place-items-center rounded-full bg-danger px-1 align-middle text-xs font-bold text-on-accent">{badge(p.badge)}</span>}
                </Link>
              ))}
            </div>
          )}
          <SectionsProvider value={sections}><main className="pt-6">{children}</main></SectionsProvider>
        </div>
      </div>
    </div>
  );
}
