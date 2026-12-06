import type { UnitType } from "@/lib/domain/enums";

/** Unit type + name tag. */
export function UnitTag({ type, typeLabel, name }: { type: UnitType; typeLabel: string; name?: string }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span className="rounded px-1.5 py-0.5 text-[11px] font-extrabold uppercase tracking-[.08em]" style={{ background: type === "team" ? "var(--chip-initiative-bg)" : type === "company" ? "var(--chip-objective-bg)" : "var(--chip-pillar-bg)", color: type === "team" ? "var(--chip-initiative-tx)" : type === "company" ? "var(--chip-objective-tx)" : "var(--chip-pillar-tx)" }}>{typeLabel}</span>
      {name && <b className="font-semibold text-ink">{name}</b>}
    </span>
  );
}
