"use client";
import { useState } from "react";
import Link from "next/link";
import { ContentBox } from "../ContentBox";
import { SectionTabs } from "../SectionTabs";
import { DataTable } from "../DataTable";
import { StatusPill } from "../StatusPill";
import { PersonAvatar } from "../PersonAvatar";
import { useApp, useT } from "../Strings";
import type { Status } from "@/lib/domain/enums";

type People = Record<string, { name: string; initials: string; color: string }>;
type VM = {
  workspace: { id: string; name: string; purpose: string; status: Status; stage: string; type: string; start: string | null; end: string | null; ownerId: string | null; initiative: { id: string; name: string } | null };
  tasks: { id: string; name: string; ownerId: string | null; status: string; due: string | null }[];
  sprints: { id: string; name: string; status: string; start: string | null; end: string | null; goal: string }[];
  allocations: { id: string; personId: string | null; role: string; pct: number; from: string; to: string }[];
  people: People;
};
const who = (people: People, id: string | null) => { const p = id ? people[id] : null; return p ? <span className="flex items-center gap-2"><PersonAvatar initials={p.initials} color={p.color} size={22} />{p.name}</span> : "—"; };
const d = (s: string | null) => (s ? new Date(s).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : "—");

/** Workspace detail: Overview, Tasks, Sprints, People. */
export function WorkspaceDetail({ vm }: { vm: VM }) {
  const t = useT();
  const { slug } = useApp();
  const [tab, setTab] = useState("overview");
  const w = vm.workspace;
  return (
    <ContentBox boxKey="workspace" title={w.name} actions={<SectionTabs label={w.name} value={tab} onChange={setTab} tabs={[
      { value: "overview", label: t("ws.tab.overview") }, { value: "tasks", label: t("ws.tab.tasks"), badge: String(vm.tasks.length) }, { value: "sprints", label: t("ws.tab.sprints"), badge: String(vm.sprints.length) }, { value: "people", label: t("ws.tab.people"), badge: String(vm.allocations.length) }]} />}>
      {tab === "overview" && (
        <dl className="m-0 grid grid-cols-[180px_1fr] gap-y-2 pt-3 text-[15px]">
          <dt className="text-mut">{t("ws.purpose")}</dt><dd className="m-0 text-ink">{w.purpose}</dd>
          <dt className="text-mut">{t("plan.col.owner")}</dt><dd className="m-0">{who(vm.people, w.ownerId)}</dd>
          <dt className="text-mut">{t("plan.col.status")}</dt><dd className="m-0"><StatusPill status={w.status} label={t(`status.${w.status}`)} /></dd>
          <dt className="text-mut">{t("pf.stage")}</dt><dd className="m-0">{t(`pf.stage.${w.stage}`)} · {t(`pf.type.${w.type}`)}</dd>
          <dt className="text-mut">{t("ws.dates")}</dt><dd className="m-0">{d(w.start)} – {d(w.end)}</dd>
          <dt className="text-mut">{t("ws.initiative")}</dt><dd className="m-0">{w.initiative ? <Link className="font-semibold text-navy" href={`/${slug}/strategy/initiatives/${w.initiative.id}`}>{w.initiative.name}</Link> : "—"}</dd>
        </dl>
      )}
      {tab === "tasks" && <DataTable label={t("ws.tab.tasks")} rows={vm.tasks} rowKey={(x) => x.id} columns={[
        { key: "n", header: t("work.task"), cell: (x) => <b className="font-semibold">{x.name}</b> },
        { key: "o", header: t("plan.col.owner"), cell: (x) => who(vm.people, x.ownerId) },
        { key: "s", header: t("plan.col.status"), cell: (x) => t(`taskStatus.${x.status}`) },
        { key: "d", header: t("plan.f.due"), sort: (x) => x.due ?? "", cell: (x) => d(x.due) },
      ]} />}
      {tab === "sprints" && <DataTable label={t("ws.tab.sprints")} rows={vm.sprints} rowKey={(x) => x.id} columns={[
        { key: "n", header: t("work.sprint"), cell: (x) => <span className="flex flex-col"><b className="font-semibold">{x.name}</b><span className="text-[13px] text-mut">{x.goal}</span></span> },
        { key: "s", header: t("plan.col.status"), cell: (x) => t(`sprintStatus.${x.status}`) },
        { key: "d", header: t("ws.dates"), cell: (x) => `${d(x.start)} – ${d(x.end)}` },
      ]} />}
      {tab === "people" && <DataTable label={t("ws.tab.people")} rows={vm.allocations} rowKey={(x) => x.id} columns={[
        { key: "p", header: t("pf.person"), cell: (x) => (x.personId ? who(vm.people, x.personId) : <span className="flex items-center gap-2"><StatusPill status="at_risk" label={t("pf.role")} />{x.role}</span>) },
        { key: "c", header: t("pf.share"), align: "right", cell: (x) => `${x.pct} %` },
        { key: "f", header: t("ws.dates"), cell: (x) => `${x.from} – ${x.to}` },
      ]} />}
    </ContentBox>
  );
}
