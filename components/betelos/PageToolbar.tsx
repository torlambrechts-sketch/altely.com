"use client";
import { useEffect, useRef, useTransition } from "react";
import { useRouter, useSearchParams, usePathname } from "next/navigation";
import * as Popover from "@radix-ui/react-popover";
import * as Menu from "@radix-ui/react-dropdown-menu";
import { ViewSwitch } from "./ViewSwitch";
import { Icon } from "./Icon";
import { useApp, useT } from "./Strings";
import { setPref } from "@/lib/db/actions";
import type { Option } from "./Field";
import { LEVELS, type Level } from "@/lib/domain/tasks";

/**
 * The page toolbar (spec v15 page anatomy): one line, once per page, directly above the content and outside the boxes.
 * Lists render theirs through ListBox `toolbar`; pages without a list (heat map, map, cycle stages) use this with only the view switch.
 */
export function PageToolbar({ children }: { children: React.ReactNode }) {
  return <div className="flex h-12 items-center justify-end gap-3" data-page-toolbar>{children}</div>;
}

/**
 * The page's one view switch, kept in the link (?<param>=) and, with `prefKey`, per person (AC26, AC30).
 * Changing it changes only that part of the address (AC41); the rest of the page stays.
 */
export function PageViewSwitch({ options, value, param = "view", prefKey, fallback, drop = [] }: { options: Option[]; value: string; param?: string; prefKey?: string; fallback?: string; /** Old address parts the switch replaces, e.g. ?tab=outline from before v15. */ drop?: string[] }) {
  const t = useT();
  const { slug } = useApp();
  const router = useRouter();
  const path = usePathname();
  const sp = useSearchParams();
  const [, start] = useTransition();
  // The last view asked for: clicking it again does nothing, but a quick second click during a pending move still counts.
  const asked = useRef(value);
  useEffect(() => { asked.current = value; }, [value]);
  const change = async (v: string) => {
    if (v === asked.current) return;
    asked.current = v;
    const u = new URLSearchParams(sp.toString());
    if (v === fallback) u.delete(param); else u.set(param, v);
    for (const k of drop) u.delete(k);
    // Saved before moving, so the next visit without ?view= opens it (AC26).
    if (prefKey) await setPref(slug, prefKey, v);
    start(() => router.push(`${path}${u.size ? `?${u}` : ""}`, { scroll: false }));
  };
  const current = options.find((o) => o.value === value)?.label ?? value;
  return (
    <>
      <span className="hidden lg:inline-flex" data-view-switch><ViewSwitch label={t("view.label")} options={options} value={value} onChange={change} /></span>
      {/* Below 1024 px the switch collapses to one menu (spec v15 page anatomy). */}
      <span className="lg:hidden" data-view-menu>
        <Menu.Root>
          <Menu.Trigger className="flex h-9 items-center gap-2 rounded-control border border-line-input bg-surface px-3 text-sm font-semibold text-fg hover:bg-soft">
            {t("view.menu", { view: current })}<Icon name="chevron-down" size={16} />
          </Menu.Trigger>
          <Menu.Portal>
            <Menu.Content align="end" sideOffset={6} className="z-50 min-w-48 rounded-control border border-line bg-surface p-1 shadow-pop">
              <Menu.RadioGroup value={value} onValueChange={change}>
                {options.map((o) => (
                  <Menu.RadioItem key={o.value} value={o.value} className="flex cursor-pointer items-center rounded-control px-3 py-2 text-sm text-fg outline-none data-[highlighted]:bg-soft data-[state=checked]:font-semibold">{o.label}</Menu.RadioItem>
                ))}
              </Menu.RadioGroup>
            </Menu.Content>
          </Menu.Portal>
        </Menu.Root>
      </span>
    </>
  );
}

