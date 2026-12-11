"use client";
import { createContext, useContext, useState, useTransition } from "react";
import { createPortal } from "react-dom";
import { useApp, useT } from "./Strings";
import { setPref } from "@/lib/db/actions";
import { Icon } from "./Icon";
import { cn } from "./cn";

const Side = createContext(false);
/** Boxes inside are side panels: the only boxes with a collapse button (spec v16, AC45). Set by OverviewPage's side column. */
export const SideBoxes = ({ children }: { children: React.ReactNode }) => <Side.Provider value>{children}</Side.Provider>;

const ToolsSlot = createContext<HTMLElement | null>(null);
/** A view's own tools (map pointer, hand, zoom; Columns' "Start with"), moved into the header of the box the view sits in (AC44). Outside a box they stay in place. */
export function BoxTools({ children }: { children: React.ReactNode }) {
  const el = useContext(ToolsSlot);
  return el ? createPortal(children, el) : <div className="flex flex-wrap items-center gap-2">{children}</div>;
}

/**
 * The content box (spec v16): white, radius 12, a 56 px header with the title and a count, the view's own tools at its right (AC44).
 * Main boxes have no collapse button; side panels (inside SideBoxes) and `collapsible` boxes do, open by default and remembered per person (user_prefs `box:<key>`).
 */
export function ContentBox({ boxKey, title, sub, actions, tools, bar, collapsible = false, children }: { boxKey: string; title: string; sub?: string; actions?: React.ReactNode; /** The view's own tools (map tools, Columns' "Start with"), at the right of the header. */ tools?: React.ReactNode; bar?: React.ReactNode; collapsible?: boolean; children: React.ReactNode }) {
  const { prefs, slug } = useApp();
  const t = useT();
  const canMin = useContext(Side) || collapsible;
  const [minState, setMin] = useState(prefs[`box:${boxKey}`] === "min");
  const min = canMin && minState;
  const [slot, setSlot] = useState<HTMLElement | null>(null);
  const [, start] = useTransition();
  const toggle = () => {
    const next = !min;
    setMin(next);
    start(() => setPref(slug, `box:${boxKey}`, next ? "min" : "open"));
  };
  return (
    <section data-box={boxKey} className="rounded-box border border-line bg-surface shadow-box">
      <header className={cn("flex min-h-14 items-center gap-3 px-6 py-2", !min && "border-b border-line-subtle")}>
        <div className="flex min-w-0 flex-1 items-baseline gap-3">
          <h2 className="m-0 whitespace-nowrap text-lg font-bold text-fg">{title}</h2>
          {sub && <span className="min-w-0 truncate text-sm text-fg-muted" title={sub}>{sub}</span>}
        </div>
        {!min && actions && <div className="flex items-center gap-3">{actions}</div>}
        {!min && <div ref={setSlot} className="flex items-center gap-2 empty:hidden" data-box-tools>{tools}</div>}
        {canMin && (
          <button onClick={toggle} aria-expanded={!min} aria-label={min ? t("common.expand") : t("common.collapse")}
            className="grid h-9 w-9 place-items-center rounded-control border border-line-input bg-surface text-accent hover:bg-soft">
            <Icon name={min ? "chevron-down" : "chevron-up"} size={18} />
          </button>
        )}
      </header>
      {!min && bar && <div className="border-b border-line-subtle bg-page/40 px-6 py-1">{bar}</div>}
      {!min && <ToolsSlot.Provider value={slot}><div className="px-6 pb-6 pt-4">{children}</div></ToolsSlot.Provider>}
    </section>
  );
}
