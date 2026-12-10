import { ListPage, ImportOkrs } from "@/components/betelos";
import { getCtx } from "@/lib/db/context";
import { pageInfo } from "@/lib/db/views";
import { importRef } from "@/lib/db/okrImport";
import { getPeriods } from "@/lib/db/periods";
import { canManageOrg } from "@/lib/domain/permissions";
import { fill } from "@/lib/domain/format";

const TABS = ["import"] as const;

/** Settings › OKRs: how OKRs work in the org. Import (F15 wave 1). */
export default async function OkrSettings({ params, searchParams }: { params: Promise<{ org: string }>; searchParams: Promise<{ tab?: string }> }) {
  const { org } = await params;
  const sp = await searchParams;
  const tab = TABS.includes(sp.tab as (typeof TABS)[number]) ? sp.tab! : "import";
  const ctx = await getCtx(org);
  const t = (k: string, v?: Record<string, string | number>) => fill(ctx.t[k] ?? k, v);
  const info = await pageInfo(ctx, "settings/okrs", { tab });
  const tabs = (info.page?.children ?? []).filter((c) => c.kind === "tab").map((c) => ({ id: c.id, label: c.label, route: c.route }));
  const admin = canManageOrg(ctx.actor);
  const [ref, ps] = admin ? await Promise.all([importRef(ctx), getPeriods(ctx.org.id)]) : [{ units: [], people: [] }, []];
  const period = ps.find((p) => p.state === "next") ?? ps.find((p) => p.state === "current");
  return (
    <ListPage kicker={`${info.module?.label ?? ""} · ${info.page?.label ?? ""}`} title={info.page?.label ?? ""} help={info.page?.help} helpLabel={t("app.help")}
      tabs={tabs} activeTab={info.item?.kind === "tab" ? info.item.id : null}>
      <ImportOkrs refData={ref} period={period?.label ?? ""} canImport={admin} />
    </ListPage>
  );
}
