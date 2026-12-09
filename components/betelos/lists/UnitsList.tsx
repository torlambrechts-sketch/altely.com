"use client";
import { useState } from "react";
import type { Column } from "../DataTable";
import { ListBox } from "../templates/ListBox";
import type { DrawerContent } from "../templates/DetailDrawer";
import { Button } from "../Button";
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

/** Units list on ListBox (tree indent unless searching). Rows open the unit in the drawer. */
export function UnitsList({ boxKey, title, units, parents, editable = false, action, types = UNIT_TYPES as unknown as UnitType[] }: {
  boxKey: string; title: string; units: UnitItem[]; parents: Record<string, string>; editable?: boolean; action?: React.ReactNode; types?: UnitType[];
}) {
  const t = useT();
  const { slug } = useApp();
  const { run } = useWrite();
  const [del, setDel] = useState<UnitItem | null>(null);

  const columns: Column<UnitItem>[] = [
    { key: "name", header: t("org.col.unit"), sort: (u) => u.name, cell: (u) => <span className="font-semibold">{u.name}</span> },
    { key: "type", header: t("org.col.type"), sort: (u) => u.type, cell: (u) => <span className="text-fg-2">{t(`unitType.${u.type}`)}{u.country ? ` · ${u.country}` : ""}</span> },
    { key: "parent", header: t("org.col.parent"), cell: (u) => <span className="text-fg-2">{u.parentId ? parents[u.parentId] : "—"}</span> },
    { key: "lead", header: t("org.col.lead"), sort: (u) => u.leadName ?? "", cell: (u) => u.leadName ? (
      <span className="flex items-center gap-2"><PersonAvatar initials={u.leadInitials ?? ""} color={u.leadColor} size={26} /><span className="flex flex-col leading-tight"><span>{u.leadName}</span><span className="text-xs text-fg-muted">{u.leadTitle}</span></span></span>
    ) : "—" },
    { key: "hc", header: t("org.col.headcount"), align: "right", sort: (u) => u.headcount, cell: (u) => u.headcount.toLocaleString("en") },
    { key: "mem", header: t("org.col.members"), align: "right", sort: (u) => u.memberCount, cell: (u) => u.memberCount },
  ];
  if (editable) columns.push({ key: "x", header: "", width: "48px", cell: (u) => u.parentId ? (
    <button aria-label={`${t("common.delete")} ${u.name}`} onClick={() => setDel(u)} className="grid h-8 w-8 place-items-center rounded-control text-fg-muted hover:bg-soft hover:text-danger"><Icon name="trash" size={16} /></button>
  ) : null });

  const lead = (u: UnitItem) => u.leadName ? <span className="flex items-center gap-2"><PersonAvatar initials={u.leadInitials ?? ""} color={u.leadColor} size={24} />{u.leadName}</span> : null;
  const detail = (u: UnitItem): DrawerContent => ({
    kicker: t(`unitType.${u.type}`),
    title: u.name,
    subtitle: u.parentId ? t("drawer.partOf", { name: parents[u.parentId] ?? "" }) : undefined,
    fields: [
      { label: t("org.col.type"), value: `${t(`unitType.${u.type}`)}${u.country ? ` · ${u.country}` : ""}` },
      { label: t("org.col.parent"), value: u.parentId ? parents[u.parentId] : null },
      { label: t("org.col.lead"), value: lead(u) },
      { label: t("org.col.headcount"), value: u.headcount.toLocaleString("en") },
      { label: t("org.col.members"), value: u.memberCount },
    ],
    actions: editable && u.parentId ? <Button variant="danger" onClick={() => setDel(u)}>{t("org.deleteUnit")}</Button> : undefined,
  });

  return (
    <ListBox boxKey={boxKey} title={title} sub={t("org.unitsSub", { n: units.length, h: units.reduce((s, u) => s + (u.depth === 0 ? u.headcount : 0), 0).toLocaleString("en") })}
      rows={units} columns={columns} rowKey={(u) => u.id} kind="unit" detail={detail} action={action} indent={(u) => u.depth}
      search={{ placeholder: t("org.searchUnits"), text: (u) => `${u.name} ${u.leadName ?? ""}` }}
      filters={[{ key: "type", label: t("org.filter.type"), options: types.map((x) => ({ value: x, label: t(`unitType.${x}`) })), test: (u, v) => u.type === v }]}>
      {del && (
        <ConfirmDelete open onOpenChange={(o) => !o && setDel(null)} title={t("org.deleteUnitTitle", { name: del.name })} body={t("org.deleteUnitBody", { name: del.name })}
          onConfirm={() => run(() => deleteUnit(slug, del.id))} />
      )}
    </ListBox>
  );
}
