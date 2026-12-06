export type ChipKind = "draft" | "sent" | "approved" | "none" | "stricter" | "same" | "new" | "looser" | "not_linked" | "rtb" | "inherits";
const TONE: Record<ChipKind, string> = { draft: "draft", sent: "sent", approved: "approved", none: "none", stricter: "approved", same: "none", new: "sent", looser: "bad", not_linked: "bad", rtb: "none", inherits: "none" };

/** Strategy status and guardrail/link chips. Label comes from ui_strings. */
export function StrategyChip({ kind, label }: { kind: ChipKind; label: string }) {
  const k = TONE[kind];
  return <span data-chip={kind} className="inline-flex shrink-0 items-center rounded-md px-2 py-0.5 text-[13px] font-semibold whitespace-nowrap" style={{ background: `var(--sc-${k}-bg)`, color: `var(--sc-${k}-tx)` }}>{label}</span>;
}
