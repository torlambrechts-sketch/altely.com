import { PageHeader, FrameworksView } from "@/components/betelos";
import { getCtx } from "@/lib/db/context";
import { pageInfo } from "@/lib/db/views";
import { frameworksVM } from "@/lib/db/map";
import { canEditStrategy } from "@/lib/domain/permissions";
import { fill } from "@/lib/domain/format";

export default async function Frameworks({ params }: { params: Promise<{ org: string }> }) {
  const { org } = await params;
  const ctx = await getCtx(org);
  const t = (k: string, v?: Record<string, string | number>) => fill(ctx.t[k] ?? k, v);
  const [d, info] = await Promise.all([frameworksVM(ctx), pageInfo(ctx, "settings/frameworks", {})]);
  return (
    <>
      <PageHeader kicker={`${info.module?.label ?? ""} · ${info.page?.label ?? ""}`} title={ctx.org.name} help={info.page?.help} helpLabel={t("app.help")} />
      <FrameworksView packs={d.packs} current={d.current} canEdit={canEditStrategy(ctx.actor)} />
    </>
  );
}
