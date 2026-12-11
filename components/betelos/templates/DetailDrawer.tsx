"use client";
import { useEffect, useRef, useState } from "react";
import { Icon } from "../Icon";
import { EmptyState } from "../EmptyState";
import { useT } from "../Strings";
import { cn } from "../cn";
import { lastOpen } from "../drawer/useItem";
import { useToast } from "../Toast";
import { PresenceBar } from "../Presence";

export type DrawerField = { label: string; value: React.ReactNode };
export type DrawerTab = { id: string; label: string; fields?: DrawerField[]; content?: React.ReactNode };
export type DrawerContent = {
  /** Context line above the title, e.g. "Key result · Grow in DACH". */
  kicker?: string;
  title: string;
  subtitle?: string;
  /** Shown left of the title (an avatar or a tag). */
  media?: React.ReactNode;
  /** The header's status line under the title (status, owner, confidence, who is viewing): stays on every tab. */
  meta?: React.ReactNode;
  fields?: DrawerField[];
  tabs?: DrawerTab[];
  content?: React.ReactNode;
  /** The footer's main buttons (right; the last one is the primary). */
  actions?: React.ReactNode;
  /** Rare actions, behind ⋯ in the footer (Copy link is always there). */
  more?: React.ReactNode;
  /** Step to the previous / next item of the list without closing. */
  nav?: { prev?: () => void; next?: () => void };
  /** Presence target ("objective:<id>", "kr:<id>"): shows who else has it open (AC19) at the end of the status line. */
  presence?: string;
  /** Switch to this tab (e.g. Check in opens the Check-ins tab); `n` changes to switch again. */
  tab?: { id: string; n: number };
};

/**
 * The side window (spec v17): a 600 px card floating 12 px from the window edges over a dimmed page.
 * Header: context line, title, status line; previous, next, expand and close. Tabs under the header; footer actions.
 * The page behind stays usable (rows open another item); Escape, × or a click outside closes it.
 */
