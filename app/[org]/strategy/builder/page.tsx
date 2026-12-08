import { PageHeader, OverviewStats, BuilderViews } from "@/components/betelos";
import { getCtx } from "@/lib/db/context";
import { pageInfo } from "@/lib/db/views";
import { builderDataVM } from "@/lib/db/builder";
import { fill } from "@/lib/domain/format";

/** Strategy › Builder: eleven builder views to write and edit the strategy directly (cards → view), and the strategy checks. */
export default async function Builder({ params }: { params: Promise<{ org: string }> }) {
  const { org } = await params;
  const ctx = await getCtx(org);
  const t = (k: string, v?: Record<string, string | number>) => fill(ctx.t[k] ?? k, v);
  const [d, info] = await Promise.all([builderDataVM(ctx), pageInfo(ctx, "strategy/builder", {})]);
  return (
    <>
      <PageHeader kicker={`${info.module?.label ?? ""} · ${info.page?.label ?? ""}`} title={t("builder.title")} help={info.page?.help} helpLabel={t("app.help")}
        overview={{ boxKey: "builder-overview", label: t("builder.overview"), summary: t("builder.summary", { s: d.score, n: d.checks.filter((c) => !c.ok).length }), children: <OverviewStats items={[{ label: t("builder.score"), value: `${d.score} %` }, { label: t("builder.passing"), value: d.checks.filter((c) => c.ok).length }, { label: t("builder.toImprove"), value: d.checks.filter((c) => !c.ok).length }]} /> }} />
      <BuilderViews d={d} />
    </>
  );
}
