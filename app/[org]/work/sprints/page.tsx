import { PageHeader, SprintsView, SprintsOverview } from "@/components/betelos";
import { getCtx } from "@/lib/db/context";
import { pageInfo } from "@/lib/db/views";
import { fill } from "@/lib/domain/format";
import { sprintsVM } from "@/lib/db/work";

export default async function Page({ params }: { params: Promise<{ org: string }> }) {
  const { org } = await params;
  const ctx = await getCtx(org);
  const t = (k: string, v?: Record<string, string | number>) => fill(ctx.t[k] ?? k, v);
  const [d, info] = await Promise.all([sprintsVM(ctx), pageInfo(ctx, "work/sprints", {})]);
  const n = (s: string) => d.sprints.filter((x) => x.status === s).length;
  return (
    <>
      <PageHeader kicker={`${info.module?.label ?? ""} · ${info.page?.label ?? ""}`} title={info.page?.label ?? ""} help={info.page?.help} helpLabel={t("app.help")}
        overview={{ boxKey: "sprints-overview", label: t("sp.ov.label"), summary: t("sp.ov.summary", { a: n("active"), p: n("planned") }), children: <SprintsOverview d={d} /> }} />
      <SprintsView d={d} />
    </>
  );
}
