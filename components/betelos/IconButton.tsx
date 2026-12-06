import { Icon } from "./Icon";

/** Small square icon action used in rows (edit, delete, add). */
export function IconButton({ icon, label, onClick, danger = false, disabled = false }: { icon: string; label: string; onClick: () => void; danger?: boolean; disabled?: boolean }) {
  return (
    <button type="button" aria-label={label} title={label} onClick={onClick} disabled={disabled} className={`grid disabled:opacity-30 disabled:hover:bg-transparent h-8 w-8 place-items-center rounded-btn text-mut hover:bg-soft ${danger ? "hover:text-[var(--st-off-dot)]" : "hover:text-navy"}`}>
      <Icon name={icon} size={16} />
    </button>
  );
}
