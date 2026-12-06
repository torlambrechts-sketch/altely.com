import { notFound } from "next/navigation";
import { PageHeader, InitiativeProject } from "@/components/betelos";
import { getCtx } from "@/lib/db/context";
import { pageInfo } from "@/lib/db/views";
import { fill } from "@/lib/domain/format";
import { initiativeVM } from "@/lib/db/portfolio";

export default async function Page({ params }: { params: Promise<{ org: string; id: string }> }) {
  const { org, id } = await params;
  const ctx = await getCtx(org);
  const t = (k: string, v?: Record<string, string | number>) => fill(ctx.t[k] ?? k, v);
  const info = await pageInfo(ctx, "strategy/plan", {});
  const vm = await initiativeVM(ctx, id);
  if (!vm) notFound();
  return (
    <>
      <PageHeader kicker={`${info.module?.label ?? ""} · ${t("entity.initiative")}`} title={vm.initiative.name} help={info.page?.help} helpLabel={t("app.help")} />
      <InitiativeProject vm={vm} />
    </>
  );
}
