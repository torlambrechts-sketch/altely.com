"use client";
import { DeclineButton } from "../home/FollowUps";
import { useMemo } from "react";
import { useApp, useT } from "../Strings";
import { useWrite } from "../useWrite";
import { ListBox, type ListFilter } from "../templates/ListBox";
import type { Column } from "../DataTable";
import { Button } from "../Button";
import { PersonAvatar } from "../PersonAvatar";
import { ContentBox } from "../ContentBox";
import { EmptyState } from "../EmptyState";
import { setFollowUpStatus } from "@/lib/db/okrActions";
import type { FollowUpRow } from "../home/types";

function Status({ f }: { f: FollowUpRow }) {
  const t = useT();
  const late = f.overdue && f.status !== "done";
  const tone = f.status === "done" ? "on" : f.status === "declined" || late ? "off" : f.status === "accepted" ? "done" : "ns";
  return <span className="whitespace-nowrap rounded-full px-2 text-xs font-bold" style={{ background: `var(--st-${tone}-bg)`, color: `var(--st-${tone}-tx)` }}>{late ? t("follow.status.overdue") : t(`follow.status.${f.kind === "ask" && f.status === "done" ? "delivered" : f.status}`)}</span>;
}

function Actions({ f }: { f: FollowUpRow }) {
  const t = useT();
  const { slug } = useApp();
  const { run } = useWrite();
  const set = (status: "accepted" | "done") => run(() => setFollowUpStatus(slug, f.id, status));
  return (
    <span className="flex justify-end gap-2">
      {f.canAccept && <Button size="sm" variant="outline" onClick={() => set("accepted")} aria-label={`${t("follow.accept")}: ${f.text}`}>{t("follow.accept")}</Button>}
      <DeclineButton f={f} />
      {f.canFinish && (f.kind === "action" || f.status === "accepted") && <Button size="sm" variant="outline" onClick={() => set("done")} aria-label={`${t(f.kind === "ask" ? "follow.deliver" : "follow.done")}: ${f.text}`}>{t(f.kind === "ask" ? "follow.deliver" : "follow.done")}</Button>}
    </span>
  );
}

/** Follow-up page: actions and asks in one table, overdue first. Rows open the key result; Accept / Done act in place (toast with Undo). */
export function FollowUpList({ rows, mine, teams }: { rows: FollowUpRow[]; mine: boolean; teams: string[] }) {
  const t = useT();
  const title = t(mine ? "follow.page.title.mine" : "follow.page.title.all");
  const columns: Column<FollowUpRow>[] = [
    { key: "item", header: t("follow.col.item"), cell: (f) => (
      <span className="flex flex-col gap-1 py-1">
        <span className="flex items-center gap-2">
          <span className="shrink-0 rounded-control bg-selected px-1 text-xs font-bold uppercase tracking-caps text-accent">{t(`follow.kind.${f.kind}`)}</span>
          <span className={f.status === "done" ? "text-fg-muted line-through" : "font-semibold text-fg"}>{f.text}</span>
        </span>
        <span className="text-xs text-fg-muted">{f.krTitle}</span>
      </span>
    ) },
    { key: "teams", header: t("follow.col.teams"), cell: (f) => <span className="text-sm text-fg-2">{f.kind === "ask" ? `${f.fromUnit} → ${f.toUnit ?? ""}` : f.fromUnit}</span> },
    { key: "owner", header: t("follow.col.owner"), cell: (f) => f.owner ? <span className="flex items-center gap-2 whitespace-nowrap text-sm text-fg-2"><PersonAvatar initials={f.owner.initials} color={f.owner.color} size={24} />{f.owner.name}</span> : null },
    { key: "due", header: t("follow.col.due"), cell: (f) => <span className="whitespace-nowrap text-sm" style={{ color: f.overdue && f.status !== "done" ? "var(--st-off-tx)" : "var(--fg-2)" }}>{f.dueLabel}</span>, sort: (f) => f.dueOn ?? "" },
    { key: "status", header: t("follow.col.status"), cell: (f) => <Status f={f} /> },
    { key: "actions", header: t("follow.col.actions"), cell: (f) => <Actions f={f} />, align: "right" },
  ];
  const filters = useMemo<ListFilter<FollowUpRow>[]>(() => [
    { key: "kind", label: t("follow.filter.kind"), options: [{ value: "action", label: t("follow.kind.action") }, { value: "ask", label: t("follow.kind.ask") }], test: (f, v) => f.kind === v },
    ...(mine ? [{ key: "why", label: t("follow.filter.why"), options: (["action", "toUs", "sent"] as const).map((w) => ({ value: w, label: t(`follow.why.${w}`) })), test: (f: FollowUpRow, v: string) => f.why === v }] : []),
    { key: "team", label: t("follow.filter.team"), options: teams.map((n) => ({ value: n, label: n })), test: (f, v) => f.fromUnit === v || f.toUnit === v },
    { key: "status", label: t("follow.filter.status"), options: ["overdue", "open", "accepted", "declined", "done"].map((s) => ({ value: s, label: t(`follow.status.${s}`) })),
      test: (f, v) => (v === "overdue" ? f.overdue && f.status !== "done" : f.status === v) },
  ], [t, mine, teams]);
  if (!rows.length) return <ContentBox boxKey={`follow.${mine ? "mine" : "all"}`} title={title}><EmptyState title={t("follow.page.empty")} sub={t(mine ? "follow.page.emptyMine" : "follow.page.emptyAll")} /></ContentBox>;
  return (
    <ListBox<FollowUpRow> boxKey={`follow.${mine ? "mine" : "all"}`} title={title} sub={String(rows.length)}
      rows={rows} rowKey={(f) => f.id} columns={columns}
      search={{ placeholder: t("follow.page.search"), text: (f) => `${f.text} ${f.krTitle} ${f.fromUnit ?? ""} ${f.toUnit ?? ""} ${f.owner?.name ?? ""}` }}
      pageBar filters={filters} openKey={(f) => `kr:${f.krId}`} />
  );
}
