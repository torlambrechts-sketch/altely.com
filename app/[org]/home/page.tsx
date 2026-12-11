import { WaitingList, CheckInAll, OverviewPage, ContentBox, EmptyState, AnswerTile, WeekBars, HealthDonut, UnitLines, KrList, KrDrawer, KrLine, PeriodPicker, ClosedNote } from "@/components/betelos";
import { getCtx } from "@/lib/db/context";
import { pageInfo } from "@/lib/db/views";
import { companyHome, myTeamTarget, meHome, homeKicker } from "@/lib/db/home";
import { redirect } from "next/navigation";
import { myHealthDue } from "@/lib/db/healthCore";
import { fill } from "@/lib/domain/format";

const TABS = ["company", "team", "me"] as const;
const STATUSES = ["on_track", "at_risk", "off_track", "none"];

/** Home: how the company, my team and I are doing on OKRs (read-only). */
export default async function Home({ params, searchParams }: { params: Promise<{ org: string }>; searchParams: Promise<{ tab?: string; status?: string; team?: string; period?: string; view?: string; open?: string }> }) {
  const { org } = await params;
  const sp = await searchParams;
  const tab = TABS.includes(sp.tab as (typeof TABS)[number]) ? sp.tab! : "company";
  const ctx = await getCtx(org);
  const t = (k: string, v?: Record<string, string | number>) => fill(ctx.t[k] ?? k, v);
  const info = await pageInfo(ctx, "home", { tab });
  const active = info.item?.kind === "tab" ? info.item : null;
  const shell = { kicker: homeKicker(ctx), title: active?.label ?? info.page?.label ?? "", help: info.page?.help, helpLabel: t("app.help") };

  if (tab === "company") {
    const d = await companyHome(ctx, sp.period);
    const status = STATUSES.includes(sp.status ?? "") ? sp.status : undefined;
    const slice = (key: string, value: number, tone: "on" | "risk" | "off" | "ns") => ({ key, value, tone, label: t(`okr.status.${key}`), route: `home?tab=company&status=${key}#home-krs` });
    return (
      <OverviewPage {...shell} countdown={d.period?.countdown} actions={<PeriodPicker period={d.period} />} header={d.period?.open === false ? <ClosedNote period={d.period} /> : undefined}
        tiles={d.tiles.map((x) => <AnswerTile key={x.id} tile={x} />)}
        main={<>
          <ContentBox boxKey="home.confidence" title={t("home.companyConfidence")} sub={t("home.confidenceSubAxis")}>
            <WeekBars label={t("home.companyConfidence")} points={d.series} />
          </ContentBox>
          <ContentBox boxKey="home.teams" title={t("home.teams")}><UnitLines units={d.lines} /></ContentBox>
          <KrList boxKey="home-krs" title={t("home.allKrs")} krs={d.krs} status={status} />
        </>}
        side={<>
          <ContentBox boxKey="home.health" title={t("home.health")}>
            <HealthDonut label={t("home.health")} total={t("home.healthTotal")} slices={[slice("on_track", d.health.on, "on"), slice("at_risk", d.health.risk, "risk"), slice("off_track", d.health.off, "off"), slice("none", d.health.none, "ns")]} />
          </ContentBox>
        </>}>
        <KrDrawer krs={d.krs} />
      </OverviewPage>
    );
  }

  if (tab === "team") {
    // AC70: My team is the team page of my team (one page, not a copy); with several teams, the page offers a picker.
    // Links that name a team (?team=, e.g. from Alignment or the map) open that team's page; open side windows and the period carry over.
    const target = await myTeamTarget(ctx, sp.team);
    if (target) redirect(`/${org}/teams?${new URLSearchParams({ tab: "overview", unit: target, ...(sp.open ? { open: sp.open } : {}), ...(sp.period ? { period: sp.period } : {}) })}`);
    return <OverviewPage {...shell} main={<ContentBox boxKey="home.team" title={t("home.team.okrs")}><EmptyState title={t("home.team.noUnit")} sub={t("home.team.noUnitSub")} /></ContentBox>} />;
  }

  const d = await meHome(ctx, sp.period);
  return (
    <OverviewPage {...shell} countdown={d.period?.countdown} actions={<><PeriodPicker period={d.period} /><CheckInAll krs={d.due} health={await myHealthDue(ctx)} /></>} header={d.period?.open === false ? <ClosedNote period={d.period} /> : undefined}
      main={<>
        <ContentBox boxKey="home.me.due" title={t("home.me.due")} sub={String(d.due.length)}>
          {d.due.length ? <div className="flex flex-col">{d.due.map((k) => <KrLine key={k.id} kr={k} />)}</div> : <EmptyState title={t("home.me.noDue")} />}
        </ContentBox>
        <WaitingList boxKey="home.me.waiting" title={t("waiting.title")} items={d.waiting} empty={t("waiting.empty")} />
        {d.mine.length ? <KrList boxKey="home-me-krs" title={t("home.me.krs")} krs={d.mine} lastCheckIn /> : <ContentBox boxKey="home-me-krs" title={t("home.me.krs")}><EmptyState title={t("home.me.noKrs")} /></ContentBox>}
        <WaitingList boxKey="home.me.following" title={t("following.title")} items={d.following} empty={t("following.empty")} />
      </>}>
      <KrDrawer krs={d.krs} />
    </OverviewPage>
  );
}
