import { PageHeader, BoardPacksView, BoardPacksOverview } from "@/components/betelos";
import { getCtx } from "@/lib/db/context";
import { pageInfo } from "@/lib/db/views";
import { fill } from "@/lib/domain/format";
import { packsVM } from "@/lib/db/governance";

export default async function Page({ params }: { params: Promise<{ org: string }> }) {
  const { org } = await params;
  const ctx = await getCtx(org);
  const t = (k: string, v?: Record<string, string | number>) => fill(ctx.t[k] ?? k, v);
  const info = await pageInfo(ctx, "meetings/board-packs", {});
  const d = await packsVM(ctx);
  return (
    <>
      <PageHeader kicker={`${info.module?.label ?? ""} · ${info.page?.label ?? ""}`} title={info.page?.label ?? ""} help={info.page?.help} helpLabel={t("app.help")}
        overview={{ boxKey: "packs-overview", label: t("gov.ov.label"), summary: d.next ? t("gov.ov.summary", { n: d.packs.filter((p) => p.status === "draft").length, date: new Date(`${d.next.date}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" }) }) : t("gov.ov.summaryNone", { n: d.packs.filter((p) => p.status === "draft").length }), children: <BoardPacksOverview packs={d.packs} toVote={d.toVote} upcoming={d.upcoming} people={d.people} /> }} />
      <BoardPacksView packs={d.packs} next={d.next} templates={d.templates} meetings={d.boardMeetings} />
    </>
  );
}
