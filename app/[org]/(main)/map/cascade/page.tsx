import { PageHeader, MapCascade } from "@/components/betelos";
import { getCtx } from "@/lib/db/context";
import { pageInfo } from "@/lib/db/views";
import { mapVM } from "@/lib/db/map";
import { getCompanyFoundation, ambitionLine } from "@/lib/db/strategy";
import { fill } from "@/lib/domain/format";

export default async function Page({ params }: { params: Promise<{ org: string }> }) {
  const { org } = await params;
  const ctx = await getCtx(org);
  const t = (k: string, v?: Record<string, string | number>) => fill(ctx.t[k] ?? k, v);
  const [d, info, f] = await Promise.all([mapVM(ctx), pageInfo(ctx, "map/cascade", {}), getCompanyFoundation(ctx)]);
  return (
    <>
      <PageHeader kicker={`${info.module?.label ?? ""} · ${info.page?.label ?? ""}`} title={t("map.title.cascade")} help={info.page?.help} helpLabel={t("app.help")} />
      <MapCascade d={d} ambition={f ? await ambitionLine(ctx, f) : null} />
    </>
  );
}
