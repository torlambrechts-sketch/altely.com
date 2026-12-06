import { notFound } from "next/navigation";
import { PageHeader, WorkspaceDetail } from "@/components/betelos";
import { getCtx } from "@/lib/db/context";
import { pageInfo } from "@/lib/db/views";
import { fill } from "@/lib/domain/format";
import { workspaceVM } from "@/lib/db/portfolio";

export default async function Page({ params }: { params: Promise<{ org: string; id: string }> }) {
  const { org, id } = await params;
  const ctx = await getCtx(org);
  const t = (k: string, v?: Record<string, string | number>) => fill(ctx.t[k] ?? k, v);
  const info = await pageInfo(ctx, "work/workspaces", {});
  const vm = await workspaceVM(ctx, id);
  if (!vm) notFound();
  return (
    <>
      <PageHeader kicker={`${info.module?.label ?? ""} · ${t("work.workspace")}`} title={vm.workspace.name} help={info.page?.help} helpLabel={t("app.help")} />
      <WorkspaceDetail vm={vm} />
    </>
  );
}
