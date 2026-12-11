"use client";
import { createContext, useContext } from "react";
import Link from "next/link";
import { cn } from "./cn";

export type SectionItem = { id: string; label: string; href: string; count?: number };
export type Sections = { label: string; items: SectionItem[]; activeId: string | null } | null;

const SectionsContext = createContext<Sections>(null);
/** Set by AppShell: the sections of the current tab (Cycle, Organization, OKRs), for the section switch. */
export const SectionsProvider = SectionsContext.Provider;
export const useSections = () => useContext(SectionsContext);

/**
 * The section switch (spec v16 page anatomy): on a tab with sections, a segmented switch at the left of the page toolbar.
 * Put it anywhere in a toolbar row; it orders itself first. Renders nothing on tabs without sections.
 */
export function SectionSwitch() {
  const s = useSections();
  if (!s || s.items.length < 2) return null;
  return (
    <nav aria-label={s.label} className="order-first mr-auto inline-flex shrink-0 gap-1 rounded-control bg-soft p-1" data-section-switch>
      {s.items.map((x) => (
        <Link prefetch={false} key={x.id} href={x.href} aria-current={x.id === s.activeId ? "page" : undefined}
          className={cn("flex h-8 items-center gap-1 rounded-control px-3 text-sm font-semibold text-fg-2 hover:text-accent", x.id === s.activeId && "bg-accent text-on-accent hover:text-on-accent")}>
          {x.label}{x.count !== undefined && <span className="font-normal opacity-80">· {x.count}</span>}
        </Link>
      ))}
    </nav>
  );
}
