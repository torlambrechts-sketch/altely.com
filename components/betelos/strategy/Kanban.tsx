"use client";
import { useMemo } from "react";
import { useT } from "../Strings";
import { ListBox, type ListFilter } from "../templates/ListBox";
import { ProgressBar } from "../ProgressBar";
import { Avatars } from "../home/Okr";
import { FollowUpCount } from "../home/FollowUps";
import { BOARD_COLUMNS, boardColumn } from "@/lib/domain/okr";
import type { KrRow } from "../home/types";

/** Execution › Kanban: the key results in scope by status. Cards open the key result drawer; search and team filter above. */
export function KrKanban({ krs: all, only }: { krs: KrRow[]; only: string[] }) {
  const t = useT();
  const krs = useMemo(() => all.filter((k) => only.includes(k.id)), [all, only]);
  const teams = useMemo(() => [...new Map(krs.map((k) => [k.unitId, k.unitName])).entries()].map(([value, label]) => ({ value, label })), [krs]);
  const filters: ListFilter<KrRow>[] = [{ key: "team", label: t("kanban.team"), options: teams, test: (k, v) => k.unitId === v }];
  return (
    <ListBox<KrRow> boxKey="execution.kanban" title={t("kanban.title")} sub={t(krs.length === 1 ? "home.tree.kr1" : "home.tree.krN", { n: krs.length })}
      rows={krs} rowKey={(k) => k.id} columns={[]} kind="kr" view="board" only
      search={{ placeholder: t("kanban.search"), text: (k) => `${k.title} ${k.objective} ${k.unitName}` }} filters={filters}
      board={{
        columns: BOARD_COLUMNS.map((c) => ({ value: c.value, tone: c.tone, label: t(`okr.status.${c.value}`) })),
        column: (k) => boardColumn(k.status),
        card: (k) => (
          <div className="flex flex-col gap-2" data-card={k.title}>
            <span className="text-xs text-fg-muted">{k.unitName}</span>
            <b className="text-sm font-semibold text-fg">{k.title}</b>
            <span className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold" style={{ color: `var(--st-${k.tone}-tx)` }}>{k.valueShort ?? k.valueText}</span>
              <span className="text-xs text-fg-muted">{k.lastCheckIn ?? "—"}</span>
            </span>
            <ProgressBar value={k.progress} status={k.status ?? "not_started"} width={200} label={t("okr.progressOf", { n: k.progress })} />
            <span className="flex items-center justify-between gap-2">
              <Avatars people={[...(k.owner ? [k.owner] : []), ...k.contributors]} size={24} />
              {k.follow && k.follow.asks + k.follow.actions > 0 && <FollowUpCount kr={k} />}
            </span>
          </div>
        ),
      }} />
  );
}
