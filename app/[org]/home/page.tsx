import { OverviewPage, ContentBox, EmptyState, AnswerTile, WeekBars, HealthDonut, UnitLines, KrList, KrDrawer, TeamHeader, ObjectiveCard, MemberRow, FeedItem, KrLine } from "@/components/betelos";
import { getCtx } from "@/lib/db/context";
import { pageInfo } from "@/lib/db/views";
import { companyHome, teamHome, meHome, homeKicker } from "@/lib/db/home";
import { fill } from "@/lib/domain/format";

const TABS = ["company", "team", "me"] as const;
const STATUSES = ["on_track", "at_risk", "off_track", "none"];

/** Home: how the company, my team and I are doing on OKRs (read-only). */
export default async function Home({ params, searchParams }: { params: Promise<{ org: string }>; searchParams: Promise<{ tab?: string; status?: string }> }) {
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
    const d = await companyHome(ctx);
    const status = STATUSES.includes(sp.status ?? "") ? sp.status : undefined;
    const slice = (key: string, value: number, tone: "on" | "risk" | "off" | "ns") => ({ key, value, tone, label: t(`okr.status.${key}`), route: `home?tab=company&status=${key}#home-krs` });
    return (
      <OverviewPage {...shell}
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
    const d = await teamHome(ctx);
    if (!d) return <OverviewPage {...shell} main={<ContentBox boxKey="home.team" title={t("home.team.okrs")}><EmptyState title={t("home.team.noUnit")} sub={t("home.team.noUnitSub")} /></ContentBox>} />;
    const byId = new Map(d.krs.map((k) => [k.id, k]));
    return (
      <OverviewPage {...shell}
        header={<TeamHeader unit={d.unit} people={d.members.map((m) => m.person)} />}
        main={<ContentBox boxKey="home.team.okrs" title={t("home.team.okrs")}>
          {d.objectives.length ? <div className="flex flex-col gap-4">{d.objectives.map((o) => <ObjectiveCard key={o.id} objective={o} krs={o.krIds.map((id) => byId.get(id)!).filter(Boolean)} />)}</div> : <EmptyState title={t("home.team.noOkrs")} />}
        </ContentBox>}
        side={<>
          <ContentBox boxKey="home.team.members" title={t("home.team.members")} sub={String(d.members.length)}>
            <div className="flex flex-col">{d.members.map((m) => <MemberRow key={m.person.id} m={m} />)}</div>
          </ContentBox>
          <ContentBox boxKey="home.team.week" title={t("home.team.week")} sub={d.feedTotal > d.feed.length ? t("home.team.latest", { n: d.feed.length, all: d.feedTotal }) : String(d.feedTotal)}>
            {d.feed.length ? <div className="flex flex-col gap-1">{d.feed.map((f) => <FeedItem key={f.id} item={f} />)}</div> : <EmptyState title={t("home.team.noFeed")} />}
          </ContentBox>
        </>}>
        <KrDrawer krs={d.krs} />
      </OverviewPage>
    );
  }

  const d = await meHome(ctx);
  return (
    <OverviewPage {...shell}
      main={<>
        <ContentBox boxKey="home.me.due" title={t("home.me.due")} sub={String(d.due.length)}>
          {d.due.length ? <div className="flex flex-col">{d.due.map((k) => <KrLine key={k.id} kr={k} />)}</div> : <EmptyState title={t("home.me.noDue")} />}
        </ContentBox>
        {d.krs.length ? <KrList boxKey="home-me-krs" title={t("home.me.krs")} krs={d.krs} lastCheckIn /> : <ContentBox boxKey="home-me-krs" title={t("home.me.krs")}><EmptyState title={t("home.me.noKrs")} /></ContentBox>}
      </>}>
      <KrDrawer krs={d.krs} />
    </OverviewPage>
  );
}
