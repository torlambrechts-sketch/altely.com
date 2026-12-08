import { PageHeader } from "@/components/betelos";
import { LabPlanner } from "@/components/betelos/lab/LabPlanner";
import { getCtx } from "@/lib/db/context";
import { pageInfo } from "@/lib/db/views";
import { plannerVM } from "@/lib/db/planner";
import { fill } from "@/lib/domain/format";

/** Lab › Planner (experimental): one standard view to see, edit, compare and plan the whole strategy. */
export default async function Page({ params }: { params: Promise<{ org: string }> }) {
  const { org } = await params;
  const ctx = await getCtx(org);
  const t = (k: string, v?: Record<string, string | number>) => fill(ctx.t[k] ?? k, v);
  const [d, info] = await Promise.all([plannerVM(ctx), pageInfo(ctx, "lab/planner", {})]);
  return (
    <>
      <PageHeader kicker={`${info.module?.label ?? ""} · ${info.page?.label ?? ""}`} title={t("lab.title")} help={info.page?.help} helpLabel={t("app.help")} />
      <LabPlanner d={d} />
    </>
  );
}
