"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ContentBox } from "../ContentBox";
import { FilterBar, type FilterValues } from "../FilterBar";
import { ViewSwitch } from "../ViewSwitch";
import { DataTable } from "../DataTable";
import { KanbanBoard } from "../KanbanBoard";
import { StatusPill } from "../StatusPill";
import { ProgressBar } from "../ProgressBar";
import { Icon } from "../Icon";
import { OverviewRow, OverviewPanel } from "../overview/OverviewBox";
import { BarList, MiniList } from "../overview/Charts";
import { LinkChips, Avatars } from "./SprintsView";
import { useApp, useT } from "../Strings";
import { addDays } from "@/lib/domain/myWork";
import { STATUSES, type Status } from "@/lib/domain/enums";
import type { WorkspacesVM } from "@/lib/db/work";

type Ws = WorkspacesVM["workspaces"][number];
const short = (d: string | null | undefined) => (d ? new Date(`${d}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" }) : "");
const tk = (s: Status) => ({ on_track: "on", at_risk: "risk", off_track: "off", completed: "done", not_started: "ns" } as const)[s];

/** Workspaces overview (prototype ov workspaces): by status, lowest progress, milestones in the next 30 days. */
export function WorkspacesOverview({ d }: { d: WorkspacesVM }) {
  const t = useT();
  const { slug } = useApp();
  const router = useRouter();
  const W = d.workspaces;
  const n = (s: Status) => W.filter((w) => w.status === s).length;
  const mx = Math.max(1, ...STATUSES.map(n));
  const soon = W.flatMap((w) => w.milestones.filter((m) => !m.done && m.date <= addDays(d.today, 30)).map((m) => ({ w, m }))).sort((a, b) => a.m.date.localeCompare(b.m.date));
  return (
    <OverviewRow>{[
      <OverviewPanel key="st" title={t("ws.ov.status")}><BarList rows={STATUSES.map((s) => ({ id: s, name: t(`status.${s}`), value: (n(s) / mx) * 100, text: String(n(s)), color: s === "on_track" ? "var(--ov-good)" : s === "at_risk" ? "var(--ov-warn)" : s === "off_track" ? "var(--ov-off)" : "var(--ov-on)" }))} /></OverviewPanel>,
      <OverviewPanel key="low" title={t("ws.ov.lowest")}><BarList rows={[...W].filter((w) => w.status !== "completed").sort((a, b) => a.progress - b.progress).slice(0, 5).map((w) => ({ id: w.id, name: w.name, value: w.progress, text: `${w.progress} %`, color: "var(--ov-good)" }))} /></OverviewPanel>,
      <OverviewPanel key="ms" title={t("ws.ov.milestones")}>{soon.length ? <MiniList items={soon.map((x) => ({ key: x.w.id, name: x.m.name, meta: `${short(x.m.date)} · ${x.w.name}`, color: x.m.date < d.today ? "var(--ov-off)" : "var(--ov-on)" }))} onOpen={(id) => router.push(`/${slug}/work/workspaces/${id}`)} /> : <p className="m-0 text-[13.5px] text-on-navy-2">{t("ws.ov.noMilestones")}</p>}</OverviewPanel>,
    ]}</OverviewRow>
  );
}

/** Work › Workspaces (prototype vWorkspaces, wsCard): Cards, List and Kanban (by status). */
export function WorkspacesView({ d }: { d: WorkspacesVM }) {
  const t = useT();
  const { slug } = useApp();
  const [view, setView] = useState("cards");
  const [q, setQ] = useState("");
  const [f, setF] = useState<FilterValues>({});
  const list = d.workspaces.filter((w) => (!q || `${w.name} ${w.purpose}`.toLowerCase().includes(q.toLowerCase())) && (!f.person || w.members.includes(f.person)) && (!f.status || w.status === f.status));
  const people = Object.entries(d.people).filter(([id]) => d.workspaces.some((w) => w.members.includes(id))).map(([value, p]) => ({ value, label: p.name }));
  const href = (w: Ws) => `/${slug}/work/workspaces/${w.id}`;
  const Code = ({ w }: { w: Ws }) => <span aria-hidden className="grid h-9 w-9 shrink-0 place-items-center rounded-btn bg-navy text-[13px] font-bold text-white">{w.code}</span>;
  const Card = ({ w }: { w: Ws }) => (
    <article data-workspace={w.name} className="flex flex-col gap-2 rounded-box border border-bd bg-white p-4 shadow-box">
      <div className="flex items-start gap-3"><Code w={w} /><span className="min-w-0 flex-1"><Link href={href(w)} className="block text-[17px] font-bold text-navy hover:underline">{w.name}</Link>
        <span className="text-[13px] text-t2">{d.people[w.ownerId ?? ""]?.name} · {short(w.start)} – {short(w.end)}</span></span><StatusPill status={w.status} dot label={t(`status.${w.status}`)} /></div>
      <p className="m-0 text-[14px] text-ink">{w.purpose}</p>
      <span className="flex items-center gap-3"><span className="flex-1"><ProgressBar value={w.progress} status={w.status} width={420} label={w.name} /></span><b className="whitespace-nowrap text-[13px]">{t("ws.items", { d: w.done, n: w.items })}</b></span>
      <span className="flex flex-col gap-0.5 text-[13px] text-t2">
        {w.next && <span className="flex items-center gap-1.5"><Icon name="flag" size={13} />{t("ws.nextMs")} <b className="text-ink">{w.next.name}</b> · {short(w.next.date)}</span>}
        {w.sprint && <span>{t("ws.activeSprint")} <b className="text-ink">{w.sprint.split(" · ").pop()}</b></span>}
        {w.lastUpdate && <span>{t("ws.lastUpdate", { date: short(w.lastUpdate.date), name: d.people[w.lastUpdate.authorId ?? ""]?.name ?? "" })}</span>}
      </span>
      <Avatars ids={w.members} people={d.people} />
      <LinkChips links={w.links} />
    </article>
  );
  return (
    <ContentBox boxKey="work-workspaces" title={t("work.workspaces")} sub={t(`ws.view.${view}`)}
      actions={<ViewSwitch label={t("work.workspaces")} options={["cards", "list", "kanban"].map((v) => ({ value: v, label: t(`ws.view.${v}`) }))} value={view} onChange={setView} />}
      bar={<FilterBar filterSetId="work-workspaces" placeholder={t("ws.search")} q={q} onQ={setQ} values={f} onValues={setF}
        inline={[{ key: "person", label: t("sp.person"), all: t("sp.everyone"), options: people }]}
        filters={[{ key: "status", label: t("plan.col.status"), options: STATUSES.map((s) => ({ value: s, label: t(`status.${s}`) })) }]}
        count={t("ws.count", { n: list.length })}
        action={<Link prefetch={false} href={`/${slug}/work/portfolio`} className="inline-flex h-9 items-center rounded-btn bg-navy px-3.5 text-[14.5px] font-semibold text-white hover:opacity-90">{t("ws.new")}</Link>} />}>
      {view === "cards" && <div className="grid grid-cols-2 gap-4 pt-3">{list.map((w) => <Card key={w.id} w={w} />)}</div>}
      {view === "list" && <DataTable label={t("work.workspaces")} rows={list} rowKey={(w) => w.id} columns={[
        { key: "n", header: t("work.workspace"), sort: (w) => w.name, cell: (w) => <span className="flex items-center gap-2.5"><Code w={w} /><span className="flex flex-col"><Link href={href(w)} className="font-semibold text-ink hover:text-navy">{w.name}</Link><span className="line-clamp-1 text-[13px] text-mut">{w.purpose}</span></span></span> },
        { key: "o", header: t("plan.f.owner"), cell: (w) => d.people[w.ownerId ?? ""]?.name ?? "—" },
        { key: "d", header: t("work.dates"), sort: (w) => w.start ?? "", cell: (w) => <span className="whitespace-nowrap">{short(w.start)} – {short(w.end)}</span> },
        { key: "m", header: t("ws.nextMsCol"), cell: (w) => (w.next ? `${w.next.name} · ${short(w.next.date)}` : "—") },
        { key: "p", header: t("work.done"), sort: (w) => w.progress, cell: (w) => <span className="flex items-center gap-2"><ProgressBar value={w.progress} status={w.status} width={90} label={w.name} /><b className="text-[13px]">{w.progress}%</b></span> },
        { key: "s", header: t("plan.col.status"), cell: (w) => <StatusPill status={w.status} dot label={t(`status.${w.status}`)} /> },
      ]} />}
      {view === "kanban" && <KanbanBoard label={t("work.workspaces")} cards={list} cardKey={(w) => w.id} column={(w) => w.status} columns={STATUSES.map((s) => ({ value: s, label: t(`status.${s}`), tone: tk(s) }))}
        renderCard={(w) => <Link href={href(w)} data-workspace={w.name} className="flex flex-col gap-1.5 text-[14px]"><span className="flex items-center gap-2"><Code w={w} /><b className="font-semibold text-ink">{w.name}</b></span><ProgressBar value={w.progress} status={w.status} width={200} label={w.name} /><span className="flex items-center justify-between text-[12.5px] text-t2"><Avatars ids={w.members} people={d.people} size={20} />{t("ws.items", { d: w.done, n: w.items })}</span></Link>} />}
    </ContentBox>
  );
}
