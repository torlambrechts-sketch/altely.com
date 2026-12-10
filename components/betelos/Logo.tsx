/** The Altely peak mark: an A drawn as a summit with a dot for the target. `light` for white tiles and light backgrounds, `navy` for the navy rail or accent tile. */
export function Logo({ tone = "light", size = 20 }: { tone?: "light" | "navy"; size?: number }) {
  const line = tone === "light" ? "var(--accent)" : "var(--on-accent)";
  const dot = tone === "light" ? "var(--accent-hover)" : "var(--on-accent-muted)";
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true" focusable="false">
      <polyline points="7,41 24,8 41,41" fill="none" stroke={line} strokeWidth="8" strokeLinejoin="round" strokeLinecap="round" />
      <circle cx="24" cy="31" r="5" fill={dot} />
    </svg>
  );
}
