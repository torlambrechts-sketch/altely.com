import { PageHeader, MeetingsView } from "@/components/betelos";
import { getCtx } from "@/lib/db/context";
import { pageInfo } from "@/lib/db/views";
import { fill } from "@/lib/domain/format";
import { meetingsList, templatesList } from "@/lib/db/meetings";
import { getPeople } from "@/lib/db/queries";

export default async function Page({ params }: { params: Promise<{ org: string }> }) {
  const { org } = await params;
  const ctx = await getCtx(org);
  const t = (k: string, v?: Record<string, string | number>) => fill(ctx.t[k] ?? k, v);
  const info = await pageInfo(ctx, "meetings", {});
  const [ms, tpls, ppl] = await Promise.all([meetingsList(ctx), templatesList(ctx), getPeople(ctx.org.id)]);
  const people = Object.fromEntries(ppl.map((p) => [p.id, { name: p.name, initials: p.initials, color: p.color }]));
  const rows = ms.map((m) => ({ id: m.id, name: m.name, date: m.date, time: m.time, minutes: m.minutes, chairId: m.chairId, status: m.status, template: tpls.find((x) => x.id === m.templateId)?.name ?? "" }));
  return (
    <>
      <PageHeader kicker={`${info.module?.label ?? ""} · ${info.page?.label ?? ""}`} title={info.page?.label ?? ""} help={info.page?.help} helpLabel={t("app.help")} />
      <MeetingsView rows={rows} people={people} month={new Date().toISOString().slice(0, 7)} />
    </>
  );
}
