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
  const unit = useSearchParams().get("unit");
  return (
    <div role="tablist" className="mb-6 flex gap-2 border-b border-bd">
      {items.map((x) => (
        <Link prefetch={false} key={x.id} role="tab" aria-selected={x.id === activeId} href={href(slug, x.route, unit)}
          className={cn("-mb-px flex items-baseline gap-1.5 border-b-[3px] border-transparent px-3.5 pb-3 text-[16px] font-semibold text-t2 hover:text-navy", x.id === activeId && "border-navy text-navy")}>
          {x.label}{x.count !== undefined && <span className="text-[12.5px] font-normal text-mut">{x.count}</span>}
        </Link>
      ))}
    </div>
  );
}
