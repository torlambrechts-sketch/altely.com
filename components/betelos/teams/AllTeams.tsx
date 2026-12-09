"use client";
import { useRouter, useSearchParams, usePathname } from "next/navigation";
import { PageHeader } from "../PageHeader";
import { ContentBox } from "../ContentBox";
import { DataTable, type Column } from "../DataTable";
import { ViewSwitch } from "../ViewSwitch";
import { StatusPill } from "../StatusPill";
import { PersonAvatar } from "../PersonAvatar";
import { OverviewStats } from "../overview/OverviewBox";
import { useApp, useT } from "../Strings";
import type { AllTeamsVM } from "@/lib/db/teams";
import { cn } from "../cn";

const signed = (n: number | null) => (n === null ? "—" : n > 0 ? `+${n}` : String(n));
type Team = AllTeamsVM["teams"][number];
type CovRow = { id: string; name: string; status?: string; objective: boolean; roles: Record<string, "owner" | "helps" | null>; state?: string };

/** Teams › All teams (mockups WT02, WT01): the list of static and dynamic teams, or coverage of company key results by teams. */
export function AllTeams({ vm, kicker, help }: { vm: AllTeamsVM; kicker: string; help: string | null }) {
  const t = useT();
  const { slug } = useApp();
  const router = useRouter();
  const path = usePathname();
  const params = useSearchParams();
  const view = params.get("view") === "coverage" ? "coverage" : "list";
  const setView = (v: string) => router.replace(v === "list" ? path : `${path}?view=${v}`, { scroll: false });
  const s = vm.summary;
  const who = (id: string | null) => {
    const p = id ? vm.people[id] : null;
    return p ? <span className="flex items-center gap-2"><PersonAvatar initials={p.initials} color={p.color} size={24} /><span className="truncate">{p.name}</span></span> : <span className="text-mut">—</span>;
  };
  const cols: Column<Team>[] = [
    { key: "name", header: t("tm.col.team"), sort: (r) => r.name, cell: (r) => <span className="flex flex-col"><b className="font-semibold">{r.name}</b><span className="text-[13px] text-t2">{r.kind === "dynamic" ? t("tm.sponsorBy", { who: vm.people[r.sponsorId ?? ""]?.name ?? "—" }) : `${t(`unitType.${r.type}`)}${r.parent ? ` · ${r.parent}` : ""}`}</span></span> },
    { key: "kind", header: t("tm.col.kind"), width: "110px", sort: (r) => r.kind, cell: (r) => <StatusPill status={r.kind === "dynamic" ? "invited" : "inactive"} label={t(`tm.kind.${r.kind}`)} /> },
    { key: "lead", header: t("sx.col.lead"), width: "170px", sort: (r) => vm.people[r.leadId ?? ""]?.name ?? "", cell: (r) => who(r.leadId) },
    { key: "members", header: t("sx.col.members"), width: "90px", align: "right", sort: (r) => r.members.length, cell: (r) => r.members.length },
    { key: "company", header: t("tm.col.company"), width: "140px", sort: (r) => r.own * 10 + r.helps, cell: (r) => t("tm.ownHelp", { o: r.own, h: r.helps }) },
    { key: "krs", header: t("tm.col.teamKrs"), width: "100px", align: "right", sort: (r) => r.teamKrs, cell: (r) => r.teamKrs },
    { key: "conf", header: t("sx.col.confidence"), width: "110px", align: "right", sort: (r) => r.confidence ?? -999, cell: (r) => <b>{signed(r.confidence)}</b> },
    { key: "kept", header: t("tm.col.kept"), width: "110px", align: "right", sort: (r) => r.kept ?? -1, cell: (r) => (r.kept === null ? "—" : `${r.kept} %`) },
    { key: "life", header: t("tm.col.rhythm"), width: "170px", cell: (r) => r.kind === "dynamic" ? <span className="flex flex-col text-[13px]"><b className="font-semibold">{t(`tm.stage.${r.stage ?? "proposed"}`)}</b><span className="text-t2">{r.endsOn ? t("tm.endsIn", { d: r.life.daysLeft ?? 0 }) : ""}</span></span> : <span className="text-[13px] text-t2">{t("tm.alwaysOn")}</span> },
  ];
  // Coverage: company objectives with their key results as rows, teams as columns.
  const rows: CovRow[] = vm.coverage.flatMap((o) => [{ id: `o:${o.id}`, name: o.name, objective: true, roles: {} }, ...o.krs.map((k) => ({ id: k.id, name: k.name, status: k.status, objective: false, roles: k.roles, state: k.state }))]);
  const stateTone: Record<string, "on_track" | "at_risk" | "off_track" | "invited"> = { owned: "on_track", shared: "invited", helpers: "at_risk", none: "off_track" };
  const covCols: Column<CovRow>[] = [
    { key: "kr", header: t("sx.col.kr"), width: "280px", cell: (r) => (r.objective ? <b className="text-[13px] font-extrabold uppercase tracking-[.05em] text-navy">{r.name}</b> : <span className="font-semibold">{r.name}</span>) },
    { key: "state", header: t("tm.col.coverage"), width: "130px", cell: (r) => (r.state ? <StatusPill status={stateTone[r.state]!} label={t(`tm.cov.${r.state}`)} dot /> : null) },
    ...vm.columns.map((c): Column<CovRow> => ({ key: c.id, header: c.name, align: "center", cell: (r) => {
      const role = r.roles[c.id];
      return role ? <span className={cn("inline-block rounded-btn px-2 py-1 text-[12.5px] font-bold", role === "owner" ? "bg-navy text-white" : "bg-sel text-navy")}>{t(`tm.role.${role}`)}</span> : null;
    } })),
  ];
  return (
    <div data-view="all-teams">
      <PageHeader kicker={kicker} title={t("tm.allTeams")} help={help} helpLabel={t("app.help")}
        overview={{ boxKey: "tm-all", label: t("tm.atGlance"), double: false, summary: t("tm.allSummary", { s: s.static, d: s.dynamic, o: s.owned, n: s.total }), children: (
          <OverviewStats items={[
            { value: s.static, label: t("tm.staticTeams"), sub: t("tm.staticSub") },
            { value: s.dynamic, label: t("tm.dynamicTeams"), sub: t("tm.dynamicSub") },
            { value: `${s.owned} / ${s.total}`, label: t("tm.krsOwned"), tone: "ok" },
            { value: s.shared, label: t("tm.cov.shared"), tone: s.shared ? "risk" : undefined },
            { value: s.helpers + s.none, label: t("tm.noOwner"), tone: s.helpers + s.none ? "off" : undefined },
          ]} />
        ) }} />
      <ContentBox boxKey="tm-all-box" title={view === "list" ? t("tm.teams") : t("tm.coverage")} sub={view === "list" ? t("tm.teamsSub", { n: vm.teams.length }) : t("tm.coverageSub")}
        actions={<ViewSwitch label={t("tm.views")} options={[{ value: "list", label: t("tm.view.list") }, { value: "coverage", label: t("tm.view.coverage") }]} value={view} onChange={setView} />}>
        {view === "list"
          ? <DataTable label={t("tm.teams")} columns={cols} rows={[...vm.teams].sort((a, b) => (a.kind === b.kind ? 0 : a.kind === "dynamic" ? -1 : 1))} rowKey={(r) => r.id} onRowClick={(r) => router.push(`/${slug}/s/teams/${r.id}`)} />
          : <div className="overflow-x-auto" data-testid="coverage"><div style={{ minWidth: 420 + vm.columns.length * 112 }}><DataTable label={t("tm.coverage")} columns={covCols} rows={rows} rowKey={(r) => r.id} itemKey={(r) => (r.objective ? `objective:${r.id.slice(2)}` : `key_result:${r.id}`)} /></div></div>}
      </ContentBox>
    </div>
  );
}