/** Display: group by, sort and fields for the chosen view, in a popover after the view switch. */
export function DisplayMenu({ children }: { children: React.ReactNode }) {
  const t = useT();
  return (
    <Popover.Root>
      <Popover.Trigger className="flex h-9 items-center gap-2 rounded-control border border-line-input bg-surface px-3 text-sm font-semibold text-fg hover:bg-soft" data-display>
        <Icon name="display" size={16} />{t("display.label")}
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content sideOffset={6} align="end" aria-label={t("display.label")} className="z-50 flex w-(--size-popover) flex-col gap-4 rounded-control border border-line bg-surface p-4 text-sm text-fg-2 shadow-pop" data-display-menu>
          {children}
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}

/** One labelled block inside Display (Group by, Sort, Fields). */
export function DisplaySection({ label, children }: { label: string; children: React.ReactNode }) {
  return <div className="flex flex-col gap-2"><span className="text-xs font-bold uppercase tracking-caps text-fg-muted">{label}</span>{children}</div>;
}

/** The header's ⋯ menu for rare actions (Export …): links, so they work without script state. */
export function MoreMenu({ items }: { items: { label: string; href: string; download?: boolean }[] }) {
  const t = useT();
  return (
    <Menu.Root>
      <Menu.Trigger className="grid h-10 w-10 place-items-center rounded-control border border-line-input bg-surface text-fg hover:bg-soft" aria-label={t("common.more")} data-more-menu>
        <Icon name="more-horizontal" size={18} />
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Content align="end" sideOffset={6} className="z-50 min-w-48 rounded-control border border-line bg-surface p-1 shadow-pop">
          {items.map((i) => (
            <Menu.Item key={i.href} asChild>
              <a href={i.href} download={i.download || undefined} className="block rounded-control px-3 py-2 text-sm text-fg outline-none hover:bg-soft focus:bg-soft">{i.label}</a>
            </Menu.Item>
          ))}
        </Menu.Content>
      </Menu.Portal>
    </Menu.Root>
  );
}

let showSaves: Promise<unknown> = Promise.resolve();

/**
 * The Show switch (platform › Show switch, AC59): one dropdown "Show: …" with a checkbox per level. Levels next to each other nest as a tree;
 * lower levels alone list flat. Each person's choice is kept per page (pref `show:<page>`); Reset returns to the page default.
 * The list owns the chosen levels (`onChange`); the page loads every level, so a change needs no reload.
 */
export function ShowLevels({ page, levels, defaults, onChange, offers = LEVELS }: { page: string; levels: readonly Level[]; defaults: readonly Level[]; onChange: (next: Level[]) => void; offers?: readonly Level[] }) {
  const t = useT();
  const { slug } = useApp();
  // Saves go one after another, so the last choice (e.g. Reset) is the one kept.
  const save = (next: Level[]) => { onChange(next); showSaves = showSaves.then(() => setPref(slug, `show:${page}`, next)).catch(() => undefined); };
  const toggle = (l: Level) => { const next = offers.filter((x) => (x === l ? !levels.includes(x) : levels.includes(x))); if (next.length) save(next); };
  const name = (ls: readonly Level[]) => ls.map((l) => t(`show.level.${l}`)).join(" · ");
  const summary = levels.length === offers.length && offers.length === LEVELS.length ? t("show.all") : name(levels);
  return (
    <Popover.Root>
      <Popover.Trigger className="flex h-9 items-center gap-2 rounded-control border border-line-input bg-surface px-3 text-sm text-fg hover:bg-soft" data-show-levels>
        {t("show.label")}: <b className="font-semibold">{summary}</b><Icon name="chevron-down" size={16} />
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content sideOffset={6} align="start" aria-label={t("show.label")} className="z-50 flex w-(--size-popover) flex-col gap-3 rounded-control border border-line bg-surface p-4 text-sm text-fg-2 shadow-pop" data-show-menu>
          <span className="text-xs font-bold uppercase tracking-caps text-fg-muted">{t("show.label")}</span>
          {offers.map((l) => <label key={l} className="flex items-center gap-2 text-sm text-fg"><input type="checkbox" checked={levels.includes(l)} disabled={levels.length === 1 && levels.includes(l)} onChange={() => toggle(l)} className="h-4 w-4 accent-(--color-accent)" />{t(`show.level.${l}`)}</label>)}
          <span className="text-xs text-fg-muted">{t("show.note")}</span>
          <span className="flex items-center gap-2 border-t border-line-subtle pt-3 text-xs text-fg-muted">{t("show.default", { levels: name(defaults) })}
            <button type="button" className="ml-auto rounded-control px-2 font-semibold text-accent hover:bg-soft" onClick={() => save([...defaults])}>{t("show.reset")}</button></span>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
