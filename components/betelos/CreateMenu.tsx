"use client";
import * as Dropdown from "@radix-ui/react-dropdown-menu";
import { Icon } from "./Icon";
import { cn } from "./cn";

/** The one create button with a menu (prototype cmxBtn: "+ Goal ▾", "+ New objective ▾"). The main part runs the first item. */
export function CreateMenu({ label, items, menuLabel }: { label: string; menuLabel: string; items: { label: string; onSelect: () => void }[] }) {
  const base = "inline-flex h-9 items-center bg-navy px-3.5 text-[14.5px] font-semibold text-white hover:bg-navy-2 outline-none focus-visible:ring-2 focus-visible:ring-navy focus-visible:ring-offset-2";
  return (
    <span className="inline-flex">
      <button type="button" onClick={items[0]?.onSelect} className={cn(base, "rounded-l-btn")}>{label}</button>
      <Dropdown.Root>
        <Dropdown.Trigger aria-label={menuLabel} className={cn(base, "rounded-r-btn border-l border-white/30 px-2")}><Icon name="chevron-down" size={16} /></Dropdown.Trigger>
        <Dropdown.Portal>
          <Dropdown.Content align="end" sideOffset={6} className="z-[60] min-w-[200px] rounded-box border border-bd bg-white p-1.5 shadow-pop">
            {items.map((x) => <Dropdown.Item key={x.label} onSelect={x.onSelect} className="cursor-pointer rounded-btn px-3 py-2 text-[14.5px] text-ink outline-none data-[highlighted]:bg-soft">{x.label}</Dropdown.Item>)}
          </Dropdown.Content>
        </Dropdown.Portal>
      </Dropdown.Root>
    </span>
  );
}
