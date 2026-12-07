"use client";

/** The one grouped feed (Inbox, notes, activity): a header with a count per group, then its rows. Rows are rendered by the caller. */
export function FeedList<R>({ groups, rowKey, renderRow, label, empty }: {
  groups: { key: string; title: React.ReactNode; items: R[]; aside?: React.ReactNode }[]; rowKey: (r: R) => string; renderRow: (r: R) => React.ReactNode; label: string; empty: string;
}) {
  const shown = groups.filter((g) => g.items.length);
  if (!shown.length) return <p className="m-0 px-2 py-8 text-center text-mut">{empty}</p>;
  return (
    <div aria-label={label} className="flex flex-col gap-4 pt-2">
      {shown.map((g) => (
        <section key={g.key} data-group={g.key} aria-label={typeof g.title === "string" ? g.title : undefined}>
          <h3 className="m-0 flex items-center gap-2.5 px-3.5 pb-2 text-[15px] font-bold text-ink">{g.title}<span className="rounded-full bg-soft px-2 text-[12px] font-semibold text-t2">{g.items.length}</span><span className="flex-1" />{g.aside}</h3>
          <ul className="m-0 flex list-none flex-col p-0">{g.items.map((r) => <li key={rowKey(r)} className="border-t border-bd-2">{renderRow(r)}</li>)}</ul>
        </section>
      ))}
    </div>
  );
}
