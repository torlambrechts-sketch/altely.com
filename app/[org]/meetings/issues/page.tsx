import { PageHeader, IssuesView, IssuesOverview } from "@/components/betelos";
import { getCtx } from "@/lib/db/context";
import { pageInfo } from "@/lib/db/views";
import { fill } from "@/lib/domain/format";
import { issuesVM } from "@/lib/db/meetings";

export default async function Page({ params }: { params: Promise<{ org: string }> }) {
  const { org } = await params;
  const ctx = await getCtx(org);
  const t = (k: string, v?: Record<string, string | number>) => fill(ctx.t[k] ?? k, v);
  const [info, d] = await Promise.all([pageInfo(ctx, "meetings/issues", {}), issuesVM(ctx)]);
  const open = d.issues.filter((x) => x.status === "open");
  return (
    <>
      <PageHeader kicker={`${info.module?.label ?? ""} · ${info.page?.label ?? ""}`} title={info.page?.label ?? ""} help={info.page?.help} helpLabel={t("app.help")}
        overview={{ boxKey: "issues-overview", label: t("iss.ov.label"), summary: t("iss.ov.summary", { n: open.length, p: open.filter((x) => x.rank).length }), children: <IssuesOverview d={d} /> }} />
      <IssuesView d={d} />
    </>
  );
}
