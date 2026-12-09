import { PageHeader, OrganizationView, OrgStrategyOverview } from "@/components/betelos";
import { getCtx } from "@/lib/db/context";
import { pageInfo } from "@/lib/db/views";
import { fill } from "@/lib/domain/format";
import { orgStrategyVM } from "@/lib/db/orgStrategy";

/** Strategy › Organization: the company strategy and every unit's strategy beneath it (matrix, cards, org chart). */
export default async function Page({ params }: { params: Promise<{ org: string }> }) {
  const { org } = await params;
  const ctx = await getCtx(org);
  const t = (k: string, v?: Record<string, string | number>) => fill(ctx.t[k] ?? k, v);
  const [vm, info] = await Promise.all([orgStrategyVM(ctx), pageInfo(ctx, "strategy/organization", {})]);
  return (
    <>
      <PageHeader kicker={`${info.module?.label ?? ""} · ${info.page?.label ?? ""}`} title={info.page?.label ?? ""} help={info.page?.help} helpLabel={t("app.help")}
        overview={{ boxKey: "org-strategy-overview", label: t("ostr.ov.label"), summary: t("ostr.ov.summary", { p: vm.units.filter((u) => u.state === "published").length, n: vm.units.length }), children: <OrgStrategyOverview vm={vm} /> }} />
      <OrganizationView vm={vm} />
    </>
  );
}
