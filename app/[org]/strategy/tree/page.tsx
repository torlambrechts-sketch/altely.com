import { PageHeader, OverviewStats, StrategyTree, ContextBar } from "@/components/betelos";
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
      <PageHeader kicker={`${info.module?.label ?? ""} · ${info.page?.label ?? ""}`} title={scope.isCompany ? t("tree.title", { org: ctx.org.name }) : t("tree.unitTitle", { unit: scope.unit.name })} help={info.page?.help} helpLabel={t("app.help")} 
        overview={{ boxKey: "tree-overview", label: t("tree.overview"), summary: t("tree.summary", { a: d.tiles.approved, d: d.tiles.departments, n: d.tiles.notLinked }), children: <OverviewStats items={[
          { label: t("tree.tile.units"), value: d.tiles.units, sub: t("tree.sub.units", { d: d.tiles.byType.department ?? 0, t: d.tiles.byType.team ?? 0, c: d.tiles.byType.company ?? 0 }) },
          { label: t("tree.tile.approved"), value: `${d.tiles.approved} / ${d.tiles.departments}`, sub: d.tiles.pending.map((x) => t(`tree.sub.${x.status}`, { name: x.name })).join(" · ") },
          { label: t("tree.tile.coverage"), value: `${d.tiles.parts.written} / ${d.tiles.parts.total}`, sub: t("tree.sub.coverage") },
          { label: t("tree.tile.notLinked"), value: d.tiles.notLinked, sub: d.tiles.notLinkedUnits.join(" · "), tone: d.tiles.notLinked ? "off" : undefined },
        ]} /> }} />
      {bar && <ContextBar {...bar} />}
      <StrategyTree d={d} />
    </>
  );
}
