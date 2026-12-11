"use client";
import { useMemo } from "react";
import { useApp, useT } from "../Strings";
import { planningCounts } from "@/lib/domain/cycleOverview";
import { useWrite } from "../useWrite";
import { ListBox, type ListFilter } from "../templates/ListBox";
import { Button, LinkButton } from "../Button";
import { PersonAvatar } from "../PersonAvatar";
import { StatusPill } from "../StatusPill";
import { ContentBox } from "../ContentBox";
import { publishApproved } from "@/lib/db/approvalActions";
import { APPROVAL_STATES, type ApprovalState } from "@/lib/domain/enums";
import { setState } from "@/lib/domain/approval";
import type { ObjectiveRow, ThreadRow } from "../home/types";
import type { Column } from "../DataTable";
import { Discussion } from "../home/Discussion";

const PILL = { draft: "not_started", in_review: "at_risk", approved: "on_track", published: "completed" } as const;

/** Execution › Planning (F9, P11): the next period's objectives by approval state. Cards open the objective drawer; admins publish what is approved. */
/** Planning's primary action, in the page header (spec v16): publish what is approved. */
export function PublishApprovedButton({ objectives, periodId }: { objectives: ObjectiveRow[]; periodId: string }) {
  const t = useT();
  const { slug } = useApp();
  const { run } = useWrite();
  const approved = objectives.filter((o) => o.approval === "approved").length;
  // AC1: when every objective is approved, the button publishes the cycle (it becomes active).
  const whole = approved > 0 && objectives.every((o) => o.approval === "approved" || o.approval === "published");
  if (!approved) return null;
  return <Button variant="primary" onClick={() => run(() => publishApproved(slug, periodId))}>{whole ? t("approval.publishCycle") : t("approval.publish", { n: approved })}</Button>;
}

export function PlanningBoard({ objectives, periodLabel, toolbar, sessions = {}, teams: inScope }: { /** Units that submitted their planning session, with the date (AC25). */ sessions?: Record<string, string>; toolbar?: React.ReactNode; objectives: ObjectiveRow[]; periodLabel: string; /** AC54: every team in scope, also those without drafts. */ teams?: { id: string; name: string }[] }) {
  const t = useT();
  const teams = useMemo(() => [...new Map(objectives.map((o) => [o.unitId ?? "", o.unitName ?? ""])).entries()].map(([value, label]) => ({ value, label })), [objectives]);
  // AC54: draft, in review and approved counts per team.
  const counts = useMemo(() => new Map(planningCounts(teams.map((u) => ({ id: u.value, name: u.label })), objectives.map((o) => ({ unitId: o.unitId ?? null, approval: o.approval ?? "published" }))).map((c) => [c.id, c])), [teams, objectives]);
  // P11: one column per team with its set's state; the state filter keeps the teams whose set is in that state.
  const sets = useMemo(() => new Map(teams.map((u) => [u.value, setState(objectives.filter((o) => (o.unitId ?? "") === u.value).map((o) => (o.approval ?? "published") as ApprovalState))])), [teams, objectives]);
  const filters = useMemo<ListFilter<ObjectiveRow>[]>(() => [
    { key: "team", label: t("kanban.team"), options: teams, test: (o, v) => o.unitId === v },
    { key: "state", label: t("planning.setState"), options: APPROVAL_STATES.map((s) => ({ value: s, label: t(`approval.state.${s}`) })), test: (o, v) => sets.get(o.unitId ?? "") === v },
  ], [t, teams, sets]);
  const approved = objectives.filter((o) => o.approval === "approved").length;
  return (<>
    <ListBox<ObjectiveRow> boxKey="execution.planning" title={t("approval.board", { period: periodLabel })} sub={t("approval.boardSub", { n: objectives.length, a: approved })}
      rows={objectives} rowKey={(o) => o.id} columns={[]} kind="obj" view="board" only toolbar={toolbar} filters={filters}
      search={{ placeholder: t("approval.search"), text: (o) => `${o.title} ${o.unitName ?? ""}` }}
      board={{
        columns: teams.map((u) => {
          const c = counts.get(u.value);
          const st = sets.get(u.value) ?? "draft";
          return { value: u.value, label: u.label, badge: (
            <span className="flex flex-col items-start gap-1" data-team-column={u.label}>
              <span data-set-state={st}><StatusPill status={PILL[st]} dot label={t(`approval.state.${st}`)} /></span>
              {c && <span className="text-xs text-fg-muted" data-plan-counts>{t("cycleOverview.plan.counts", { d: c.draft, r: c.inReview, a: c.approved })}</span>}
            </span>
          ) };
        }),
        column: (o) => o.unitId ?? "",
        card: (o) => (
          <div className="flex flex-col gap-2" data-card={o.title} data-card-state={o.approval ?? "published"}>
            <span className="text-xs text-fg-muted">{t(`approval.state.${o.approval ?? "published"}`)}</span>
            {o.unitId && sessions[o.unitId] && <span className="text-xs font-semibold text-fg-2" data-session-done>{t("approval.sessionDone", { date: sessions[o.unitId] ?? "" })}</span>}
            <b className="text-sm font-semibold text-fg">{o.title}</b>
            <span className="text-xs text-fg-2">{[t(o.krIds.length === 1 ? "home.tree.kr1" : "home.tree.krN", { n: o.krIds.length }), o.quality ? t("quality.grade", { g: o.quality.grade }) : ""].filter(Boolean).join(" · ")}</span>
            {o.approval === "draft" && !!o.blockers?.length && <span className="text-xs text-danger-fg">{t(`approval.block.${o.blockers[0]}`)}</span>}
            {o.approval === "draft" && o.peerFeedback && <span data-peer-feedback><StatusPill status="active" label={t("peer.pill")} /></span>}
            {o.reviewNote && <span className="text-xs text-fg-2">{t("approval.note", { note: o.reviewNote })}</span>}
            {o.owner && <span className="flex items-center gap-2 text-xs text-fg-muted"><PersonAvatar initials={o.owner.initials} color={o.owner.color} size={24} />{o.owner.name}</span>}
          </div>
        ),
      }} />
    {inScope && <PlanningTeams teams={inScope} objectives={objectives} sessions={sessions} />}
  </>);
}

