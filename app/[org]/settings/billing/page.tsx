import { PageHeader, PlansView } from "@/components/betelos";
import { getCtx } from "@/lib/db/context";
import { pageInfo } from "@/lib/db/views";
import { fill } from "@/lib/domain/format";
import { plansVM } from "@/lib/db/onboarding";
import { canManageOrg } from "@/lib/domain/permissions";

export default async function Page({ params }: { params: Promise<{ org: string }> }) {
  const { org } = await params;
  const ctx = await getCtx(org);
  const t = (k: string, v?: Record<string, string | number>) => fill(ctx.t[k] ?? k, v);
  const info = await pageInfo(ctx, "settings/billing", {});
  const vm = await plansVM(ctx);
  return (
    <>
      <PageHeader kicker={`${info.module?.label ?? ""} · ${info.page?.label ?? ""}`} title={info.page?.label ?? ""} help={info.page?.help} helpLabel={t("app.help")} />
      <PlansView plans={vm.plans} current={vm.current} seats={vm.seats} canManage={canManageOrg(ctx.actor)} />
    </>
  );
}
