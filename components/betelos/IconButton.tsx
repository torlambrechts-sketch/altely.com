import { Icon } from "./Icon";

/** Small square icon action used in rows (edit, delete, add). */
export function IconButton({ icon, label, onClick, danger = false }: { icon: string; label: string; onClick: () => void; danger?: boolean }) {
  return (
    <button aria-label={label} title={label} onClick={onClick} className={`grid h-8 w-8 place-items-center rounded-btn text-mut hover:bg-soft ${danger ? "hover:text-[var(--st-off-dot)]" : "hover:text-navy"}`}>
      <Icon name={icon} size={16} />
    </button>
  );
}
