import { PageHeader } from "@/components/betelos";
import { LabPlanner } from "@/components/betelos/lab/LabPlanner";
import { NeedsYou } from "@/components/betelos/lab/NeedsYou";
import { needsYou, groupNeeds } from "@/lib/domain/labNeeds";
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
  // The navy box (as on Strategy › Plan): "Needs you now" — what is waiting on whom.
  const needs = needsYou(d);
  return (
    <>
      <PageHeader kicker={`${info.module?.label ?? ""} · ${info.page?.label ?? ""}`} title={t("lab.title")} help={info.page?.help} helpLabel={t("app.help")}
        overview={{ boxKey: "lab-needs", label: t("lab.needs.title"), double: true,
          summary: t("lab.needs.summary", { n: needs.length, p: groupNeeds(needs).filter((g) => g.personId).length, o: needs.filter((x) => x.kind === "overdue").length }),
          children: <NeedsYou d={d} /> }} />
      <LabPlanner d={d} />
    </>
  );
}
