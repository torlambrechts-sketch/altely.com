import { PageHeader, MyWeek } from "@/components/betelos";
import { getCtx } from "@/lib/db/context";
import { pageInfo } from "@/lib/db/views";
import { fill } from "@/lib/domain/format";
import { myWeekVM } from "@/lib/db/meetings";

export default async function Page({ params }: { params: Promise<{ org: string }> }) {
  const { org } = await params;
  const ctx = await getCtx(org);
  const t = (k: string, v?: Record<string, string | number>) => fill(ctx.t[k] ?? k, v);
  const info = await pageInfo(ctx, "my-week", {});
  const d = await myWeekVM(ctx);
  return (
    <>
      <PageHeader kicker={`${info.module?.label ?? ""} · ${info.page?.label ?? ""}`} title={ctx.me.name} help={info.page?.help} helpLabel={t("app.help")} />
      <MyWeek days={d.days} load={d.load} tasks={d.tasks} />
    </>
  );
}
