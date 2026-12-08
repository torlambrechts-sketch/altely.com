import { PageHeader, OverviewStats } from "@/components/betelos";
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
  const late = d.tasks.filter((x) => x.status !== "done" && x.due && x.due < d.today).length;
  return (
    <>
      <PageHeader kicker={`${info.module?.label ?? ""} · ${info.page?.label ?? ""}`} title={t("lab.title")} help={info.page?.help} helpLabel={t("app.help")}
        overview={{ boxKey: "lab-overview", label: t("lab.ov.label"), summary: t("lab.ov.summary", { o: d.objectives.length, i: d.initiatives.length, t: d.tasks.length }),
          children: <OverviewStats items={[
            { label: t("lab.ov.objectives"), value: d.objectives.length }, { label: t("lab.ov.initiatives"), value: d.initiatives.length },
            { label: t("lab.ov.tasks"), value: d.tasks.length }, { label: t("lab.ov.late"), value: late, tone: late ? "risk" : undefined }, { label: t("lab.ov.links"), value: d.links.length },
          ]} /> }} />
      <LabPlanner d={d} />
    </>
  );
}
