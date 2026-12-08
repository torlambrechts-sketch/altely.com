import { PageHeader, PortfolioView, PortfolioOverview } from "@/components/betelos";
import { getCtx } from "@/lib/db/context";
import { pageInfo } from "@/lib/db/views";
import { fill } from "@/lib/domain/format";
import { portfolioVM } from "@/lib/db/portfolio";

export default async function Page({ params, searchParams }: { params: Promise<{ org: string }>; searchParams: Promise<{ proposed?: string }> }) {
  const [{ org }, sp] = await Promise.all([params, searchParams]);
  const ctx = await getCtx(org);
  const t = (k: string, v?: Record<string, string | number>) => fill(ctx.t[k] ?? k, v);
  const info = await pageInfo(ctx, "work/portfolio", {});
  const include = sp.proposed !== "out";
  const vm = await portfolioVM(ctx, include);
  return (
    <>
      <PageHeader kicker={`${info.module?.label ?? ""} · ${info.page?.label ?? ""}`} title={info.page?.label ?? ""} help={info.page?.help} helpLabel={t("app.help")}
        overview={{ boxKey: "portfolio-overview", label: t("pf.ov.label"), summary: t("pf.ov.summary", { n: vm.items.length, g: vm.items.filter((w) => w.gate).length }), children: <PortfolioOverview vm={vm} /> }} />
      <PortfolioView vm={vm} includeProposed={include} />
    </>
  );
}
