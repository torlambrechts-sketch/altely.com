"use client";
import Link from "next/link";
import { ContentBox } from "../ContentBox";
import { DataTable } from "../DataTable";
import { StatusPill } from "../StatusPill";
import { ProgressBar } from "../ProgressBar";
import { PersonAvatar } from "../PersonAvatar";
import { RiskScore } from "../governance/GovernanceViews";
import { useApp, useT } from "../Strings";
import type { InitiativeVM } from "@/lib/db/portfolio";

const d = (s: string | null) => (s ? new Date(s).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : "—");

/** Initiative as a project: what it serves, how it is delivered, what can stop it. */
export function InitiativeProject({ vm }: { vm: InitiativeVM }) {
  const t = useT();
  const { slug } = useApp();
  const i = vm.initiative;
  const who = (id: string | null) => { const p = id ? vm.people[id] : null; return p ? <span className="flex items-center gap-2"><PersonAvatar initials={p.initials} color={p.color} size={22} />{p.name}</span> : "—"; };
  return (
    <>
      <ContentBox boxKey="ini-overview" title={t("ini.overview")}>
        <dl className="m-0 grid grid-cols-[180px_1fr] gap-y-2 pt-3 text-[15px]">
          <dt className="text-mut">{t("plan.col.status")}</dt><dd className="m-0"><StatusPill status={i.tone} label={t(`iniStatus.${i.status}`)} /></dd>
          <dt className="text-mut">{t("plan.col.progress")}</dt><dd className="m-0 flex items-center gap-2"><ProgressBar value={i.progress} status={i.tone} width={160} label={i.name} /><b className="text-navy">{i.progress} %</b></dd>
          <dt className="text-mut">{t("plan.col.owner")}</dt><dd className="m-0">{who(i.ownerId)}</dd>
          <dt className="text-mut">{t("plan.col.objective")}</dt><dd className="m-0">{i.objective}</dd>
          {i.keyResult && <><dt className="text-mut">{t("ini.keyResult")}</dt><dd className="m-0">{i.keyResult}</dd></>}
          <dt className="text-mut">{t("ws.dates")}</dt><dd className="m-0">{d(i.start)} – {d(i.due)}</dd>
        </dl>
      </ContentBox>
      <ContentBox boxKey="ini-workspaces" title={t("work.workspaces")} sub={t("plan.items", { n: vm.workspaces.length })}>
        <DataTable label={t("work.workspaces")} rows={vm.workspaces} rowKey={(x) => x.id} columns={[
          { key: "n", header: t("work.workspace"), cell: (x) => <Link href={`/${slug}/work/workspaces/${x.id}`} className="font-semibold text-ink hover:text-navy">{x.name}</Link> },
          { key: "s", header: t("pf.stage"), cell: (x) => t(`pf.stage.${x.stage}`) },
          { key: "d", header: t("ws.dates"), cell: (x) => `${d(x.start)} – ${d(x.end)}` },
        ]} />
      </ContentBox>
      <ContentBox boxKey="ini-tasks" title={t("ws.tab.tasks")} sub={t("plan.items", { n: vm.tasks.length })}>
        <DataTable label={t("ws.tab.tasks")} rows={vm.tasks} rowKey={(x) => x.id} columns={[
          { key: "n", header: t("work.task"), cell: (x) => <b className="font-semibold">{x.name}</b> },
          { key: "o", header: t("plan.col.owner"), cell: (x) => who(x.ownerId) },
          { key: "s", header: t("plan.col.status"), cell: (x) => t(`taskStatus.${x.status}`) },
          { key: "d", header: t("plan.f.due"), sort: (x) => x.due ?? "", cell: (x) => d(x.due) },
        ]} />
      </ContentBox>
      <div className="grid grid-cols-2 gap-6">
        <ContentBox boxKey="ini-risks" title={t("gov.risks")} sub={t("plan.items", { n: vm.risks.length })}>
          <DataTable label={t("gov.risks")} rows={vm.risks} rowKey={(x) => x.id} columns={[
            { key: "n", header: t("risk.risk"), cell: (x) => <span className="flex flex-col"><b className="font-semibold">{x.name}</b><span className="text-[13px] text-t2">{x.mitigation}</span></span> },
            { key: "s", header: t("risk.score"), align: "center", cell: (x) => <RiskScore score={x.score} tone={x.tone} /> },
          ]} />
        </ContentBox>
        <ContentBox boxKey="ini-deps" title={t("ini.dependencies")} sub={t("plan.items", { n: vm.dependencies.length })}>
          <DataTable label={t("ini.dependencies")} rows={vm.dependencies} rowKey={(x) => x.id} columns={[
            { key: "n", header: t("ini.dependency"), cell: (x) => <span className="flex flex-col"><b className="font-semibold">{t(x.outgoing ? `ini.dep.out.${x.kind}` : `ini.dep.in.${x.kind}`, { name: x.other })}</b>{x.note && <span className="text-[13px] text-t2">{x.note}</span>}</span> },
            { key: "s", header: t("plan.col.status"), cell: (x) => t(`ini.depStatus.${x.status}`) },
          ]} />
        </ContentBox>
      </div>
    </>
  );
}
