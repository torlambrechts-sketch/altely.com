import { PageHeader, ContentBox, StrategyChip, DataSourcesView } from "@/components/betelos";
import { dataSourcesVM } from "@/lib/db/notifications";
import { canManageOrg } from "@/lib/domain/permissions";
import { getCtx } from "@/lib/db/context";
import { pageInfo } from "@/lib/db/views";
import { fill } from "@/lib/domain/format";
import { integrationStatus } from "@/lib/db/integrations";

export default async function Integrations({ params }: { params: Promise<{ org: string }> }) {
  const { org } = await params;
  const ctx = await getCtx(org);
  const t = (k: string, v?: Record<string, string | number>) => fill(ctx.t[k] ?? k, v);
  const info = await pageInfo(ctx, "settings/integrations", {});
  const s = integrationStatus();
  const ds = await dataSourcesVM(ctx);
  return (
    <>
      <PageHeader kicker={`${info.module?.label ?? ""} · ${info.page?.label ?? ""}`} title={info.page?.label ?? ""} help={info.page?.help} helpLabel={t("app.help")} />
      <ContentBox boxKey="integrations" title={t("int.box")}>
        <article data-integration="microsoft365" className="flex items-start justify-between gap-6 rounded-box border border-bd p-4">
          <div className="flex flex-col gap-1">
            <b className="text-[16px] text-ink">{t("int.m365")}</b>
            <p className="m-0 max-w-[720px] text-[14.5px] text-t2">{t("int.m365Body")}</p>
            {!s.microsoft365.configured && <p className="m-0 text-[14px] text-mut">{t("int.m365Missing")}</p>}
          </div>
          <StrategyChip kind={s.microsoft365.configured ? "approved" : "none"} label={t(s.microsoft365.configured ? "int.ready" : "int.notConnected")} />
        </article>
      </ContentBox>
      <DataSourcesView sources={ds.sources} kpis={ds.kpis} canManage={canManageOrg(ctx.actor)} />
    </>
  );
}
