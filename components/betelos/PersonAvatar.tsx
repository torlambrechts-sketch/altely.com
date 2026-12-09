import { cn } from "./cn";

/** Initials on the person's colour (stored per person). */
export function PersonAvatar({ initials, color, size = 28, className }: { initials: string; color: string | null; size?: number; className?: string }) {
  return (
    <span
      className={cn("inline-grid shrink-0 place-items-center rounded-full font-bold text-on-accent", className)}
      style={{ width: size, height: size, background: color || "var(--fg-muted)", fontSize: Math.round(size * 0.38) }}
      aria-hidden
    >
      {initials}
    </span>
  );
}
