import { getCtx } from "@/lib/db/context";
import { homeData, pageInfo } from "@/lib/db/views";
import { myDashboardVM, unitDashboardVM } from "@/lib/db/homeDash";
import { MyDashboard } from "@/components/betelos/home/MyDashboard";
import { UnitDashboard } from "@/components/betelos/home/UnitDashboard";
import type { HomeView } from "@/lib/domain/units";
import { fill } from "@/lib/domain/format";

const VIEWS = ["team", "department", "organization"] as const;

export default async function Home({ params, searchParams }: { params: Promise<{ org: string }>; searchParams: Promise<{ tab?: string; unit?: string }> }) {
  const { org } = await params;
  const sp = await searchParams;
  const ctx = await getCtx(org);
  const t = (k: string, v?: Record<string, string | number>) => fill(ctx.t[k] ?? k, v);
  // /home is My dashboard; ?tab= picks the team, department or organization dashboard.
  const view = (VIEWS as readonly string[]).includes(sp.tab ?? "") ? (sp.tab as Exclude<HomeView, "my">) : null;
  if (!view) {
    const [vm, info] = await Promise.all([myDashboardVM(ctx), pageInfo(ctx, "home", {})]);
    return <MyDashboard vm={vm} help={info.page?.help ?? null} firstName={ctx.me.name.split(" ")[0] ?? ctx.me.name} />;
  }
  const [d, info] = await Promise.all([homeData(ctx, view, sp.unit), pageInfo(ctx, "home", { tab: view })]);
  const vm = await unitDashboardVM(ctx, view, d.unit?.id ?? "", d.branchPeople.map((p) => p.id));
  return <UnitDashboard vm={vm} kicker={`${t("home.kicker")} · ${info.page?.label ?? ""}`} help={info.page?.help ?? null} choices={d.choices} />;
}
