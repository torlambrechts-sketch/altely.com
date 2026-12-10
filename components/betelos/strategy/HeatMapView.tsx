"use client";
import { useT } from "../Strings";
import { ContentBox } from "../ContentBox";
import { EmptyState } from "../EmptyState";
import { HeatMap } from "../overview/Charts";

/** Execution › Heat map: units (rows) × strategic pillars (columns), each cell the share of that unit's key results on track. */
export function OkrHeatMap({ cols, rows }: { cols: string[]; rows: { id: string; label: string; cells: (number | null)[] }[] }) {
  const t = useT();
  return (
    <ContentBox boxKey="execution.heatmap" title={t("heat.title")} sub={t("heat.sub")}>
      {rows.length ? <div className="flex flex-col gap-3" data-okr-heat>
        <HeatMap label={t("heat.title")} cols={cols} rows={rows} />
        <p className="m-0 text-xs text-fg-muted">{t("heat.legend")}</p>
      </div> : <EmptyState title={t("heat.empty")} />}
    </ContentBox>
  );
}
