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
import { useItemProps } from "../drawer/useItem";
import { Avatars } from "../home/Okr";
import { EmptyState } from "../EmptyState";
import type { TeamInfo, RosterRow } from "../home/types";

/** A company key result a team supports; opens its drawer. */
function KrLink({ id, title }: { id: string; title: string }) {
  const props = useItemProps()(`kr:${id}`);
  return <span {...props} role="button" className="rounded-full bg-selected px-3 text-xs font-bold text-accent outline-none hover:underline focus-visible:ring-2 focus-visible:ring-accent">{title}</span>;
}

/** One person on a team: who, their role here, what they own / help with, and their other units. */
function RosterLine({ r }: { r: RosterRow }) {
  const t = useT();
  const counts = [r.owns ? t("team.owns", { n: r.owns }) : "", r.with ? t("team.with", { n: r.with }) : "", r.alsoIn.length ? t("team.alsoIn", { names: r.alsoIn.join(", ") }) : ""].filter(Boolean).join(" · ");
  return (
    <li className="flex items-center gap-3 border-b border-line-subtle py-3 last:border-0" data-roster={r.person.name}>
      <PersonAvatar initials={r.person.initials} color={r.person.color} size={32} />
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="text-sm font-semibold text-fg">{r.person.name} <span className="font-normal text-fg-muted">· {r.title}</span></span>
        {counts && <span className="text-xs text-fg-muted">{counts}</span>}
      </span>
      <span className="shrink-0 rounded-full px-2 text-xs font-bold" style={{ background: r.role === "lead" ? "var(--selected)" : r.role === "member" ? "var(--soft)" : "var(--st-risk-bg)", color: r.role === "lead" ? "var(--accent)" : r.role === "member" ? "var(--fg-2)" : "var(--st-risk-tx)" }}>{t(`team.role.${r.role}`)}</span>
    </li>
  );
}

export type UnitItem = {
  id: string; name: string; type: UnitType; parentId: string | null; depth: number; country: string; headcount: number;
  leadName: string | null; leadInitials: string | null; leadColor: string | null; leadTitle: string | null; memberCount: number;
};

/** Units list on ListBox (tree indent unless searching). Rows open the unit in the drawer. */
export function UnitsList({ boxKey, title, units, parents, editable = false, action, types = UNIT_TYPES as unknown as UnitType[], teams, pageBar, bare }: {
  /** Pages with several lists: the first takes the page bar, the rest are bare (AC40). */ pageBar?: boolean; bare?: boolean;
  boxKey: string; title: string; units: UnitItem[]; parents: Record<string, string>; editable?: boolean; action?: React.ReactNode; types?: UnitType[];
  /** Team view: member avatars in the list; the drawer adds what the team supports and a Members tab (lead, members, contributors). */
  teams?: Record<string, TeamInfo>;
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
    teams
      ? { key: "mem", header: t("org.col.members"), sort: (u) => u.memberCount, cell: (u) => {
        const ps = teams[u.id]?.people ?? [];
        return ps.length ? <span className="flex items-center gap-2"><Avatars people={ps.slice(0, 5)} size={24} />{ps.length > 5 && <span className="text-xs text-fg-muted">+{ps.length - 5}</span>}</span> : <span className="text-fg-muted">—</span>;
      } }
      : { key: "mem", header: t("org.col.members"), align: "right", sort: (u) => u.memberCount, cell: (u) => u.memberCount },
  ];
  if (editable) columns.push({ key: "x", header: "", width: "48px", cell: (u) => u.parentId ? (
    <button aria-label={`${t("common.delete")} ${u.name}`} onClick={() => setDel(u)} className="grid h-8 w-8 place-items-center rounded-control text-fg-muted hover:bg-soft hover:text-danger"><Icon name="trash" size={16} /></button>
  ) : null });

  const lead = (u: UnitItem) => u.leadName ? <span className="flex items-center gap-2"><PersonAvatar initials={u.leadInitials ?? ""} color={u.leadColor} size={24} />{u.leadName}</span> : null;
  const detail = (u: UnitItem): DrawerContent => {
    const fields = [
      { label: t("org.col.type"), value: `${t(`unitType.${u.type}`)}${u.country ? ` · ${u.country}` : ""}` },
      { label: t("org.col.parent"), value: u.parentId ? parents[u.parentId] : null },
      { label: t("org.col.lead"), value: lead(u) },
      { label: t("org.col.headcount"), value: u.headcount.toLocaleString("en") },
      { label: t("org.col.members"), value: u.memberCount },
    ];
    const team = teams?.[u.id];
    return {
    kicker: t(`unitType.${u.type}`),
    title: u.name,
    subtitle: u.parentId ? t("drawer.partOf", { name: parents[u.parentId] ?? "" }) : undefined,
    ...(team ? {
      tabs: [
        { id: "overview", label: t("team.tab.overview"), fields: [
          ...fields,
          { label: t("team.supports"), value: team.supports.length ? <span className="flex flex-wrap gap-2">{team.supports.map((k) => <KrLink key={k.krId} id={k.krId} title={k.title} />)}</span> : null },
          { label: t("team.okrs"), value: [t(team.objectives === 1 ? "home.tree.obj1" : "home.tree.objN", { n: team.objectives }), t(team.krs === 1 ? "home.tree.kr1" : "home.tree.krN", { n: team.krs })].join(" · ") },
        ] },
        { id: "members", label: t("team.tab.members", { n: team.roster.length }), content: team.roster.length ? (
          <div className="flex flex-col gap-3">
            <ul className="m-0 list-none p-0">{team.roster.map((r) => <RosterLine key={r.person.id} r={r} />)}</ul>
            <p className="m-0 text-xs text-fg-muted">{t("team.note")}</p>
          </div>
        ) : <EmptyState title={t("team.noMembers")} /> },
      ],
    } : { fields }),
    actions: editable && u.parentId ? <Button variant="danger" onClick={() => setDel(u)}>{t("org.deleteUnit")}</Button> : undefined,
    };
  };

  return (
    <ListBox pageBar={pageBar} bare={bare} boxKey={boxKey} title={title} sub={t("org.unitsSub", { n: units.length, h: units.reduce((s, u) => s + (u.depth === 0 ? u.headcount : 0), 0).toLocaleString("en") })}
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
