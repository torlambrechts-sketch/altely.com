import { ListPage, KrDrawer, FollowUpList } from "@/components/betelos";
import { getCtx } from "@/lib/db/context";
import { pageInfo } from "@/lib/db/views";
import { followUpList } from "@/lib/db/followUpPage";
import { fill } from "@/lib/domain/format";

/** Follow-up: actions and asks on this period's key results. For me (my actions, asks to my teams, asks I sent) or All. */
export default async function FollowUp({ params, searchParams }: { params: Promise<{ org: string }>; searchParams: Promise<{ tab?: string }> }) {
  const { org } = await params;
  const sp = await searchParams;
  const mine = sp.tab !== "all";
  const ctx = await getCtx(org);
  const t = (k: string, v?: Record<string, string | number>) => fill(ctx.t[k] ?? k, v);
  const info = await pageInfo(ctx, "follow-up", { tab: mine ? "mine" : "all" });
  const tabs = (info.page?.children ?? []).filter((c) => c.kind === "tab").map((c) => ({ id: c.id, label: c.label, route: c.route }));
  const d = await followUpList(ctx, mine);
  return (
    <ListPage kicker={d.kicker} title={info.item?.label ?? info.page?.label ?? ""} help={info.page?.help} helpLabel={t("app.help")} tabs={tabs} activeTab={info.item?.id ?? null}>
      <FollowUpList key={mine ? "mine" : "all"} rows={d.rows} mine={mine} teams={d.teams} />
      <KrDrawer krs={d.krs} />
    </ListPage>
  );
}
