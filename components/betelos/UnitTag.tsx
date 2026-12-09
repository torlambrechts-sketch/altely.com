import type { UnitType } from "@/lib/domain/enums";

/** Unit type + name tag. */
export function UnitTag({ type, typeLabel, name }: { type: UnitType; typeLabel: string; name?: string }) {
  return (
    <span className="inline-flex items-center gap-2">
      <span className="rounded-control px-2 py-0.5 text-xs font-extrabold uppercase tracking-caps" style={{ background: `var(--unit-${type}-bg)`, color: `var(--unit-${type}-tx)` }}>{typeLabel}</span>
      {name && <b className="font-semibold text-fg">{name}</b>}
    </span>
  );
}
