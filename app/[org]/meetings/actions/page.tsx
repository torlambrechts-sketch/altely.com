import { PageHeader, ActionsView, ActionsOverview } from "@/components/betelos";
import { getCtx } from "@/lib/db/context";
import { pageInfo } from "@/lib/db/views";
import { fill } from "@/lib/domain/format";
import { actionsVM } from "@/lib/db/meetings";

export default async function Page({ params }: { params: Promise<{ org: string }> }) {
  const { org } = await params;
  const ctx = await getCtx(org);
  const t = (k: string, v?: Record<string, string | number>) => fill(ctx.t[k] ?? k, v);
  const [info, d] = await Promise.all([pageInfo(ctx, "meetings/actions", {}), actionsVM(ctx)]);
  return (
    <>
      <PageHeader kicker={`${info.module?.label ?? ""} · ${info.page?.label ?? ""}`} title={info.page?.label ?? ""} help={info.page?.help} helpLabel={t("app.help")}
        overview={{ boxKey: "actions-overview", label: t("act.ov.label"), summary: t("act.ov.summary", { a: d.actions.filter((a) => a.status === "open").length, d: d.decisions.filter((x) => x.status === "proposed").length }), children: <ActionsOverview d={d} /> }} />
      <ActionsView d={d} />
    </>
  );
}