export function DetailDrawer({ open, onClose, loading = false, item }: { open: boolean; onClose: () => void; loading?: boolean; item: DrawerContent | null }) {
  const t = useT();
  const toast = useToast();
  const ref = useRef<HTMLElement>(null);
  const [tab, setTab] = useState<string | null>(null);
  const [wide, setWide] = useState(false);
  const [more, setMore] = useState(false);
  const tabs = item?.tabs ?? [];
  const cur = tabs.find((x) => x.id === tab) ?? tabs[0];

  useEffect(() => { setTab(null); setMore(false); }, [item?.title]);
  const goTo = item?.tab;
  useEffect(() => { if (goTo) setTab(goTo.id); }, [goTo?.id, goTo?.n]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!open) return;
    ref.current?.focus();
    const key = (e: KeyboardEvent) => { if (e.key === "Escape" && !document.querySelector("[role=dialog][data-state=open]")) onClose(); };
    const click = (e: MouseEvent) => {
      const el = e.target as HTMLElement;
      // A click that just opened (another) item, or one inside a dialog or menu, must not close the side window.
      if (performance.now() - lastOpen.at < 300 || ref.current?.contains(el) || el.closest("[role=dialog],[role=menu],[data-item],[data-toasts]")) return;
      onClose();
    };
    document.addEventListener("keydown", key);
    document.addEventListener("mousedown", click);
    return () => { document.removeEventListener("keydown", key); document.removeEventListener("mousedown", click); };
  }, [open, onClose]);

  if (!open) return null;
  const copy = async () => { await navigator.clipboard?.writeText(window.location.href).catch(() => {}); toast({ text: t("share.itemCopied") }); };
  const btn = "grid h-9 w-9 shrink-0 place-items-center rounded-control border border-line-input bg-surface text-fg-2 outline-none hover:bg-soft hover:text-accent focus-visible:ring-2 focus-visible:ring-accent disabled:opacity-40 disabled:hover:bg-surface";
  return (
    <>
      {/* The dimmed page: rail, top bar and tabs stay visible; clicks still reach the rows behind. */}
      <div aria-hidden className="pointer-events-none fixed inset-0 z-30 bg-scrim" data-scrim />
      <aside ref={ref} tabIndex={-1} aria-label={item?.title ?? t("common.loading")} data-drawer data-wide={wide || undefined}
        className={cn("fixed inset-y-3 right-3 z-40 flex animate-drawer-in flex-col overflow-hidden rounded-panel bg-surface shadow-pop outline-none", wide ? "w-(--size-drawer-wide)" : "w-(--size-drawer)")}>
        <header className="flex flex-col gap-4 border-b border-line px-6 pt-6" data-drawer-header>
          <div className="flex items-start gap-3">
            {item?.media}
            <div className="flex min-w-0 flex-1 flex-col gap-2">
              {item?.kicker && <div className="truncate text-xs font-extrabold uppercase tracking-caps text-fg-muted" data-drawer-context>{item.kicker}</div>}
              <h2 className="m-0 text-xl font-bold leading-tight text-fg">{loading ? t("common.loading") : (item?.title ?? "")}</h2>
              {item?.subtitle && <p className="m-0 text-sm text-fg-muted">{item.subtitle}</p>}
            </div>
            <span className="flex shrink-0 gap-2">
              {item?.nav && <>
                <button type="button" onClick={item.nav.prev} disabled={!item.nav.prev} aria-label={t("drawer.prev")} title={t("drawer.prev")} className={btn}><Icon name="chevron-left" size={16} /></button>
                <button type="button" onClick={item.nav.next} disabled={!item.nav.next} aria-label={t("drawer.next")} title={t("drawer.next")} className={btn}><Icon name="chevron-right" size={16} /></button>
              </>}
              <button type="button" onClick={() => setWide(!wide)} aria-pressed={wide} aria-label={t(wide ? "drawer.collapse" : "drawer.expand")} title={t(wide ? "drawer.collapse" : "drawer.expand")} className={btn} data-drawer-expand><Icon name={wide ? "minimize" : "maximize"} size={16} /></button>
              <button type="button" onClick={onClose} aria-label={t("common.close")} title={t("common.close")} className={btn}><Icon name="x" size={16} /></button>
            </span>
          </div>
          {(item?.meta || item?.presence) && !loading && <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-fg-muted" data-drawer-meta>
            {item.meta}
            {item.presence && <PresenceBar key={item.presence} target={item.presence} />}
          </div>}
          {tabs.length > 0 && !loading && (
            <div role="tablist" aria-label={item?.title} className="-mb-px flex gap-4 overflow-x-auto" data-drawer-tabs>
              {tabs.map((x) => (
                <button key={x.id} type="button" role="tab" aria-selected={x.id === cur?.id} onClick={() => setTab(x.id)} data-tab={x.id}
                  className={cn("shrink-0 border-b-4 pb-3 text-xs font-extrabold uppercase tracking-caps outline-none focus-visible:ring-2 focus-visible:ring-accent", x.id === cur?.id ? "border-accent text-accent" : "border-transparent text-fg-2 hover:text-accent")}>
                  {x.label}
                </button>
              ))}
            </div>
          )}
          {!tabs.length && <span aria-hidden />}
        </header>
        {/* Focusable so keyboard users can scroll long content (axe: scrollable-region-focusable). */}
        <div tabIndex={0} role={tabs.length ? "tabpanel" : undefined} aria-label={cur?.label} className="flex-1 overflow-y-auto px-6 py-6 outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-accent">
          {loading ? <Skeleton /> : !item ? <EmptyState title={t("drawer.empty")} /> : (
            <div className="flex flex-col gap-6">
              {item.fields && !tabs.length && <Fields fields={item.fields} />}
              {cur?.fields && <Fields fields={cur.fields} />}
              {cur?.content}
              {item.content}
            </div>
          )}
        </div>
        {item && !loading && <>
          {more && <div className="flex flex-wrap justify-end gap-2 border-t border-line-subtle bg-page px-6 py-3" data-drawer-more>
            {item.more}
            <button type="button" onClick={copy} data-drawer-share className="h-9 rounded-control px-3 text-sm font-semibold text-accent hover:bg-soft">{t("share.copyLink")}</button>
          </div>}
          <footer className="flex items-center gap-2 border-t border-line px-6 py-4">
            <button type="button" onClick={() => setMore(!more)} aria-expanded={more} aria-label={t("drawer.more")} title={t("drawer.more")} className={btn} data-drawer-more-toggle><Icon name="more-horizontal" size={16} /></button>
            <span className="flex flex-1 flex-wrap justify-end gap-2">{item.actions}</span>
          </footer>
        </>}
      </aside>
    </>
  );
}

function Fields({ fields }: { fields: DrawerField[] }) {
  return (
    <dl className="m-0 grid grid-cols-3 gap-x-4 gap-y-3 text-sm">
      {fields.map((f) => (
        <div key={f.label} className="contents">
          <dt className="text-fg-muted">{f.label}</dt>
          <dd className="col-span-2 m-0 text-fg">{f.value ?? "—"}</dd>
        </div>
      ))}
    </dl>
  );
}

function Skeleton() {
  return (
    <div className="flex flex-col gap-3" aria-hidden>
      {[0, 1, 2, 3].map((i) => <div key={i} className="h-4 animate-pulse rounded-control bg-soft" />)}
    </div>
  );
}
