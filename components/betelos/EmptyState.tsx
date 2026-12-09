/** Message for an empty box. */
export function EmptyState({ title, sub }: { title: string; sub?: string }) {
  return (
    <div className="flex flex-col items-center gap-1 py-14 text-center">
      <div className="text-base font-semibold text-fg">{title}</div>
      {sub && <div className="text-sm text-fg-muted">{sub}</div>}
    </div>
  );
}
