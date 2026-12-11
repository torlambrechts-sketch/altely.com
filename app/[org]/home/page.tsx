import { NudgeButton, LinkButton, WaitingList, CheckInAll, TeamCheckInButton, OverviewPage, UnitPicker, ContentBox, EmptyState, AnswerTile, WeekBars, HealthDonut, UnitLines, KrList, KrDrawer, TeamHeader, TeamTree, AsksToUs, NewObjectiveButton, ObjectiveDrawer, FeedItem, KrLine, PeriodPicker, ClosedNote, HealthPanel } from "@/components/betelos";
import { getCtx } from "@/lib/db/context";
import { pageInfo } from "@/lib/db/views";
import { companyHome, teamHome, meHome, homeKicker } from "@/lib/db/home";
import { healthPanel } from "@/lib/db/health";
import { myHealthDue } from "@/lib/db/healthCore";
import { fill } from "@/lib/domain/format";

const TABS = ["company", "team", "me"] as const;
const STATUSES = ["on_track", "at_risk", "off_track", "none"];

/** Home: how the company, my team and I are doing on OKRs (read-only). */
export default async function Home({ params, searchParams }: { params: Promise<{ org: string }>; searchParams: Promise<{ tab?: string; status?: string; team?: string; period?: string; view?: string }> }) {
  const { org } = await params;
  const sp = await searchParams;
  const tab = TABS.includes(sp.tab as (typeof TABS)[number]) ? sp.tab! : "company";
  const ctx = await getCtx(org);
  const t = (k: string, v?: Record<string, string | number>) => fill(ctx.t[k] ?? k, v);
  const info = await pageInfo(ctx, "home", { tab });
  const tabs = (info.page?.children ?? []).filter((c) => c.kind === "tab").map((c) => ({ id: c.id, label: c.label, route: c.route }));
  const active = info.item?.kind === "tab" ? info.item : null;
  const shell = { kicker: homeKicker(ctx), title: active?.label ?? info.page?.label ?? "", help: info.page?.help, helpLabel: t("app.help"), tabs, activeTab: active?.id ?? null };

  if (tab === "company") {
    const d = await companyHome(ctx, sp.period);
    const status = STATUSES.includes(sp.status ?? "") ? sp.status : undefined;
    const slice = (key: string, value: number, tone: "on" | "risk" | "off" | "ns") => ({ key, value, tone, label: t(`okr.status.${key}`), route: `home?tab=company&status=${key}#home-krs` });
    return (
      <OverviewPage {...shell} actions={<PeriodPicker period={d.period} />} header={d.period?.open === false ? <ClosedNote period={d.period} /> : undefined}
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
    const d = await teamHome(ctx, sp.team, sp.period);
    if (!d) return <OverviewPage {...shell} main={<ContentBox boxKey="home.team" title={t("home.team.okrs")}><EmptyState title={t("home.team.noUnit")} sub={t("home.team.noUnitSub")} /></ContentBox>} />;
    return (
      <OverviewPage {...shell}
        actions={<><PeriodPicker period={d.period} />{d.teams.length > 1 && <UnitPicker label={t("home.team.pick")} options={d.teams.map((u) => ({ value: u.id, label: u.name }))} value={d.unit.id} param="team" />}<TeamCheckInButton krs={d.krs.filter((k) => d.teamKrIds.includes(k.id))} /><LinkButton href={`/${org}/execution?tab=session&team=${d.unit.id}`}>{t("session.start")}</LinkButton><NewObjectiveButton options={d.edit} defaultUnitId={d.unit.id} /></>}
        header={<><ClosedNote period={d.period} /><TeamHeader unit={d.unit} people={d.members.map((m) => m.person)} /></>}
        main={<>
          <TeamTree objectives={d.objectives} krs={d.krs} teamKrIds={d.teamKrIds} members={d.members} view={sp.view === "members" ? "members" : "okrs"} />
          <AsksToUs asks={d.asks} />
          <HealthPanel {...await healthPanel(ctx, d.unit.id)} />
          <ContentBox boxKey="home.team.week" title={t("home.team.week")} actions={d.canNudge ? <NudgeButton unitId={d.unit.id} /> : undefined} sub={[d.completion.total ? t("home.team.completion", { done: d.completion.done, total: d.completion.total }) : "", d.feedTotal > d.feed.length ? t("home.team.latest", { n: d.feed.length, all: d.feedTotal }) : ""].filter(Boolean).join(" · ")}>
            {d.feed.length ? <div className="grid grid-cols-2 gap-x-6">{d.feed.map((f) => <FeedItem key={f.id} item={f} />)}</div> : <EmptyState title={t("home.team.noFeed")} />}
          </ContentBox>
        </>}>
        <KrDrawer krs={d.krs} />
        <ObjectiveDrawer objectives={d.objectives} krs={d.krs} options={d.edit} />
      </OverviewPage>
    );
  }

  const d = await meHome(ctx, sp.period);
  return (
    <OverviewPage {...shell} actions={<><PeriodPicker period={d.period} /><CheckInAll krs={d.due} health={await myHealthDue(ctx)} /></>} header={d.period?.open === false ? <ClosedNote period={d.period} /> : undefined}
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
