"use client";
import { useEffect, useRef, useState } from "react";
import { Icon } from "../Icon";
import { EmptyState } from "../EmptyState";
import { SectionTabs } from "../SectionTabs";
import { useT } from "../Strings";
import { lastOpen } from "../drawer/useItem";
import { PresenceBar } from "../Presence";
import { useToast } from "../Toast";

export type DrawerField = { label: string; value: React.ReactNode };
export type DrawerTab = { id: string; label: string; fields?: DrawerField[]; content?: React.ReactNode };
export type DrawerContent = {
  kicker?: string;
  title: string;
  subtitle?: string;
  /** Shown left of the title (an avatar or a tag). */
  media?: React.ReactNode;
  fields?: DrawerField[];
  tabs?: DrawerTab[];
  content?: React.ReactNode;
  /** Buttons in the footer. */
  actions?: React.ReactNode;
  /** Step to the previous / next item of the list without closing. */
  nav?: { prev?: () => void; next?: () => void };
  /** Presence target ("objective:<id>", "kr:<id>"): shows who else has it open (AC19). */
  presence?: string;
};

/**
 * The item detail panel: slides in from the right over the page, the list stays usable (not modal, not a sidebar).
 * Closes with the X, Escape, or a click outside it. Loading and empty states are built in.
 */
export function DetailDrawer({ open, onClose, loading = false, item }: { open: boolean; onClose: () => void; loading?: boolean; item: DrawerContent | null }) {
  const t = useT();
  const ref = useRef<HTMLElement>(null);
  const [tab, setTab] = useState<string | null>(null);
  const tabs = item?.tabs ?? [];
  const cur = tabs.find((x) => x.id === tab) ?? tabs[0];

  const toast = useToast();
  useEffect(() => { setTab(null); }, [item?.title]);
  useEffect(() => {
    if (!open) return;
    ref.current?.focus();
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    const click = (e: MouseEvent) => {
      const el = e.target as HTMLElement;
      // A click that just opened (another) item, or one inside a dialog or menu, must not close the drawer.
      if (performance.now() - lastOpen.at < 300 || ref.current?.contains(el) || el.closest("[role=dialog],[role=menu],[data-item],[data-toasts]")) return;
      onClose();
    };
    document.addEventListener("keydown", key);
    document.addEventListener("mousedown", click);
    return () => { document.removeEventListener("keydown", key); document.removeEventListener("mousedown", click); };
  }, [open, onClose]);

  if (!open) return null;
  return (
    <aside ref={ref} tabIndex={-1} aria-label={item?.title ?? t("common.loading")} data-drawer
      className="fixed inset-y-0 right-0 z-40 flex w-(--size-drawer) animate-drawer-in flex-col border-l border-line bg-surface shadow-pop outline-none">
      <header className="flex items-start gap-3 border-b border-line px-6 py-5">
        {item?.media}
        <div className="min-w-0 flex-1">
          {item?.kicker && <div className="kicker">{item.kicker}</div>}
          <h2 className="m-0 truncate text-lg font-bold text-fg">{loading ? t("common.loading") : (item?.title ?? "")}</h2>
          {item?.subtitle && <p className="m-0 text-sm text-fg-muted">{item.subtitle}</p>}
          {item?.presence && !loading && <PresenceBar key={item.presence} target={item.presence} />}
        </div>
        {item?.nav && <>
          <button type="button" onClick={item.nav.prev} disabled={!item.nav.prev} aria-label={t("drawer.prev")} className="grid h-9 w-9 shrink-0 place-items-center rounded-control text-fg-muted hover:bg-soft hover:text-accent disabled:opacity-40"><Icon name="chevron-up" size={18} /></button>
          <button type="button" onClick={item.nav.next} disabled={!item.nav.next} aria-label={t("drawer.next")} className="grid h-9 w-9 shrink-0 place-items-center rounded-control text-fg-muted hover:bg-soft hover:text-accent disabled:opacity-40"><Icon name="chevron-down" size={18} /></button>
        </>}
        {/* F13: share the item: copies its link (?open=), which opens this side window for anyone allowed to see it. */}
        {item && !loading && <button type="button" data-drawer-share onClick={async () => { await navigator.clipboard?.writeText(window.location.href).catch(() => {}); toast({ text: t("share.itemCopied") }); }} aria-label={t("share.item")} className="grid h-9 w-9 shrink-0 place-items-center rounded-control text-fg-muted hover:bg-soft hover:text-accent"><Icon name="link" size={18} /></button>}
        <button type="button" onClick={onClose} aria-label={t("common.close")} className="grid h-9 w-9 shrink-0 place-items-center rounded-control text-fg-muted hover:bg-soft hover:text-accent">
          <Icon name="x" size={18} />
        </button>
      </header>
      {/* Focusable so keyboard users can scroll long content (axe: scrollable-region-focusable). */}
      <div tabIndex={0} className="flex-1 overflow-y-auto px-6 py-5 outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-accent">
        {loading ? <Skeleton /> : !item ? <EmptyState title={t("drawer.empty")} /> : (
          <div className="flex flex-col gap-6">
            {tabs.length > 0 && <SectionTabs label={item.title} tabs={tabs.map((x) => ({ value: x.id, label: x.label }))} value={cur?.id ?? ""} onChange={setTab} />}
            {item.fields && !tabs.length && <Fields fields={item.fields} />}
            {cur?.fields && <Fields fields={cur.fields} />}
            {cur?.content}
            {item.content}
          </div>
        )}
      </div>
      {item?.actions && !loading && <footer className="flex justify-end gap-2 border-t border-line px-6 py-4">{item.actions}</footer>}
    </aside>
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
