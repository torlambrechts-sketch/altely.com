import { redirect } from "next/navigation";
import { PageHeader, ContentBox, StatTiles, UnitsList, PeopleList, UnitPicker, FiveAnswers, DashboardTabs } from "@/components/betelos";
import { dashboardData } from "@/lib/db/people";
import { fiveAnswersVM } from "@/lib/db/people";
import { strategyUnit } from "@/lib/domain/department";
import { getCtx } from "@/lib/db/context";
import { homeData, pageInfo } from "@/lib/db/views";
import type { HomeView } from "@/lib/domain/units";
import { fill } from "@/lib/domain/format";

const VIEWS: HomeView[] = ["my", "team", "department", "organization"];

export default async function Home({ params, searchParams }: { params: Promise<{ org: string }>; searchParams: Promise<{ view?: string; unit?: string }> }) {
  const { org } = await params;
  const sp = await searchParams;
  const ctx = await getCtx(org);
  const t = (k: string, v?: Record<string, string | number>) => fill(ctx.t[k] ?? k, v);
  const leads = ctx.actor.isAdmin || ctx.actor.leadOf.length > 0;
  const view: HomeView = VIEWS.includes(sp.view as HomeView) ? (sp.view as HomeView) : leads ? "organization" : "my";
  if (sp.view !== view) redirect(`/${org}/home?${new URLSearchParams({ ...(sp.unit ? { unit: sp.unit } : {}), view })}`);
  const d = await homeData(ctx, view, sp.unit);
  const info = await pageInfo(ctx, "home", { view });
  const title = view === "my" ? ctx.me.name : d.unit?.name ?? "";
  const lead = d.unit ? d.people.find((p) => p.id === d.unit!.leadId) : null;
  const dept = d.unit ? strategyUnit(d.units, d.unit.id) : null;
  const [five, dash] = await Promise.all([fiveAnswersVM(ctx, view, dept?.id ?? null), dashboardData(ctx, view, dept?.id ?? null, d.branchPeople.map((p) => p.id))]);

  return (
    <div data-view={view}>
      <PageHeader
        kicker={`${t("home.kicker")} · ${info.page?.label ?? ""}`}
        title={title}
        help={info.page?.help}
        helpLabel={t("app.help")}
        actions={d.choices.length > 1 ? <UnitPicker label={info.page?.label ?? ""} options={d.choices} value={d.unit?.id ?? ""} /> : null}
      />
      <FiveAnswers d={five} boxKey={`home-${view}-five`} title={t("five.title", { unit: title })} />
      {d.unit && (
        <ContentBox navy boxKey={`home-${view}-overview`} title={d.unit.name} sub={t(`unitType.${d.unit.type}`)}>
          <StatTiles items={[
            { label: t("home.stat.people"), value: d.unit.headcount.toLocaleString("en") },
            { label: t("home.stat.units"), value: d.branch.length },
            { label: t("home.stat.members"), value: d.branchPeople.length },
            { label: t("home.stat.lead"), value: lead?.name ?? "—" },
          ]} />
        </ContentBox>
      )}
      <DashboardTabs data={dash}
        overview={<UnitsList boxKey={`home-${view}-units`} title={t("home.subUnits")} units={d.branch} parents={d.parents} />}
        peopleList={<PeopleList boxKey={`home-${view}-people`} title={t("home.people")} people={d.branchPeople} units={d.unitOptions} roles={d.roleOptions} now={Date.now()} />} />
    </div>
  );
}
