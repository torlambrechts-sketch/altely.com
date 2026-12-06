"use client";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { ContentBox } from "../ContentBox";
import { SectionTabs } from "../SectionTabs";
import { DataTable } from "../DataTable";
import { StatusPill } from "../StatusPill";
import { ProgressBar } from "../ProgressBar";
import { PersonAvatar } from "../PersonAvatar";
import { useT } from "../Strings";
import type { Status, TaskStatus } from "@/lib/domain/enums";

export const DASH_TABS = ["overview", "key_results", "work", "check_ins", "people"] as const;
export type DashTab = (typeof DASH_TABS)[number];
type People = Record<string, { name: string; initials: string; color: string }>;
export type DashData = {
  krs: { id: string; name: string; objective: string; ownerId: string | null; status: Status; progress: number }[];
  tasks: { id: string; name: string; ownerId: string | null; status: TaskStatus; due: string | null }[];
  checkIns: { id: string; at: number; authorId: string | null; status: Status; target: string; note: string }[];
  people: People;
};
const TASK_TONE: Record<TaskStatus, Status> = { to_do: "not_started", in_progress: "on_track", in_review: "at_risk", blocked: "off_track", done: "completed" };

/** Home dashboard tabs (prototype dashTabs). The tab lives in the URL (?dtab=); Overview and People reuse the shared Units and People lists. */
export function DashboardTabs({ data, overview, peopleList }: { data: DashData; overview: React.ReactNode; peopleList: React.ReactNode }) {
  const t = useT();
  const router = useRouter(); const path = usePathname(); const params = useSearchParams();
  const tab = (DASH_TABS as readonly string[]).includes(params.get("dtab") ?? "") ? (params.get("dtab") as DashTab) : "overview";
  const setTab = (v: string) => { const q = new URLSearchParams(params); q.set("dtab", v); router.replace(`${path}?${q}`); };
  const who = (id: string | null) => { const p = id ? data.people[id] : null; return p ? <span className="flex items-center gap-2"><PersonAvatar initials={p.initials} color={p.color} size={22} />{p.name}</span> : "—"; };
  return (
    <>
      <div className="mb-4"><SectionTabs label={t("dash.tabs")} tabs={DASH_TABS.map((x) => ({ value: x, label: t(`dash.tab.${x}`) }))} value={tab} onChange={setTab} /></div>
      {tab === "overview" && overview}
      {tab === "people" && peopleList}
      {tab === "key_results" && (
        <ContentBox boxKey="dash-krs" title={t("dash.tab.key_results")} sub={t("plan.items", { n: data.krs.length })}>
          <DataTable label={t("dash.tab.key_results")} rows={data.krs} rowKey={(k) => k.id} columns={[
            { key: "n", header: t("plan.type.key_result"), sort: (k) => k.name, cell: (k) => <span className="flex flex-col"><b className="font-semibold">{k.name}</b><span className="text-[13px] text-mut">{k.objective}</span></span> },
            { key: "o", header: t("plan.col.owner"), cell: (k) => who(k.ownerId) },
            { key: "p", header: t("plan.col.progress"), sort: (k) => k.progress, cell: (k) => <span className="flex items-center gap-2"><ProgressBar value={k.progress} status={k.status} width={110} /><b className="text-navy">{k.progress} %</b></span> },
            { key: "s", header: t("plan.col.status"), sort: (k) => k.status, cell: (k) => <StatusPill status={k.status} dot label={t(`status.${k.status}`)} /> },
          ]} />
        </ContentBox>
      )}
      {tab === "work" && (
        <ContentBox boxKey="dash-work" title={t("dash.tab.work")} sub={t("plan.items", { n: data.tasks.length })}>
          <DataTable label={t("dash.tab.work")} rows={data.tasks} rowKey={(x) => x.id} columns={[
            { key: "n", header: t("work.task"), sort: (x) => x.name, cell: (x) => <b className="font-semibold">{x.name}</b> },
            { key: "o", header: t("plan.col.owner"), cell: (x) => who(x.ownerId) },
            { key: "d", header: t("plan.f.due"), sort: (x) => x.due ?? "", cell: (x) => x.due ?? "—" },
            { key: "s", header: t("plan.col.status"), sort: (x) => x.status, cell: (x) => <StatusPill status={TASK_TONE[x.status]} label={t(`taskStatus.${x.status}`)} /> },
          ]} />
        </ContentBox>
      )}
      {tab === "check_ins" && (
        <ContentBox boxKey="dash-checkins" title={t("dash.tab.check_ins")} sub={t("plan.items", { n: data.checkIns.length })}>
          <DataTable label={t("dash.tab.check_ins")} rows={data.checkIns} rowKey={(c) => c.id} columns={[
            { key: "d", header: t("fnd.history.when"), sort: (c) => -c.at, cell: (c) => new Date(c.at).toLocaleDateString("en-GB", { day: "numeric", month: "short" }) },
            { key: "a", header: t("fnd.history.who"), cell: (c) => who(c.authorId) },
            { key: "t", header: t("plan.col.item"), cell: (c) => <span className="flex flex-col"><b className="font-semibold">{c.target}</b>{c.note && <span className="text-[13px] text-t2">{c.note}</span>}</span> },
            { key: "s", header: t("plan.col.status"), cell: (c) => <StatusPill status={c.status} dot label={t(`status.${c.status}`)} /> },
          ]} />
        </ContentBox>
      )}
    </>
  );
}
