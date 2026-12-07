import { PageHeader, OverviewBox, OverviewControls, StatTiles, StrategyTree, ContextBar } from "@/components/betelos";
import { getCtx } from "@/lib/db/context";
import { pageInfo } from "@/lib/db/views";
import { unitScope, contextBar } from "@/lib/db/scope";
import { treeVM } from "@/lib/db/treeView";
import { fill } from "@/lib/domain/format";

export default async function Tree({ params, searchParams }: { params: Promise<{ org: string }>; searchParams: Promise<{ unit?: string }> }) {
  const { org } = await params;
  const ctx = await getCtx(org);
  const t = (k: string, v?: Record<string, string | number>) => fill(ctx.t[k] ?? k, v);
  const scope = await unitScope(ctx, (await searchParams).unit);
  const [d, info, bar] = await Promise.all([treeVM(ctx, scope.unit.id), pageInfo(ctx, "strategy/tree", {}), contextBar(ctx, org, scope, "strategy/tree")]);
  return (
    <>
      <PageHeader kicker={`${info.module?.label ?? ""} · ${info.page?.label ?? ""}`} title={scope.isCompany ? t("tree.title", { org: ctx.org.name }) : t("tree.unitTitle", { unit: scope.unit.name })} help={info.page?.help} helpLabel={t("app.help")} actions={<OverviewControls boxKey="tree-overview" summary="" more={false} />} />
      {bar && <ContextBar {...bar} />}
      <OverviewBox boxKey="tree-overview" label={t("tree.overview")}>
        <StatTiles items={[
          { label: t("tree.tile.units"), value: d.tiles.units },
          { label: t("tree.tile.approved"), value: `${d.tiles.approved} / ${d.tiles.departments}` },
          { label: t("tree.tile.coverage"), value: `${d.tiles.coverage} %` },
          { label: t("tree.tile.notLinked"), value: d.tiles.notLinked },
        ]} />
      </OverviewBox>
      <StrategyTree d={d} />
    </>
  );
}
