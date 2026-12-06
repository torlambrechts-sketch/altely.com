"use client";
import { useState } from "react";
import { ContentBox } from "../ContentBox";
import { Select } from "../Field";
import { DataTable } from "../DataTable";
import { StatusPill } from "../StatusPill";
import { ProgressBar } from "../ProgressBar";
import { TypeChip } from "../TypeChip";
import { useT } from "../Strings";
import type { Status, InitiativeStatus } from "@/lib/domain/enums";

export type HealthVM = {
  objectives: { id: string; name: string; unit: string; progress: number; status: Status }[];
  kpis: { id: string; name: string; unitLabel: string; baseline: number; value: number; target: number; status: Status; objective: string; frequency: string }[];
  warnings: { id: string; type: "key_result" | "initiative"; name: string; parent: string; status: Status; statusLabelKey: string }[];
  initiatives: { id: string; name: string; status: InitiativeStatus; tone: Status; progress: number; objective: string }[];
};

/** Health: Overview (objectives), Initiatives, KPIs, Early warnings (4 views → a dropdown). */
export function HealthView({ d }: { d: HealthVM }) {
  const t = useT();
  const [view, setView] = useState("overview");
  const num = (n: number, u: string) => `${n}${u === "%" ? " %" : u ? ` ${u}` : ""}`;
  return (
    <ContentBox boxKey="health" title={t("health.box")} sub={t(`health.view.${view}`)}
      actions={<Select aria-label={t("health.views")} className="w-[180px]" options={["overview", "initiatives", "kpis", "warnings"].map((v) => ({ value: v, label: t(`health.view.${v}`) }))} value={view} onChange={setView} />}>
      {view === "overview" && <DataTable label={t("health.view.overview")} rows={d.objectives} rowKey={(o) => o.id} columns={[
        { key: "n", header: t("plan.col.objective"), sort: (o) => o.name, cell: (o) => <span className="font-semibold">{o.name}{o.unit && <span className="font-normal text-mut"> · {o.unit}</span>}</span> },
        { key: "s", header: t("plan.col.status"), sort: (o) => o.status, cell: (o) => <StatusPill status={o.status} dot label={t(`status.${o.status}`)} /> },
        { key: "p", header: t("plan.col.progress"), sort: (o) => o.progress, cell: (o) => <span className="flex items-center gap-2"><ProgressBar value={o.progress} status={o.status} width={110} /><b className="text-navy">{o.progress} %</b></span> },
      ]} />}
      {view === "initiatives" && <DataTable label={t("health.view.initiatives")} rows={d.initiatives} rowKey={(i) => i.id} columns={[
        { key: "n", header: t("plan.type.initiative"), sort: (i) => i.name, cell: (i) => <span className="flex flex-col"><b className="font-semibold">{i.name}</b><span className="text-[13px] text-mut">{i.objective}</span></span> },
        { key: "s", header: t("plan.col.status"), cell: (i) => <StatusPill status={i.tone} dot label={t(`iniStatus.${i.status}`)} /> },
        { key: "p", header: t("plan.col.progress"), sort: (i) => i.progress, cell: (i) => <span className="flex items-center gap-2"><ProgressBar value={i.progress} status={i.tone} width={110} /><b className="text-navy">{i.progress} %</b></span> },
      ]} />}
      {view === "kpis" && <DataTable label={t("health.view.kpis")} rows={d.kpis} rowKey={(k) => k.id} columns={[
        { key: "n", header: t("health.kpi"), sort: (k) => k.name, cell: (k) => <span className="flex flex-col"><b className="font-semibold">{k.name}</b><span className="text-[13px] text-mut">{k.objective || k.frequency}</span></span> },
        { key: "b", header: t("plan.f.baseline"), align: "right", cell: (k) => num(k.baseline, k.unitLabel) },
        { key: "v", header: t("ck.value"), align: "right", sort: (k) => k.value, cell: (k) => <b>{num(k.value, k.unitLabel)}</b> },
        { key: "t", header: t("plan.f.target"), align: "right", cell: (k) => num(k.target, k.unitLabel) },
        { key: "s", header: t("plan.col.status"), cell: (k) => <StatusPill status={k.status} dot label={t(`kpiStatus.${k.status}`)} /> },
      ]} />}
      {view === "warnings" && <DataTable label={t("health.view.warnings")} rows={d.warnings} rowKey={(w) => w.id} columns={[
        { key: "n", header: t("plan.col.item"), cell: (w) => <span className="flex items-center gap-2"><TypeChip type={w.type} label={t(`plan.type.${w.type}`)} /><b className="font-semibold">{w.name}</b><span className="text-mut">· {w.parent}</span></span> },
        { key: "s", header: t("plan.col.status"), cell: (w) => <StatusPill status={w.status} dot label={t(w.statusLabelKey)} /> },
      ]} />}
    </ContentBox>
  );
}
