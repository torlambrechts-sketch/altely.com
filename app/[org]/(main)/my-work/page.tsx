import { PageHeader, MyWorkView, MyWorkOverview } from "@/components/betelos";
import { getCtx } from "@/lib/db/context";
import { pageInfo } from "@/lib/db/views";
import { fill } from "@/lib/domain/format";
import { myWorkVM } from "@/lib/db/people";
import { myWeekVM } from "@/lib/db/meetings";
import { dayPart } from "@/lib/domain/myWork";

export default async function MyWork({ params, searchParams }: { params: Promise<{ org: string }>; searchParams: Promise<{ as?: string; view?: string }> }) {
  const { org } = await params;
  const sp = await searchParams;
  const ctx = await getCtx(org);
  const t = (k: string, v?: Record<string, string | number>) => fill(ctx.t[k] ?? k, v);
  const [d, info, week] = await Promise.all([myWorkVM(ctx, sp.as), pageInfo(ctx, "my-work", {}), sp.view === "week" ? myWeekVM(ctx) : undefined]);
  const open = d.tasks.filter((x) => x.status !== "done");
  const first = d.people[d.me]?.name.split(" ")[0] ?? "";
  return (
    <>
      <PageHeader kicker={`${info.module?.label ?? ""} · ${info.page?.label ?? ""}`} title={t(`mw.greet.${dayPart(new Date().getHours())}`, { name: first })} help={info.page?.help} helpLabel={t("app.help")}
        overview={{ boxKey: "my-work-overview", label: t("mw.ov.label"), summary: t("mw.ov.summary", { open: open.length, overdue: open.filter((x) => x.due && x.due < d.today).length }), children: <MyWorkOverview d={d} /> }} />
      <MyWorkView d={d} week={week ? { days: week.days, load: week.load, tasks: week.tasks } : undefined} />
    </>
  );
}
