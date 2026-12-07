import { PageHeader, OverviewBox, OverviewControls, StatTiles, BuilderView } from "@/components/betelos";
import { getCtx } from "@/lib/db/context";
import { pageInfo } from "@/lib/db/views";
import { builderVM } from "@/lib/db/map";
import { fill } from "@/lib/domain/format";

export default async function Builder({ params }: { params: Promise<{ org: string }> }) {
  const { org } = await params;
  const ctx = await getCtx(org);
  const t = (k: string, v?: Record<string, string | number>) => fill(ctx.t[k] ?? k, v);
  const [d, info] = await Promise.all([builderVM(ctx), pageInfo(ctx, "strategy/builder", {})]);
  return (
    <>
      <PageHeader kicker={`${info.module?.label ?? ""} · ${info.page?.label ?? ""}`} title={t("builder.title")} help={info.page?.help} helpLabel={t("app.help")} actions={<OverviewControls boxKey="builder-overview" summary="" more={false} />} />
      <OverviewBox boxKey="builder-overview" label={t("builder.overview")}>
        <StatTiles items={[{ label: t("builder.score"), value: `${d.score} %` }, { label: t("builder.passing"), value: d.checks.filter((c) => c.ok).length }, { label: t("builder.toImprove"), value: d.checks.filter((c) => !c.ok).length }]} />
      </OverviewBox>
      <BuilderView checks={d.checks} />
    </>
  );
}
