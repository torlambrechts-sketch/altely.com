import { PageHeader, TemplatesEditor } from "@/components/betelos";
import { getCtx } from "@/lib/db/context";
import { pageInfo } from "@/lib/db/views";
import { fill } from "@/lib/domain/format";
import { meetingTemplatesVM } from "@/lib/db/meetings";
import { getPeople } from "@/lib/db/queries";
import { asOfDate } from "@/lib/domain/heatmap";

export default async function Page({ params }: { params: Promise<{ org: string }> }) {
  const { org } = await params;
  const ctx = await getCtx(org);
  const t = (k: string, v?: Record<string, string | number>) => fill(ctx.t[k] ?? k, v);
  const info = await pageInfo(ctx, "meetings/templates", {});
  const [d, ppl] = await Promise.all([meetingTemplatesVM(ctx), getPeople(ctx.org.id)]);
  const people = Object.fromEntries(ppl.map((p) => [p.id, { name: p.name, initials: p.initials, color: p.color }]));
  const today = asOfDate(ctx.org.settings);
  return (
    <>
      <PageHeader kicker={`${info.module?.label ?? ""} · ${info.page?.label ?? ""}`} title={t("mtg.title.templates")} help={info.page?.help} helpLabel={t("app.help")} />
      <TemplatesEditor templates={d} people={people} today={today} />
    </>
  );
}
