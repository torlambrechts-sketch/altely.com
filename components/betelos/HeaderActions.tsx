"use client";
import { createContext, useContext, useState } from "react";
import { createPortal } from "react-dom";

type Slot = { el: HTMLElement | null; set: (el: HTMLElement | null) => void };
const Ctx = createContext<Slot | null>(null);

/** Wraps a page (ListPage, OverviewPage) so a list deep in it can put its page action in the header (spec v16: actions sit in the page header). */
export function HeaderActionsProvider({ children }: { children: React.ReactNode }) {
  const [el, set] = useState<HTMLElement | null>(null);
  return <Ctx.Provider value={{ el, set }}>{children}</Ctx.Provider>;
}

/** Where page actions from lower down land: the end of the header's actions. */
export function HeaderActionsSlot() {
  const s = useContext(Ctx);
  return <span ref={s?.set} className="flex items-center gap-3 empty:hidden" data-header-actions />;
}

/** A page action rendered by a list (e.g. Mark all read, New initiative), shown in the page header. Outside a page it stays in place. */
export function HeaderAction({ children }: { children: React.ReactNode }) {
  const s = useContext(Ctx);
  if (!s) return <>{children}</>;
  return s.el ? createPortal(children, s.el) : null;
}