/** AC54: every team in scope, also teams with no drafts yet, with its draft, in review and approved counts. */
function PlanningTeams({ teams, objectives, sessions }: { teams: { id: string; name: string }[]; objectives: ObjectiveRow[]; sessions: Record<string, string> }) {
  const t = useT();
  const rows = useMemo(() => planningCounts(teams, objectives.map((o) => ({ unitId: o.unitId ?? null, approval: o.approval ?? "published" }))).map((r) => {
    const total = r.draft + r.inReview + r.approved;
    const st = total === 0 ? "none" : setState(objectives.filter((o) => o.unitId === r.id).map((o) => (o.approval ?? "published") as ApprovalState));
    return { ...r, total, st };
  }), [teams, objectives]);
  type Row = (typeof rows)[number];
  const num = (n: number) => <span className="text-sm text-fg-2">{n}</span>;
  const columns: Column<Row>[] = [
    { key: "name", header: t("cycleOverview.col.team"), sort: (r) => r.name, cell: (r) => <span className="text-sm text-fg">{r.name}</span> },
    { key: "state", header: t("planning.setState"), sort: (r) => r.st, cell: (r) => <span data-set-state={r.st}>{r.st === "none" ? <StatusPill status="not_started" label={t("cycleOverview.plan.none")} /> : <StatusPill status={PILL[r.st as keyof typeof PILL]} dot label={t(`approval.state.${r.st}`)} />}</span> },
    { key: "draft", header: t("approval.state.draft"), align: "right", sort: (r) => r.draft, cell: (r) => num(r.draft) },
    { key: "inReview", header: t("approval.state.in_review"), align: "right", sort: (r) => r.inReview, cell: (r) => num(r.inReview) },
    { key: "approved", header: t("approval.state.approved"), align: "right", sort: (r) => r.approved, cell: (r) => num(r.approved) },
    { key: "session", header: t("planning.sessionCol"), cell: (r) => <span className="text-sm text-fg-2">{sessions[r.id] ?? "—"}</span> },
  ];
  const notStarted = rows.filter((r) => r.total === 0).length;
  return <ListBox<Row> boxKey="execution.planning.teams" title={t("planning.teams")} sub={t("planning.teamsSub", { n: rows.length, none: notStarted })} rows={rows} rowKey={(r) => r.id} columns={columns} opens={() => false}
    search={{ placeholder: t("cycleOverview.searchTeams"), text: (r) => r.name }}
    filters={[{ key: "started", label: t("planning.setState"), options: [{ value: "none", label: t("cycleOverview.plan.none") }, { value: "some", label: t("planning.started") }], test: (r, v) => (v === "none") === (r.total === 0) }]} />;
}

/** P11: how many planned objectives serve each strategic priority; a priority with none says so. */
export function CoverageStrip({ coverage, unlinked = 0, unlinkedHref }: { coverage: { id: string; title: string; n: number }[]; /** AC51: planned objectives linked to no priority. */ unlinked?: number; unlinkedHref?: string }) {
  const t = useT();
  if (!coverage.length) return null;
  return (
    <ContentBox boxKey="execution.planning.coverage" title={t("planning.coverage")} sub={t("planning.coverageSub")}
      actions={unlinked > 0 && unlinkedHref ? <span className="flex items-center gap-3" data-coverage-unlinked={unlinked}><span className="text-sm text-fg-2">{t("planning.unlinked", { n: unlinked })}</span><LinkButton href={unlinkedHref}>{t("planning.unlinkedOpen")}</LinkButton></span> : undefined}>
      <ul className="m-0 grid list-none grid-cols-4 gap-3 p-0" data-coverage-strip>
        {coverage.map((c) => <li key={c.id} className="flex flex-col gap-1 rounded-control bg-page px-3 py-2" data-coverage-pillar={c.title}>
          <b className="truncate text-sm text-fg">{c.title}</b>
          <span className={c.n ? "text-xs text-fg-2" : "text-xs font-semibold text-danger-fg"}>{c.n ? t("align.coverage", { n: c.n }) : t("align.noOkrs")}</span>
        </li>)}
      </ul>
    </ContentBox>
  );
}

/** The cycle's kickoff thread (F1): leaders discuss the plan and any date changes before the admin applies them. */
export function KickoffThread({ periodId, periodLabel, threads }: { periodId: string; periodLabel: string; threads: ThreadRow[] }) {
  const t = useT();
  return (
    <ContentBox boxKey="execution.planning.kickoff" title={t("kickoff.title", { period: periodLabel })} sub={t("kickoff.sub")}>
      <Discussion on="period" entityId={periodId} threads={threads} title={false} />
    </ContentBox>
  );
}
