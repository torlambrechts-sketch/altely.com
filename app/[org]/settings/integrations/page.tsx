import { PageHeader, ContentBox, IntegrationCard, DataSourcesView } from "@/components/betelos";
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
        <IntegrationCard id="microsoft365" name={t("int.m365")} body={t("int.m365Body")} missing={s.microsoft365.configured ? null : t("int.m365Missing")}
          ready={s.microsoft365.configured} stateLabel={t(s.microsoft365.configured ? "int.ready" : "int.notConnected")} />
      </ContentBox>
      <DataSourcesView sources={ds.sources} kpis={ds.kpis} canManage={canManageOrg(ctx.actor)} />
    </>
  );
}
