/** Altely logo mark: a line peak (an A drawn as a summit) with a target dot. Colours come from tokens. */
export function LogoMark({ size = 24, onDark = false }: { size?: number; onDark?: boolean }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden focusable="false">
      <polyline points="7,41 24,8 41,41" fill="none" stroke={onDark ? "var(--on-accent)" : "var(--accent)"}
        strokeWidth={8} strokeLinejoin="round" strokeLinecap="round" />
      <circle cx={24} cy={31} r={5} fill={onDark ? "var(--on-accent-muted)" : "var(--accent-hover)"} />
    </svg>
  );
}
