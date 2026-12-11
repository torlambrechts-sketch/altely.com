"use client";
import { cn } from "./cn";

export type BrowserItem = { key: string; label: string; sub?: string; count?: number };
export type BrowserColumn = { title: string; items: BrowserItem[]; selected: string | null; onSelect: (key: string) => void; empty: string;
  /** The "+" row at the bottom: adds an item under the item selected to the left. */ add?: { label: string; onAdd: () => void };
  /** ⌥ L on an item: link it (e.g. an objective to another team's key result). */ onLink?: (key: string) => void;
  /** A plain action row at the bottom (no "+"), e.g. open the item selected to the left. */ action?: { label: string; onClick: () => void } };

/** The one column browser (like Finder columns): pick in one column, the next column lists what is under it. */
export function ColumnBrowser({ label, columns }: { label: string; columns: BrowserColumn[] }) {
  return (
    <div aria-label={label} className={cn("grid divide-x", columns.length > 3 ? "grid-cols-4" : "grid-cols-3", " divide-line border-t border-line")} data-columns>
      {columns.map((c) => (
        <section key={c.title} aria-label={c.title} className="flex min-w-0 flex-col" data-column={c.title}>
          <h3 className="m-0 border-b border-line-subtle px-4 py-2 text-xs font-semibold text-fg-muted">{c.title}</h3>
          {c.items.length ? <ul role="listbox" aria-label={c.title} className="m-0 flex list-none flex-col p-2">
            {c.items.map((i) => (
              <li key={i.key} role="option" aria-selected={i.key === c.selected} tabIndex={0}
                onClick={() => c.onSelect(i.key)} aria-keyshortcuts={c.onLink ? "Alt+L" : undefined}
                onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); c.onSelect(i.key); } else if (c.onLink && e.altKey && e.code === "KeyL") { e.preventDefault(); c.onLink(i.key); } }}
                className={cn("flex cursor-pointer items-center gap-2 rounded-control px-3 py-2 text-sm focus-visible:outline-2 focus-visible:outline-accent", i.key === c.selected ? "bg-selected text-fg" : "text-fg-2 hover:bg-page")}>
                <span className="flex min-w-0 flex-1 flex-col"><span className="truncate">{i.label}</span>{i.sub && <span className="truncate text-xs text-fg-muted">{i.sub}</span>}</span>
                {i.count !== undefined && <span className="text-xs text-fg-muted">{i.count}</span>}
              </li>
            ))}
          </ul> : <p className="m-0 px-4 py-3 text-sm text-fg-muted">{c.empty}</p>}
          {c.add && <div className="px-2 pb-2"><button type="button" onClick={c.add.onAdd} data-column-add
            className="flex w-full items-center gap-2 rounded-control px-3 py-2 text-left text-sm font-semibold text-accent hover:bg-page focus-visible:outline-2 focus-visible:outline-accent">+ {c.add.label}</button></div>}
          {c.action && <div className="px-2 pb-2"><button type="button" onClick={c.action.onClick} data-column-action
            className="flex w-full items-center gap-2 rounded-control px-3 py-2 text-left text-sm font-semibold text-accent hover:bg-page focus-visible:outline-2 focus-visible:outline-accent">{c.action.label}</button></div>}
        </section>
      ))}
    </div>
  );
}
