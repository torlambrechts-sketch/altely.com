"use client";
import { useApp, useT } from "../Strings";
import { useWrite } from "../useWrite";
import { Button } from "../Button";
import { PersonAvatar } from "../PersonAvatar";
import { ContentBox } from "../ContentBox";
import { EmptyState } from "../EmptyState";
import { PageToolbar } from "../PageToolbar";
import { ListBox } from "../templates/ListBox";
import type { Column } from "../DataTable";
import { restoreObjective } from "@/lib/db/okrEditActions";
import type { TrashRow } from "../home/types";

/** Execution › Trash: deleted objectives with their key results, restorable for 30 days. */
export function TrashList({ rows, toolbar }: { rows: TrashRow[]; /** The page's view switch, for one toolbar row (AC39). */ toolbar?: React.ReactNode }) {
  const t = useT();
  const { slug } = useApp();
  const { run } = useWrite();
  const columns: Column<TrashRow>[] = [
    { key: "title", header: t("grade.col.objective"), sort: (r) => r.title, cell: (r) => <span className="flex flex-col py-1"><b className="text-sm text-fg">{r.title}</b><span className="text-xs text-fg-muted">{r.unitName} · {t(r.krs === 1 ? "retro.krs1" : "retro.krsN", { n: r.krs })}</span></span> },
    { key: "owner", header: t("okr.owner"), cell: (r) => (r.owner ? <span className="flex items-center gap-2 text-sm text-fg-2"><PersonAvatar initials={r.owner.initials} color={r.owner.color} size={24} />{r.owner.name}</span> : null) },
    { key: "deleted", header: t("trash.col.deleted"), cell: (r) => <span className="text-sm text-fg-2">{r.deletedLabel}</span> },
    { key: "left", header: t("trash.col.left"), align: "right", sort: (r) => r.daysLeft, cell: (r) => <span className="text-sm text-fg-2" data-days-left>{t("trash.days", { n: r.daysLeft })}</span> },
    { key: "act", header: "", align: "right", cell: (r) => <Button size="sm" variant="outline" aria-label={`${t("trash.restore")}: ${r.title}`} onClick={() => run(() => restoreObjective(slug, r.id))}>{t("trash.restore")}</Button> },
  ];
  if (!rows.length) return <>{toolbar && <PageToolbar>{toolbar}</PageToolbar>}<ContentBox boxKey="execution.trash" title={t("trash.box")} sub={t("trash.sub")}><EmptyState title={t("trash.empty")} /></ContentBox></>;
  return <ListBox<TrashRow> boxKey="execution.trash" title={t("trash.box")} sub={t("trash.sub")} rows={rows} rowKey={(r) => r.id} columns={columns} opens={() => false} toolbar={toolbar}
    search={{ placeholder: t("grade.search"), text: (r) => `${r.title} ${r.unitName}` }} />;
}
