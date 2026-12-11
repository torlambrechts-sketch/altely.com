"use client";
import { useT } from "../Strings";
import { ContentBox } from "../ContentBox";
import { DataTable, type Column } from "../DataTable";
import { PageToolbar, PageViewSwitch } from "../PageToolbar";
import { ProgressBar } from "../ProgressBar";
import { PersonAvatar } from "../PersonAvatar";
import { StatusPill } from "../StatusPill";
import { EmptyState } from "../EmptyState";
import { useItemProps } from "../drawer/useItem";
import { KrStatus } from "./Okr";
import type { KrRow, ObjectiveRow, MemberLine } from "./types";

type Row =
  | { key: string; parent: null; kind: "obj"; obj: ObjectiveRow }
  | { key: string; parent: null; kind: "person"; m: MemberLine }
  | { key: string; parent: string; kind: "kr"; kr: KrRow; role?: "owner" | "contributor" };

const CHIP = { obj: ["var(--unit-company-bg)", "var(--unit-company-tx)"], kr: ["var(--selected)", "var(--accent)"], init: ["var(--unit-team-bg)", "var(--unit-team-tx)"], task: ["var(--st-ns-bg)", "var(--st-ns-tx)"] } as const;
/** OBJ / KR chip in front of a tree row. */
export function Chip({ kind, label }: { kind: keyof typeof CHIP; label: string }) {
  return <span className="shrink-0 rounded-control px-2 text-xs font-bold uppercase tracking-caps" style={{ background: CHIP[kind][0], color: CHIP[kind][1] }}>{label}</span>;
}

/** "supports <company key result>", opening that key result. */
export function Supports({ obj }: { obj: ObjectiveRow }) {
  const t = useT();
  const props = useItemProps()(obj.supports ? `kr:${obj.supports.krId}` : null);
  if (!obj.supports) return null;
  return <><span className="text-sm text-fg-muted">{t("home.team.supportsLabel")}</span><span {...props} role="button" title={obj.supports.unitName} className="rounded-full bg-selected px-3 text-xs font-bold text-accent outline-none hover:underline focus-visible:ring-2 focus-visible:ring-accent">{obj.supports.title}</span></>;
}

/**
 * The team's key results as one tree, grouped two ways: OKRs (objective → key results) or Members (person → the key results they own or contribute to).
 * Read-only; key result rows open the key result drawer.
 */
