"use client";
import { cn } from "./cn";
import { Icon } from "./Icon";

export type BrowserItem = { key: string; label: string; sub?: string; count?: number };
export type BrowserColumn = { title: string; items: BrowserItem[]; selected: string | null; onSelect: (key: string) => void; empty: string;
  /** The "+" row at the bottom: adds an item under the item selected to the left (N in the column does the same). */ add?: { label: string; onAdd: () => void };
  /** ⌥ L on an item: link it (e.g. an objective to another team's key result). */ onLink?: (key: string) => void;
  /** A plain action row at the bottom (no "+"), e.g. open the item selected to the left. */ action?: { label: string; onClick: () => void };
  /** Replaces the title in the column header (e.g. the "Start the view with" menu in the first column). */ header?: React.ReactNode;
  /** An inline card at the end of the list (add in place). */ inline?: React.ReactNode };

const typing = (el: EventTarget | null) => !!(el as HTMLElement | null)?.closest("input,textarea,select,[contenteditable]");

/**
 * The one column browser (like Finder columns): pick in one column, the next column lists what is under it.
 * Keyboard: ↑ ↓ move within a column, → opens the item and moves to the next column, ← goes back, Enter opens, N adds in the column.
 */
export function ColumnBrowser({ label, columns }: { label: string; columns: BrowserColumn[] }) {
  const focusIn = (root: Element | null, col: number, which: "selected" | "first") => {
    const sec = root?.querySelectorAll<HTMLElement>("[data-column]")[col];
    const el = (which === "selected" && sec?.querySelector<HTMLElement>("[role=option][aria-selected=true]")) || sec?.querySelector<HTMLElement>("[role=option]");
    el?.focus();
  };
  const onKey = (e: React.KeyboardEvent<HTMLLIElement>, c: BrowserColumn, ci: number, key: string) => {
    const li = e.currentTarget; const root = li.closest("[data-columns]");
    if (e.key === "Enter" || e.key === " ") { e.preventDefault(); c.onSelect(key); }
    else if (c.onLink && e.altKey && e.code === "KeyL") { e.preventDefault(); c.onLink(key); }
    else if (e.key === "ArrowDown") { e.preventDefault(); (li.nextElementSibling as HTMLElement | null)?.focus(); }
    else if (e.key === "ArrowUp") { e.preventDefault(); (li.previousElementSibling as HTMLElement | null)?.focus(); }
    else if (e.key === "ArrowRight" && ci < columns.length - 1) { e.preventDefault(); c.onSelect(key); requestAnimationFrame(() => focusIn(root, ci + 1, "first")); }
    else if (e.key === "ArrowLeft" && ci > 0) { e.preventDefault(); focusIn(root, ci - 1, "selected"); }
  };
  return (
    <div aria-label={label} className={cn("grid divide-x", columns.length > 4 ? "grid-cols-5" : columns.length > 3 ? "grid-cols-4" : "grid-cols-3", " divide-line border-t border-line")} data-columns>
      {columns.map((c, ci) => (
        <section key={`${ci}:${c.title}`} aria-label={c.title} className="flex min-w-0 flex-col" data-column={c.title}
          onKeyDown={(e) => { if (c.add && (e.key === "n" || e.key === "N") && !e.altKey && !e.metaKey && !e.ctrlKey && !typing(e.target)) { e.preventDefault(); c.add.onAdd(); } }}>
          <div className="flex min-h-10 items-center gap-2 border-b border-line-subtle px-4 py-2 text-xs font-semibold text-fg-muted">{c.header ?? <h3 className="m-0 text-xs font-semibold">{c.title}</h3>}</div>
          {c.items.length ? <ul role="listbox" aria-label={c.title} className="m-0 flex list-none flex-col gap-1 p-2">
            {c.items.map((i) => {
              const on = i.key === c.selected;
              return (
                <li key={i.key} role="option" aria-selected={on} tabIndex={0} data-column-item={i.label}
                  onClick={() => c.onSelect(i.key)} aria-keyshortcuts={c.onLink ? "Alt+L" : undefined} onKeyDown={(e) => onKey(e, c, ci, i.key)}
                  className={cn("flex cursor-pointer items-center gap-2 rounded-control px-3 py-2 text-sm", on ? "bg-accent text-on-accent" : "text-fg-2 hover:bg-page")}>
                  <span className="flex min-w-0 flex-1 flex-col"><span className="truncate">{i.label}</span>{i.sub && <span className={cn("truncate text-xs", on ? "text-on-accent" : "text-fg-muted")}>{i.sub}</span>}</span>
                  {i.count !== undefined && <span className={cn("text-xs", on ? "text-on-accent" : "text-fg-muted")}>{i.count}</span>}
                  {on && <Icon name="chevron-right" size={16} />}
                </li>
              );
            })}
          </ul> : !c.inline && <p className="m-0 px-4 py-3 text-sm text-fg-muted">{c.empty}</p>}
          {c.inline && <div className="px-2 pb-2">{c.inline}</div>}
          {c.add && !c.inline && <div className="px-2 pb-2"><button type="button" onClick={c.add.onAdd} data-column-add aria-keyshortcuts="N"
            className="flex w-full items-center gap-2 rounded-control px-3 py-2 text-left text-sm font-semibold text-accent hover:bg-page">+ {c.add.label}</button></div>}
          {c.action && <div className="px-2 pb-2"><button type="button" onClick={c.action.onClick} data-column-action
            className="flex w-full items-center gap-2 rounded-control px-3 py-2 text-left text-sm font-semibold text-accent hover:bg-page">{c.action.label}</button></div>}
        </section>
      ))}
    </div>
  );
}
