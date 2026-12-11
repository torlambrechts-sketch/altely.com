"use client";
import { useState } from "react";
import type { Column } from "../DataTable";
import { ListBox } from "../templates/ListBox";
import type { DrawerContent } from "../templates/DetailDrawer";
import { Button } from "../Button";
import { PersonAvatar } from "../PersonAvatar";
import { StatusPill } from "../StatusPill";
import { Select, type Option } from "../Field";
import { ConfirmDelete } from "../Modal";
import { Icon } from "../Icon";
import { useWrite } from "../useWrite";
import { useApp, useT } from "../Strings";
import { daysAgo } from "@/lib/domain/format";
import { deletePerson, setPersonHomeUnit, setPersonRole, resendInvite } from "@/lib/db/actions";
import { MEMBER_STATUSES, type MemberStatus } from "@/lib/domain/enums";

export type PersonItem = {
  id: string; name: string; initials: string; title: string; email: string; color: string; status: MemberStatus;
  lastActiveAt: Date | null; roleId: string | null; roleName: string | null; homeUnitId: string | null;
};

/** People list on ListBox. Editable in Settings: role, home unit, remove. Rows open the person in the drawer. */
export function PeopleList({ boxKey, title, people, units, roles, editable = false, action, now, pageBar, bare }: {
  pageBar?: boolean; bare?: boolean;
  boxKey: string; title: string; people: PersonItem[]; units: Option[]; roles: Option[]; editable?: boolean; action?: React.ReactNode; now: number;
}) {
  const t = useT();
  const { slug } = useApp();
  const { run } = useWrite();
  const [del, setDel] = useState<PersonItem | null>(null);
  const unitName = Object.fromEntries(units.map((u) => [u.value, u.label]));
  const ago = (d: Date | null) => {
    const n = daysAgo(d, new Date(now));
    return n === null ? t("org.never") : n === 0 ? t("time.today") : n === 1 ? t("time.yesterday") : t("time.daysAgo", { n });
  };

  const columns: Column<PersonItem>[] = [
    { key: "user", header: t("org.col.user"), sort: (p) => p.name, cell: (p) => (
      <span className="flex items-center gap-3"><PersonAvatar initials={p.initials} color={p.color} size={30} /><span className="flex flex-col leading-tight"><b className="font-semibold">{p.name}</b><span className="text-sm text-fg-muted">{p.title}</span></span></span>
    ) },
    { key: "email", header: t("org.col.email"), sort: (p) => p.email, cell: (p) => <span className="text-fg-2">{p.email}</span> },
    { key: "role", header: t("org.col.role"), sort: (p) => p.roleName ?? "", cell: (p) => editable
      ? <Select aria-label={`${t("org.col.role")}: ${p.name}`} width="sm" options={roles} value={p.roleId ?? ""} onChange={(v) => run(() => setPersonRole(slug, p.id, v))} />
      : <span>{p.roleName}</span> },
    { key: "unit", header: t("org.col.unit"), sort: (p) => unitName[p.homeUnitId ?? ""] ?? "", cell: (p) => editable
      ? <Select aria-label={`${t("org.col.unit")}: ${p.name}`} width="md" options={units} value={p.homeUnitId ?? ""} placeholder={t("common.none")} onChange={(v) => v && run(() => setPersonHomeUnit(slug, p.id, v))} />
      : <span>{unitName[p.homeUnitId ?? ""] ?? "—"}</span> },
    { key: "status", header: t("org.col.status"), sort: (p) => p.status, cell: (p) => <StatusPill status={p.status} label={t(`memberStatus.${p.status}`)} /> },
    { key: "last", header: t("org.col.lastActive"), sort: (p) => -(p.lastActiveAt?.getTime() ?? 0), cell: (p) => <span className="text-fg-2">{ago(p.lastActiveAt)}</span> },
  ];
  if (editable) columns.push({ key: "x", header: "", width: "48px", cell: (p) => (<span className="flex items-center">
    {p.status === "invited" && <button aria-label={`${t("org.resendInvite")} ${p.name}`} title={t("org.resendInvite")} onClick={() => run(() => resendInvite(slug, p.id))} className="mr-1 whitespace-nowrap rounded-control px-2 py-1 text-sm font-semibold text-accent hover:bg-selected">{t("org.resend")}</button>}
    <button aria-label={`${t("common.delete")} ${p.name}`} onClick={() => setDel(p)} className="grid h-8 w-8 place-items-center rounded-control text-fg-muted hover:bg-soft hover:text-danger"><Icon name="trash" size={16} /></button></span>
  ) });

  const detail = (p: PersonItem): DrawerContent => ({
    kicker: t("drawer.person"),
    title: p.name,
    subtitle: p.title,
    media: <PersonAvatar initials={p.initials} color={p.color} size={40} />,
    fields: [
      { label: t("org.col.email"), value: p.email },
      { label: t("org.col.role"), value: p.roleName },
      { label: t("org.col.unit"), value: unitName[p.homeUnitId ?? ""] },
      { label: t("org.col.status"), value: <StatusPill status={p.status} label={t(`memberStatus.${p.status}`)} /> },
      { label: t("org.col.lastActive"), value: ago(p.lastActiveAt) },
    ],
    actions: editable ? <Button variant="danger" onClick={() => setDel(p)}>{t("org.removePerson")}</Button> : undefined,
  });

  return (
    <ListBox pageBar={pageBar} bare={bare} boxKey={boxKey} title={title} sub={t("org.peopleSub", { n: people.length, a: people.filter((p) => p.status === "active").length })}
      rows={people} columns={columns} rowKey={(p) => p.id} kind="person" detail={detail} action={action}
      search={{ placeholder: t("org.searchPeople"), text: (p) => `${p.name} ${p.email} ${p.title}` }}
      filters={[
        { key: "role", label: t("org.filter.role"), options: roles, test: (p, v) => p.roleId === v },
        { key: "unit", label: t("org.filter.unit"), options: units, test: (p, v) => p.homeUnitId === v },
        { key: "status", label: t("org.filter.status"), options: MEMBER_STATUSES.map((s) => ({ value: s, label: t(`memberStatus.${s}`) })), test: (p, v) => p.status === v },
      ]}>
      {del && (
        <ConfirmDelete open onOpenChange={(o) => !o && setDel(null)} title={t("org.deletePersonTitle", { name: del.name })} body={t("org.deletePersonBody", { name: del.name })}
          onConfirm={() => run(() => deletePerson(slug, del.id))} />
      )}
    </ListBox>
  );
}
