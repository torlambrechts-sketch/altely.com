/** Message for an empty box. */
export function EmptyState({ title, sub }: { title: string; sub?: string }) {
  return (
    <div className="flex flex-col items-center gap-1 py-14 text-center">
      <div className="text-[17px] font-semibold text-ink">{title}</div>
      {sub && <div className="text-[14.5px] text-mut">{sub}</div>}
    </div>
  );
}
