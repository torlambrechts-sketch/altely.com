/** Navy overview tiles: big number + label (Strategy overview layout). */
export function StatTiles({ items }: { items: { label: string; value: React.ReactNode }[] }) {
  return (
    <div className="grid gap-0" style={{ gridTemplateColumns: `repeat(${items.length}, minmax(0,1fr))` }}>
      {items.map((x, i) => (
        <div key={i} className="border-white/25 px-5 first:pl-1 [&:not(:last-child)]:border-r">
          <div className="text-[28px] font-bold leading-tight text-white">{x.value}</div>
          <div className="text-[14px] text-on-navy-2">{x.label}</div>
        </div>
      ))}
    </div>
  );
}
