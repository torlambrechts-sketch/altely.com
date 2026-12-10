import { ListPage, KrDrawer, CompareDates } from "@/components/betelos";
import { getCtx } from "@/lib/db/context";
import { pageInfo } from "@/lib/db/views";
import { compare } from "@/lib/db/history";
import { fill } from "@/lib/domain/format";

/** Reports: Compare two dates (F14). The dates are in the link, so a comparison can be shared. */
export default async function Reports({ params, searchParams }: { params: Promise<{ org: string }>; searchParams: Promise<{ tab?: string; from?: string; to?: string }> }) {
  const { org } = await params;
  const sp = await searchParams;
  const ctx = await getCtx(org);
  const t = (k: string, v?: Record<string, string | number>) => fill(ctx.t[k] ?? k, v);
  const info = await pageInfo(ctx, "reports", { tab: "compare" });
  const tabs = (info.page?.children ?? []).filter((c) => c.kind === "tab").map((c) => ({ id: c.id, label: c.label, route: c.route }));
  const d = await compare(ctx, sp.from, sp.to);
  return (
    <ListPage kicker={d.period} title={info.item?.label ?? info.page?.label ?? ""} help={info.page?.help} helpLabel={t("app.help")} tabs={tabs} activeTab={info.item?.id ?? null}>
      <CompareDates key={`${d.from}-${d.to}`} from={d.from} to={d.to} period={d.period} rows={d.rows} changes={d.changes} />
      <KrDrawer krs={d.krs} />
    </ListPage>
  );
}
