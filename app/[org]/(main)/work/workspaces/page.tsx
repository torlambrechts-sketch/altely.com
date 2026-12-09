import { PageHeader, WorkspacesView, WorkspacesOverview } from "@/components/betelos";
import { getCtx } from "@/lib/db/context";
import { pageInfo } from "@/lib/db/views";
import { fill } from "@/lib/domain/format";
import { workspacesVM } from "@/lib/db/work";

export default async function Work({ params }: { params: Promise<{ org: string }> }) {
  const { org } = await params;
  const ctx = await getCtx(org);
  const t = (k: string, v?: Record<string, string | number>) => fill(ctx.t[k] ?? k, v);
  const [d, info] = await Promise.all([workspacesVM(ctx), pageInfo(ctx, "work/workspaces", {})]);
  return (
    <>
      <PageHeader kicker={`${info.module?.label ?? ""} · ${info.page?.label ?? ""}`} title={info.page?.label ?? ""} help={info.page?.help} helpLabel={t("app.help")}
        overview={{ boxKey: "workspaces-overview", label: t("ws.ov.label"), summary: t("ws.ov.summary", { n: d.workspaces.length, r: d.workspaces.filter((w) => w.status === "at_risk" || w.status === "off_track").length }), children: <WorkspacesOverview d={d} /> }} />
      <WorkspacesView d={d} />
    </>
  );
}
