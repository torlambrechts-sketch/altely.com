"use client";
import { useMemo, useState } from "react";
import { ContentBox } from "../ContentBox";
import { FilterBar, type FilterValues } from "../FilterBar";
import { DataTable, type Column } from "../DataTable";
import { PersonAvatar } from "../PersonAvatar";
import { StatusPill } from "../StatusPill";
import { Select, type Option } from "../Field";
import { ConfirmDelete } from "../Modal";
import { Icon } from "../Icon";
import { useWrite } from "../useWrite";
import { useApp, useT } from "../Strings";
import { daysAgo } from "@/lib/domain/format";
import { deletePerson, setPersonHomeUnit, setPersonRole, resendInvite } from "@/lib/db/actions";
import type { MemberStatus } from "@/lib/domain/enums";

export type PersonItem = {
  id: string; name: string; initials: string; title: string; email: string; color: string; status: MemberStatus;
  lastActiveAt: Date | null; roleId: string | null; roleName: string | null; homeUnitId: string | null;
};

/** People list (ContentBox + FilterBar + DataTable). Editable in Settings: role, home unit, remove. */
export function PeopleList({ boxKey, title, people, units, roles, editable = false, action, now }: {
  boxKey: string; title: string; people: PersonItem[]; units: Option[]; roles: Option[]; editable?: boolean; action?: React.ReactNode; now: number;
}) {
  const t = useT();
  const { slug } = useApp();
  const { run } = useWrite();
  const [q, setQ] = useState("");
  const [f, setF] = useState<FilterValues>({});
  const [del, setDel] = useState<PersonItem | null>(null);
  const unitName = Object.fromEntries(units.map((u) => [u.value, u.label]));
  const rows = useMemo(() => people.filter((p) =>
    (!q || `${p.name} ${p.email} ${p.title}`.toLowerCase().includes(q.toLowerCase())) &&
    (!f.role || p.roleId === f.role) && (!f.status || p.status === f.status) && (!f.unit || p.homeUnitId === f.unit)), [people, q, f]);

  const ago = (d: Date | null) => {
    const n = daysAgo(d, new Date(now));
    return n === null ? t("org.never") : n === 0 ? t("time.today") : n === 1 ? t("time.yesterday") : t("time.daysAgo", { n });
  };

  const columns: Column<PersonItem>[] = [
    { key: "user", header: t("org.col.user"), sort: (p) => p.name, cell: (p) => (
      <span className="flex items-center gap-3"><PersonAvatar initials={p.initials} color={p.color} size={30} /><span className="flex flex-col leading-tight"><b className="font-semibold">{p.name}</b><span className="text-[13px] text-mut">{p.title}</span></span></span>
    ) },
    { key: "email", header: t("org.col.email"), sort: (p) => p.email, cell: (p) => <span className="text-t2">{p.email}</span> },
    { key: "role", header: t("org.col.role"), sort: (p) => p.roleName ?? "", cell: (p) => editable
      ? <Select aria-label={`${t("org.col.role")}: ${p.name}`} className="w-[170px]" options={roles} value={p.roleId ?? ""} onChange={(v) => run(() => setPersonRole(slug, p.id, v))} />
      : <span>{p.roleName}</span> },
    { key: "unit", header: t("org.col.unit"), sort: (p) => unitName[p.homeUnitId ?? ""] ?? "", cell: (p) => editable
      ? <Select aria-label={`${t("org.col.unit")}: ${p.name}`} className="w-[230px]" options={units} value={p.homeUnitId ?? ""} placeholder={t("common.none")} onChange={(v) => v && run(() => setPersonHomeUnit(slug, p.id, v))} />
      : <span>{unitName[p.homeUnitId ?? ""] ?? "—"}</span> },
    { key: "status", header: t("org.col.status"), sort: (p) => p.status, cell: (p) => <StatusPill status={p.status} label={t(`memberStatus.${p.status}`)} /> },
    { key: "last", header: t("org.col.lastActive"), sort: (p) => -(p.lastActiveAt?.getTime() ?? 0), cell: (p) => <span className="text-t2">{ago(p.lastActiveAt)}</span> },
  ];
  if (editable) columns.push({ key: "x", header: "", width: "48px", cell: (p) => (<span className="flex items-center">
    {p.status === "invited" && <button aria-label={`${t("org.resendInvite")} ${p.name}`} title={t("org.resendInvite")} onClick={() => run(() => resendInvite(slug, p.id))} className="mr-1 whitespace-nowrap rounded-btn px-2 py-1 text-[13px] font-semibold text-navy hover:bg-sel">{t("org.resend")}</button>}
    <button aria-label={`${t("common.delete")} ${p.name}`} onClick={() => setDel(p)} className="grid h-8 w-8 place-items-center rounded-btn text-mut hover:bg-soft hover:text-[var(--st-off-dot)]"><Icon name="trash" size={16} /></button></span>
  ) });

  return (
    <ContentBox boxKey={boxKey} title={title} sub={t("org.peopleSub", { n: people.length, a: people.filter((p) => p.status === "active").length })}
      bar={<FilterBar filterSetId={boxKey} placeholder={t("org.searchPeople")} q={q} onQ={setQ}
        filters={[
          { key: "role", label: t("org.filter.role"), options: roles },
          { key: "unit", label: t("org.filter.unit"), options: units },
          { key: "status", label: t("org.filter.status"), options: (["active", "invited", "inactive"] as const).map((s) => ({ value: s, label: t(`memberStatus.${s}`) })) },
        ]}
        values={f} onValues={setF} count={t("common.showing", { n: rows.length })} action={action} />}>
      <DataTable label={title} columns={columns} rows={rows} rowKey={(p) => p.id} />
      {del && (
        <ConfirmDelete open onOpenChange={(o) => !o && setDel(null)} title={t("org.deletePersonTitle", { name: del.name })} body={t("org.deletePersonBody", { name: del.name })}
          onConfirm={() => run(() => deletePerson(slug, del.id))} />
      )}
    </ContentBox>
  );
}
