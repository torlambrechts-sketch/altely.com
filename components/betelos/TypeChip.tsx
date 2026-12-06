/** Small-caps chip naming a plan item type (pillar, objective, key result, initiative, ambition). */
export function TypeChip({ type, label }: { type: "ambition" | "pillar" | "objective" | "key_result" | "initiative" | "kpi"; label: string }) {
  return (
    <span className="inline-flex shrink-0 rounded-md px-2 py-0.5 text-[11.5px] font-extrabold uppercase tracking-[.1em]" style={{ background: `var(--chip-${type}-bg)`, color: `var(--chip-${type}-tx)` }}>
      {label}
    </span>
  );
}
