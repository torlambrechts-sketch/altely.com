"use client";
import { cn } from "./cn";

export type SectionTab = { value: string; label: string; badge?: string; alert?: boolean };

/** Tabs inside a box (Foundation sections). Disabled while editing. */
export function SectionTabs({ tabs, value, onChange, disabled = false, label }: { tabs: SectionTab[]; value: string; onChange: (v: string) => void; disabled?: boolean; label: string }) {
  return (
    <div role="tablist" aria-label={label} className="inline-flex flex-wrap gap-1 rounded-control bg-soft p-1">
      {tabs.map((t) => (
        <button key={t.value} role="tab" aria-selected={t.value === value} disabled={disabled && t.value !== value} onClick={() => onChange(t.value)}
          className={cn("h-8 rounded-control px-3 text-sm font-semibold text-fg-2 hover:text-accent disabled:opacity-40", t.value === value && "bg-accent text-on-accent hover:text-on-accent")}>
          {t.label}{t.badge && <span className={cn("ml-1", t.alert ? "font-semibold text-danger-fg" : "font-normal opacity-80", t.alert && t.value === value && "text-on-accent")}>· {t.badge}</span>}
        </button>
      ))}
    </div>
  );
}
