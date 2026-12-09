"use client";
import * as Popover from "@radix-ui/react-popover";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { Icon } from "./Icon";
import { useT } from "./Strings";
import { cn } from "./cn";
import { treeOrder, homeViewForUnit } from "@/lib/domain/units";
import type { UnitType } from "@/lib/domain/enums";

export type SwitchUnit = { id: string; name: string; type: UnitType; parentId: string | null; sort: number; memberCount: number };

/** "Switch to": switches the whole app to a unit (not a filter). The unit lives in the URL (?unit=). */
export function UnitSwitch({ units, selectedId }: { units: SwitchUnit[]; selectedId: string }) {
  const t = useT();
  const router = useRouter();
  const path = usePathname();
  const params = useSearchParams();
  const [open, setOpen] = useState(false);
  const selected = units.find((u) => u.id === selectedId);
  const go = (u: SwitchUnit) => {
    const q = new URLSearchParams(params);
    q.set("unit", u.id);
    if (path.endsWith("/home")) { q.delete("dtab"); q.set("tab", homeViewForUnit(u.type)); }
    setOpen(false);
    router.push(`${path}?${q.toString()}`);
  };
  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <Popover.Trigger className="flex h-10 items-center gap-2 rounded-control border border-accent bg-surface px-4 text-base font-semibold text-accent hover:bg-selected" aria-label={`${selected?.name ?? ""} · ${t("app.switchTo")}`}>
        <Icon name="building" size={17} />
        <span data-testid="unit-switch-current">{selected?.name}</span>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content align="end" sideOffset={8} className="z-50 max-h-[70vh] w-85 overflow-y-auto rounded-box border border-line bg-surface p-2 shadow-pop">
          <div className="kicker px-3 pb-2 pt-1">{t("app.switchTo")}</div>
          <ul role="listbox" aria-label={t("app.switchTo")} className="m-0 list-none p-0">
            {treeOrder(units).map((u) => (
              <li key={u.id} role="option" aria-selected={u.id === selectedId}>
                <button
                  onClick={() => go(u)}
                  className={cn("flex w-full flex-col rounded-control px-3 py-2 text-left hover:bg-soft", u.id === selectedId && "bg-selected")}
                  style={{ paddingLeft: 12 + u.depth * 16 }}
                >
                  <span className="text-base font-semibold text-fg">{u.name}</span>
                  <span className="text-xs text-fg-muted">{t(`unitType.${u.type}`)} · {u.memberCount} {t("common.people")}</span>
                </button>
              </li>
            ))}
          </ul>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
