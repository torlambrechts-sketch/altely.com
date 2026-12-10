"use client";
import { APP_NAME } from "@/lib/config";
import { Logo } from "./Logo";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { useState } from "react";
import { Icon } from "./Icon";
import { useApp, useT } from "./Strings";
import { cn } from "./cn";
import { href, locate, tabPages, subTabs, type NavItem } from "./nav";
import { UnitSwitch, type SwitchUnit } from "./UnitSwitch";
import { PersonMenu, type MenuPerson } from "./PersonMenu";

export type ShellProps = {
  slug: string; orgName: string; nav: NavItem[]; badges: Record<string, number>;
  units: SwitchUnit[]; me: MenuPerson; people: MenuPerson[]; isDemo: boolean; children: React.ReactNode;
};

/** Icon rail (modules) + section sidebar (pages) + top bar + top tabs. Everything comes from lib/nav.ts. */
export function AppShell({ slug, orgName, nav, badges, units, me, people, isDemo, children }: ShellProps) {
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
  // "!key|ui.string" is an alert shown through that string (e.g. "2 overdue").
  // "key|ui.string" shows the count through that string (e.g. "19 due").
  // "a,b|ui.string" fills {n} and {m} from two counts (e.g. "3 · 4").
  const keys = (b: string) => b.replace(/^!/, "").split("|")[0]!.split(",");
  const badge = (b: string | null) => (b ? badges[keys(b)[0]!] : undefined);
  const badgeText = (b: string, n: number) => (b.startsWith("!") && !b.includes("|") ? t("app.newN", { n }) : b.includes("|") ? t(b.split("|")[1]!, { n, m: badges[keys(b)[1] ?? ""] ?? 0 }) : n);
  const alertOf = (items: NavItem[]): number => items.reduce((n, i) => n + (i.badge?.startsWith("!") ? badge(i.badge) ?? 0 : 0) + alertOf(i.children), 0);
  const isOn = (i: NavItem) => here?.item.id === i.id || here?.page?.id === i.id;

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
        <div className="flex w-(--size-rail) flex-col items-center gap-2 bg-accent py-4">
          <Link prefetch={false} href={`/${slug}/home`} className="mb-3 grid h-10 w-10 place-items-center rounded-box bg-surface" aria-label={`${APP_NAME} · ${orgName}`}>
            <Logo size={24} />
          </Link>
          {main.map(railBtn)}
          <div className="mt-auto">{bottom.map(railBtn)}</div>
        </div>
        {!collapsed && mod && (
          <div className="w-(--size-sidebar) overflow-y-auto border-r border-line bg-surface px-4 py-5">
            <div className="flex items-start justify-between px-3">
              <div>
                <div className="text-xs font-semibold uppercase tracking-caps text-fg-muted">{orgName}</div>
                <div className="mt-1 text-lg font-bold text-accent">{mod.label}</div>
              </div>
              <button onClick={() => setCollapsed(true)} aria-label={t("app.collapseMenu")} className="mt-1 text-fg-muted hover:text-accent"><Icon name="chevron-left" size={18} /></button>
            </div>
            <ul className="mt-5 flex list-none flex-col gap-1 p-0">
              {mod.children.map((c) =>
                c.kind === "section" ? (
                  <li key={c.id} className="mt-3">
                    <div className="kicker px-3 pb-2">{c.label}</div>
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
        <header data-shell-topbar className="flex h-(--size-topbar) items-center gap-4 border-b border-line bg-surface px-6">
          <button onClick={() => setCollapsed((c) => !c)} aria-label={t("app.collapseMenu")} className="grid h-10 w-10 place-items-center rounded-control border border-line-input text-fg hover:bg-soft">
            <Icon name="panel-left-close" size={18} />
          </button>
          <div className="flex-1 text-base text-fg-2">
            {mod?.label}{here?.page && <> / <b className="font-semibold text-fg">{here.page.label}</b></>}
          </div>
          <UnitSwitch units={units} selectedId={unitId} />
          <PersonMenu me={me} people={people} isDemo={isDemo} />
        </header>

        <div className="px-8 pb-16">
          {pages.length > 1 && (
            <div role="tablist" className="flex gap-9 border-b border-line pt-6" aria-label={mod?.label}>
              {pages.map((p) => (
                <Link prefetch={false} key={p.id} role="tab" aria-selected={tabOn(p)} href={href(slug, p.route, unit)}
                  className={cn("-mb-px border-b-3 border-transparent pb-3 text-sm font-bold uppercase tracking-caps text-fg hover:text-accent", tabOn(p) && "border-accent text-accent")}>
                  {p.label}
                  {p.badge?.startsWith("!") && (badge(p.badge) ?? 0) > 0 && <span className="ml-2 inline-grid h-5 min-w-5 place-items-center rounded-full bg-danger px-1 align-middle text-xs font-bold text-on-accent">{badge(p.badge)}</span>}
                </Link>
              ))}
            </div>
          )}
          {subs.length > 0 && (
            <div role="tablist" aria-label={pages.find((p) => p.kind === "section" && tabOn(p))?.label} className="mt-5 inline-flex gap-1 rounded-box bg-soft p-1">
              {subs.map((p) => (
                <Link prefetch={false} key={p.id} role="tab" aria-selected={isOn(p)} href={href(slug, p.route, unit)}
                  className={cn("rounded-control px-3 py-2 text-sm text-fg-2 hover:text-accent", isOn(p) && "bg-surface font-semibold text-accent shadow-box")}>{p.label}</Link>
              ))}
            </div>
          )}
          <main className="mx-auto max-w-(--size-content) pt-8">{children}</main>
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
          className={cn("flex items-center justify-between rounded-control px-3 py-2 text-base text-fg hover:bg-soft", open && "bg-selected font-semibold text-accent")}>
          {sub ? <span className="flex flex-col"><span>{item.label}</span><span className="text-xs font-normal text-fg-2">{sub}</span></span> : item.label}
          {n !== undefined && (!item.badge?.startsWith("!") || n > 0) && <span className="text-sm font-normal text-fg-muted">{badgeText(item.badge!, n)}</span>}
        </Link>
        {open && tabs.length > 0 && (
          <ul className="mt-1 flex list-none flex-col gap-0.5 p-0 pl-4">
            {tabs.slice(1).map((tb) => (
              <li key={tb.id}>
                <Link prefetch={false} href={href(slug, tb.route, unit)} className={cn("block rounded-control px-3 py-2 text-sm text-fg-2 hover:bg-soft", here?.item.id === tb.id && "bg-selected font-semibold text-accent")}>{tb.label}</Link>
              </li>
            ))}
          </ul>
        )}
      </li>
    );
  }
}
