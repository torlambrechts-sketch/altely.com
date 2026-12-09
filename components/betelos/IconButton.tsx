import Link from "next/link";
import { Icon } from "./Icon";

/** Small square icon action used in rows (edit, delete, add). */
export function IconButton({ icon, label, onClick, href, danger = false, disabled = false, boxed = false }: { icon: string; label: string; onClick?: () => void; href?: string; danger?: boolean; disabled?: boolean; boxed?: boolean }) {
  // With href it is a link (e.g. the edit pencil in a page heading); boxed adds the outline used in headings.
  if (href) return <Link href={href} aria-label={label} title={label} className={`grid h-9 w-9 place-items-center rounded-control text-accent hover:bg-soft ${boxed ? "border border-line-input bg-surface" : ""}`}><Icon name={icon} size={16} /></Link>;
  return (
    <button type="button" aria-label={label} title={label} onClick={onClick} disabled={disabled} className={`grid disabled:opacity-30 disabled:hover:bg-transparent h-8 w-8 place-items-center rounded-control text-fg-muted hover:bg-soft ${danger ? "hover:text-danger" : "hover:text-accent"}`}>
      <Icon name={icon} size={16} />
    </button>
  );
}
