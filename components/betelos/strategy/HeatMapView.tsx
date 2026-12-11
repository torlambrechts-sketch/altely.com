"use client";
import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useT } from "../Strings";
import { ContentBox } from "../ContentBox";
import { EmptyState } from "../EmptyState";
import { FilterBar } from "../FilterBar";
import { HeatMap } from "../overview/Charts";

/**
 * Execution › Heat map: units (rows) × strategic pillars (columns), each cell the share of that unit's key results on track.
 * With the page switch it gets the page toolbar, and its search (?q=) is the same as the other views', so switching keeps it (AC41).
 */
export function OkrHeatMap({ cols, rows: all, switcher }: { cols: string[]; rows: { id: string; label: string; cells: (number | null)[] }[]; switcher?: React.ReactNode }) {
  const t = useT();
  const sp = useSearchParams();
  const [q, setQ] = useState(sp.get("q") ?? "");
  // AC41: the Team filter (f.team) is the same as the other views'; its rows are teams. Status and Owner stay in the link.
  const [f, setF] = useState<Record<string, string>>(() => { const v = sp.get("f.team"); const r: Record<string, string> = {}; if (v) r.team = v; return r; });
  useEffect(() => {
    const u = new URL(window.location.href);
    if (q) u.searchParams.set("q", q); else u.searchParams.delete("q");
    if (f.team) u.searchParams.set("f.team", f.team); else u.searchParams.delete("f.team");
    if (u.href !== window.location.href) window.history.replaceState(window.history.state, "", u.href);
  }, [q, f]);
  const rows = useMemo(() => all.filter((r) => (!q || r.label.toLowerCase().includes(q.toLowerCase())) && (!f.team || r.id === f.team)), [all, q, f]);
  return (<>
    {switcher && <div data-page-toolbar><FilterBar filterSetId="execution.heatmap" placeholder={t("heat.search")} q={q} onQ={setQ} filters={[{ key: "team", label: t("kanban.team"), options: all.map((r) => ({ value: r.id, label: r.label.trim() })) }]} values={f} onValues={setF} count={t("common.showing", { n: rows.length })} action={switcher} /></div>}
    <ContentBox boxKey="execution.heatmap" title={t("heat.title")} sub={t("heat.sub")}>
      {rows.length ? <div className="flex flex-col gap-3" data-okr-heat>
        <HeatMap label={t("heat.title")} cols={cols} rows={rows} />
        <p className="m-0 text-xs text-fg-muted">{t("heat.legend")}</p>
      </div> : <EmptyState title={t("heat.empty")} />}
    </ContentBox>
  </>);
}
