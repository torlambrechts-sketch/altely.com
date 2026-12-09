"use client";
import { usePathname, useRouter, useSearchParams } from "next/navigation";

/** When an item was last opened: a click that opens another item must not also close the drawer. */
export const lastOpen = { at: 0 };

/** The open item lives in the URL (`?open=type:id`), so reload and links keep it. Selection = the open item. */
export function useItem() {
  const params = useSearchParams();
  const router = useRouter();
  const path = usePathname();
  const selected = params.get("open");
  const go = (key: string | null) => {
    const q = new URLSearchParams(params);
    if (key) { q.set("open", key); lastOpen.at = performance.now(); } else q.delete("open");
    const s = q.toString();
    router.replace(`${path}${s ? `?${s}` : ""}`, { scroll: false });
  };
  return { selected, open: (key: string) => go(key), close: () => go(null), isSelected: (key: string | null | undefined) => !!key && key === selected };
}

/** Row/card highlight for the selected item (prototype: light blue with a navy left edge). */
export const selectedStyle = { background: "var(--selected)", boxShadow: "inset 3px 0 0 var(--accent)" } as const;

/** Clicks on controls inside a row (buttons, links, inputs) do not open the row's item. */
export const fromControl = (e: React.MouseEvent) => !!(e.target as HTMLElement).closest("button,a,input,select,textarea,label");

/** Props that make a row or card open its item: click (not on its own controls), Enter, and the selected highlight. */
export function useItemProps() {
  const { open, isSelected } = useItem();
  return (key: string | null | undefined, extraStyle?: React.CSSProperties) => key ? {
    "data-item": key,
    "data-selected": isSelected(key) || undefined,
    tabIndex: 0,
    onClick: (e: React.MouseEvent) => { if (!fromControl(e)) open(key); },
    onKeyDown: (e: React.KeyboardEvent) => { if (e.key === "Enter" && e.target === e.currentTarget) open(key); },
    style: { cursor: "pointer", ...extraStyle, ...(isSelected(key) ? selectedStyle : {}) },
  } : {};
}
