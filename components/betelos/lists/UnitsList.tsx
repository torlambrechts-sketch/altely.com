"use client";
import { useMemo, useState } from "react";
import { ContentBox } from "../ContentBox";
import { FilterBar, type FilterValues } from "../FilterBar";
import { DataTable, type Column } from "../DataTable";
import { PersonAvatar } from "../PersonAvatar";
import { ConfirmDelete } from "../Modal";
import { Icon } from "../Icon";
import { useWrite } from "../useWrite";
import { useApp, useT } from "../Strings";
import { deleteUnit } from "@/lib/db/actions";
import type { UnitType } from "@/lib/domain/enums";
import { UNIT_TYPES } from "@/lib/domain/enums";

export type UnitItem = {
  id: string; name: string; type: UnitType; parentId: string | null; depth: number; country: string; headcount: number;
  leadName: string | null; leadInitials: string | null; leadColor: string | null; leadTitle: string | null; memberCount: number;
};

/** Units list (ContentBox + FilterBar + DataTable). Used on Home and in Settings › Organization. */
export function UnitsList({ boxKey, title, units, parents, editable = false, action, types = UNIT_TYPES as unknown as UnitType[] }: {
  boxKey: string; title: string; units: UnitItem[]; parents: Record<string, string>; editable?: boolean; action?: React.ReactNode; types?: UnitType[];
}) {
  const t = useT();
  const { slug } = useApp();
  const { run } = useWrite();
  const [q, setQ] = useState("");
  const [f, setF] = useState<FilterValues>({});
  const [del, setDel] = useState<UnitItem | null>(null);
  const rows = useMemo(() => units.filter((u) =>
    (!q || `${u.name} ${u.leadName ?? ""}`.toLowerCase().includes(q.toLowerCase())) && (!f.type || u.type === f.type)), [units, q, f]);
  const filtered = !!q || !!f.type;

  const columns: Column<UnitItem>[] = [
    { key: "name", header: t("org.col.unit"), sort: (u) => u.name, cell: (u) => <span className="font-semibold">{u.name}</span> },
    { key: "type", header: t("org.col.type"), sort: (u) => u.type, cell: (u) => <span className="text-t2">{t(`unitType.${u.type}`)}{u.country ? ` · ${u.country}` : ""}</span> },
    { key: "parent", header: t("org.col.parent"), cell: (u) => <span className="text-t2">{u.parentId ? parents[u.parentId] : "—"}</span> },
    { key: "lead", header: t("org.col.lead"), sort: (u) => u.leadName ?? "", cell: (u) => u.leadName ? (
      <span className="flex items-center gap-2"><PersonAvatar initials={u.leadInitials ?? ""} color={u.leadColor} size={26} /><span className="flex flex-col leading-tight"><span>{u.leadName}</span><span className="text-[12.5px] text-mut">{u.leadTitle}</span></span></span>
    ) : "—" },
    { key: "hc", header: t("org.col.headcount"), align: "right", sort: (u) => u.headcount, cell: (u) => u.headcount.toLocaleString("en") },
    { key: "mem", header: t("org.col.members"), align: "right", sort: (u) => u.memberCount, cell: (u) => u.memberCount },
  ];
  if (editable) columns.push({ key: "x", header: "", width: "48px", cell: (u) => u.parentId ? (
    <button aria-label={`${t("common.delete")} ${u.name}`} onClick={() => setDel(u)} className="grid h-8 w-8 place-items-center rounded-btn text-mut hover:bg-soft hover:text-[var(--st-off-dot)]"><Icon name="trash" size={16} /></button>
  ) : null });

  return (
    <ContentBox boxKey={boxKey} title={title} sub={t("org.unitsSub", { n: units.length, h: units.reduce((s, u) => s + (u.depth === 0 ? u.headcount : 0), 0).toLocaleString("en") })}
      bar={<FilterBar filterSetId={boxKey} placeholder={t("org.searchUnits")} q={q} onQ={setQ}
        filters={[{ key: "type", label: t("org.filter.type"), options: types.map((x) => ({ value: x, label: t(`unitType.${x}`) })) }]}
        values={f} onValues={setF} count={t("common.showing", { n: rows.length })} action={action} />}>
      <DataTable label={title} columns={columns} rows={rows} rowKey={(u) => u.id} indent={filtered ? undefined : (u) => u.depth} />
      {del && (
        <ConfirmDelete open onOpenChange={(o) => !o && setDel(null)} title={t("org.deleteUnitTitle", { name: del.name })} body={t("org.deleteUnitBody", { name: del.name })}
          onConfirm={() => run(() => deleteUnit(slug, del.id))} />
      )}
    </ContentBox>
  );
}
