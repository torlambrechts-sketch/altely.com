import { PageHeader } from "@/components/betelos";
import { AskAgentButton, BriefAnswers, BriefBoard } from "@/components/betelos/lab/Brief";
import { getCtx } from "@/lib/db/context";
import { pageInfo } from "@/lib/db/views";
import { briefVM } from "@/lib/db/brief";
import { briefAnswers, eur } from "@/lib/domain/brief";
import { fill } from "@/lib/domain/format";

/** Lab › Executive brief: every portfolio against plan — four answers first, then the numbers behind them. */
export default async function Page({ params }: { params: Promise<{ org: string }> }) {
  const { org } = await params;
  const ctx = await getCtx(org);
  const t = (k: string, v?: Record<string, string | number>) => fill(ctx.t[k] ?? k, v);
  const [vm, info] = await Promise.all([briefVM(ctx), pageInfo(ctx, "lab/brief", {})]);
  const a = briefAnswers(vm.initiatives, vm.pillars, vm.decisions.length);
  return (
    <>
      <PageHeader kicker={`${info.module?.label ?? ""} · ${ctx.org.name} · ${t("brief.fy", { y: vm.months[0]?.slice(0, 4) ?? "" })}`} title={t("brief.title")} help={info.page?.help} helpLabel={t("app.help")}
        actions={<AskAgentButton />}
        overview={{ boxKey: "lab-brief-answers", label: t("brief.answers"), double: false,
          summary: t("brief.summary", { n: a.onPlan, total: a.total, v: eur(a.atRisk), d: a.decisions }),
          children: <BriefAnswers vm={vm} /> }} />
      <BriefBoard vm={vm} />
    </>
  );
}
