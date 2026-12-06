import { PageHeader, ThisWeek } from "@/components/betelos";
import { getCtx } from "@/lib/db/context";
import { pageInfo } from "@/lib/db/views";
import { fill } from "@/lib/domain/format";
import { meetingsList, actionsVM, issuesVM } from "@/lib/db/meetings";
import { workWeek } from "@/lib/domain/rhythm";

export default async function Page({ params }: { params: Promise<{ org: string }> }) {
  const { org } = await params;
  const ctx = await getCtx(org);
  const t = (k: string, v?: Record<string, string | number>) => fill(ctx.t[k] ?? k, v);
  const info = await pageInfo(ctx, "meetings/this-week", {});
  const days = workWeek();
  const [ms, acts, iss] = await Promise.all([meetingsList(ctx), actionsVM(ctx), issuesVM(ctx)]);
  const week = { meetings: ms.filter((m) => m.date >= days[0]! && m.date <= days[4]!).map((m) => ({ id: m.id, name: m.name, date: m.date, time: m.time, status: m.status })), actions: acts.actions.filter((a) => a.status === "open" && (!a.due || a.due <= days[4]!)), issues: iss.issues.filter((i) => i.status === "open").slice(0, 3), people: acts.people };
  return (
    <>
      <PageHeader kicker={`${info.module?.label ?? ""} · ${info.page?.label ?? ""}`} title={t("mtg.weekOf", { date: new Date(days[0]!).toLocaleDateString("en-GB", { day: "numeric", month: "long" }) })} help={info.page?.help} helpLabel={t("app.help")} />
      <ThisWeek d={week} />
    </>
  );
}
