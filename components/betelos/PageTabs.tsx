"use client";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { cn } from "./cn";
import { href } from "./nav";
import { useApp } from "./Strings";

export type TabItem = { id: string; label: string; route: string | null; count?: number };

/** Tabs inside a page (from nav_items of kind "tab"). */
export function PageTabs({ items, activeId }: { items: TabItem[]; activeId: string | null }) {
  const { slug } = useApp();
  const sp = useSearchParams();
  const unit = sp.get("unit");
  // A view's scope (e.g. Execution's ?scope=) stays when switching tabs.
  const link = (route: string | null) => { const h = href(slug, route, unit); const scope = sp.get("scope"); return scope ? `${h}${h.includes("?") ? "&" : "?"}scope=${encodeURIComponent(scope)}` : h; };
  return (
    <div role="tablist" className="mb-6 flex gap-2 border-b border-line">
      {items.map((x) => (
        <Link prefetch={false} key={x.id} role="tab" aria-selected={x.id === activeId} href={link(x.route)}
          className={cn("-mb-px flex items-baseline gap-2 border-b-3 border-transparent px-4 pb-3 text-base font-semibold text-fg-2 hover:text-accent", x.id === activeId && "border-accent text-accent")}>
          {x.label}{x.count !== undefined && <span className="text-xs font-normal text-fg-muted">{x.count}</span>}
        </Link>
      ))}
    </div>
  );
}
