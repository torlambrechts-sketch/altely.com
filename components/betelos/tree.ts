// Tree rows for DataTable: depth from the parent chain, which rows have children, which are hidden under a collapsed row.
export type TreeInfo = { depth: number; hasChildren: boolean; hidden: boolean };

/** Rows come in tree order (each parent before its children). */
export function treeInfo<R>(rows: R[], key: (r: R) => string, parent: (r: R) => string | null, collapsed: Set<string>): Map<string, TreeInfo> {
  const byKey = new Map(rows.map((r) => [key(r), r]));
  const parents = new Set(rows.map(parent).filter((p): p is string => !!p));
  const out = new Map<string, TreeInfo>();
  for (const r of rows) {
    let depth = 0, hidden = false;
    for (let p = parent(r); p && byKey.has(p); p = parent(byKey.get(p)!)) { depth++; if (collapsed.has(p)) hidden = true; }
    out.set(key(r), { depth, hasChildren: parents.has(key(r)), hidden });
  }
  return out;
}
