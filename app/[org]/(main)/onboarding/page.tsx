import { PageHeader, OnboardingView } from "@/components/betelos";
import { getCtx } from "@/lib/db/context";
import { pageInfo } from "@/lib/db/views";
import { fill } from "@/lib/domain/format";
import { onboardingVM } from "@/lib/db/onboarding";

export default async function Page({ params }: { params: Promise<{ org: string }> }) {
  const { org } = await params;
  const ctx = await getCtx(org);
  const t = (k: string, v?: Record<string, string | number>) => fill(ctx.t[k] ?? k, v);
  const info = await pageInfo(ctx, "onboarding", {});
  const vm = await onboardingVM(ctx);
  return (
    <>
      <PageHeader kicker={`${info.module?.label ?? ""} · ${info.page?.label ?? ""}`} title={t("onb.title", { name: ctx.org.name })} help={info.page?.help} helpLabel={t("app.help")} />
      <OnboardingView vm={vm} />
    </>
  );
}