/** AC39: OKRs · Members is the page's view switch (?view=), in the toolbar above the box, not a control in the box. */
export function TeamTree({ objectives, krs, teamKrIds, members, view = "okrs" }: { objectives: ObjectiveRow[]; krs: KrRow[]; teamKrIds: string[]; members: MemberLine[]; view?: "okrs" | "members" }) {
  const t = useT();
  const byId = new Map(krs.map((k) => [k.id, k]));
  const team = teamKrIds.map((id) => byId.get(id)).filter((k): k is KrRow => !!k);

  const rows: Row[] = view === "okrs"
    ? objectives.flatMap((o) => [{ key: o.id, parent: null, kind: "obj", obj: o } as Row, ...o.krIds.flatMap((id) => (byId.get(id) ? [{ key: id, parent: o.id, kind: "kr", kr: byId.get(id)! } as Row] : []))])
    : members.flatMap((m) => [{ key: m.person.id, parent: null, kind: "person", m } as Row,
      ...team.filter((k) => k.owner?.id === m.person.id || k.contributors.some((c) => c.id === m.person.id))
        .map((k) => ({ key: `${m.person.id}:${k.id}`, parent: m.person.id, kind: "kr", kr: k, role: k.owner?.id === m.person.id ? "owner" : "contributor" }) as Row)]);

  const columns: Column<Row>[] = [
    { key: "name", header: t("okr.col.name"), cell: (r) => r.kind === "obj"
      ? <span className="flex items-center gap-2 whitespace-nowrap"><Chip kind="obj" label={t("home.objective")} /><b className="text-fg">{r.obj.title}</b><Supports obj={r.obj} /></span>
      : r.kind === "person"
        ? <span className="flex items-center gap-2 whitespace-nowrap"><PersonAvatar initials={r.m.person.initials} color={r.m.person.color} size={28} /><b className="text-fg">{r.m.person.name}</b>{r.m.lead && <span className="rounded-full bg-selected px-2 text-xs font-semibold text-accent">{t("home.team.leadBadge")}</span>}<span className="text-xs text-fg-muted">{r.m.title}</span></span>
        : <span className="flex items-center gap-2 whitespace-nowrap"><Chip kind="kr" label={t("okr.kr")} /><span className="text-fg">{r.kr.title}</span>{r.role && <span className="text-xs text-fg-muted">{t(`home.tree.${r.role}`)}</span>}</span> },
    { key: "value", header: t("okr.col.value"), align: "right", cell: (r) => (r.kind === "kr" ? <span className="whitespace-nowrap text-fg-2">{r.kr.valueText}</span> : null) },
    { key: "owner", header: t("okr.col.owner"), cell: (r) => {
      const p = r.kind === "kr" ? r.kr.owner : r.kind === "obj" ? r.obj.owner : null;
      return p ? <span className="flex items-center gap-2 whitespace-nowrap"><PersonAvatar initials={p.initials} color={p.color} size={24} />{p.name}</span> : null;
    } },
    { key: "status", header: t("okr.col.status"), cell: (r) => r.kind === "kr" ? <KrStatus status={r.kr.status} override={r.kr.override} progress={r.kr.progress} />
      : r.kind === "person" && r.m.owns + r.m.contributes > 0 ? (r.m.due ? <StatusPill status="at_risk" label={t("home.team.dueN", { n: r.m.due })} /> : <StatusPill status="on_track" label={t("home.team.done")} />) : null },
    { key: "progress", header: t("okr.col.progress"), cell: (r) => (r.kind === "kr" ? <span className="flex items-center gap-2 whitespace-nowrap"><ProgressBar value={r.kr.progress} status={r.kr.status ?? "not_started"} width={96} label={t("okr.progressOf", { n: r.kr.progress })} />{r.kr.progress}%</span> : null) },
    { key: "last", header: t("okr.col.last"), cell: (r) => (r.kind === "kr" ? <span className="whitespace-nowrap text-fg-2">{r.kr.lastCheckIn ?? "—"}</span> : null) },
  ];

  const empty = view === "okrs" ? !objectives.length : !members.length;
  return (<>
    <PageToolbar><PageViewSwitch value={view} fallback="okrs" options={[{ value: "okrs", label: t("home.tree.okrs") }, { value: "members", label: t("home.tree.members") }]} /></PageToolbar>
    <ContentBox boxKey="home.team.okrs" title={t("home.team.okrs")} sub={[t(objectives.length === 1 ? "home.tree.obj1" : "home.tree.objN", { n: objectives.length }), t(team.length === 1 ? "home.tree.kr1" : "home.tree.krN", { n: team.length }), members.length === 1 ? t("home.team.person") : t("home.team.people", { n: members.length })].join(" · ")}>
      {empty ? <EmptyState title={t(view === "okrs" ? "home.team.noOkrs" : "home.tree.noMembers")} /> : (
        <DataTable<Row> key={view} label={t(view === "okrs" ? "home.tree.okrs" : "home.tree.members")} rows={rows} rowKey={(r) => r.key} columns={columns}
          tree={{ parent: (r) => r.parent, collapseLabel: t("common.collapse"), expandLabel: t("common.expand") }}
          itemKey={(r) => (r.kind === "kr" ? `kr:${r.kr.id}` : r.kind === "obj" ? `obj:${r.obj.id}` : null)} />
      )}
    </ContentBox>
  </>);
}
