import { PageHeader, RiskRegister, RisksOverview } from "@/components/betelos";
import { getCtx } from "@/lib/db/context";
import { pageInfo } from "@/lib/db/views";
import { fill } from "@/lib/domain/format";
import { risksVM } from "@/lib/db/governance";

export default async function Page({ params }: { params: Promise<{ org: string }> }) {
  const { org } = await params;
  const ctx = await getCtx(org);
  const t = (k: string, v?: Record<string, string | number>) => fill(ctx.t[k] ?? k, v);
  const info = await pageInfo(ctx, "meetings/risks", {});
  const d = await risksVM(ctx);
  return (
    <>
      <PageHeader kicker={`${info.module?.label ?? ""} · ${info.page?.label ?? ""}`} title={info.page?.label ?? ""} help={info.page?.help} helpLabel={t("app.help")}
        overview={{ boxKey: "risks-overview", label: t("risk.ov.label"), summary: t("risk.ov.summary", { n: d.risks.filter((r) => r.status === "open").length, h: d.risks.filter((r) => r.status === "open" && r.score >= 15).length }), children: <RisksOverview risks={d.risks} people={d.people} /> }} />
      <RiskRegister risks={d.risks} people={d.people} />
    </>
  );
}
