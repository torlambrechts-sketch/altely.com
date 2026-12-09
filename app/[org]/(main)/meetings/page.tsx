import { PageHeader, AllMeetings, MeetingsOverview } from "@/components/betelos";
import { getCtx } from "@/lib/db/context";
import { pageInfo } from "@/lib/db/views";
import { fill } from "@/lib/domain/format";
import { allMeetingsVM } from "@/lib/db/meetings";

export default async function Page({ params, searchParams }: { params: Promise<{ org: string }>; searchParams: Promise<{ view?: string }> }) {
  const { org } = await params;
  const sp = await searchParams;
  const ctx = await getCtx(org);
  const t = (k: string, v?: Record<string, string | number>) => fill(ctx.t[k] ?? k, v);
  const [info, d] = await Promise.all([pageInfo(ctx, "meetings", {}), allMeetingsVM(ctx)]);
  const rhythm = !sp.view || sp.view === "rhythm";
  const rated = d.overview.ratings;
  const avg = rated.length ? (rated.reduce((a, x) => a + x.rating, 0) / rated.length).toFixed(1) : null;
  return (
    <>
      <PageHeader kicker={`${info.module?.label ?? ""} · ${t(rhythm ? "mtg.kicker.rhythm" : "mtg.kicker.all")}`} title={t(rhythm ? "mtg.title.rhythm" : "mtg.title.all")} help={info.page?.help} helpLabel={t("app.help")}
        overview={{ boxKey: "meetings-overview", label: t("mtg.ov.label"), summary: avg ? t("mtg.ov.summaryRated", { n: d.overview.in30, r: avg }) : t("mtg.ov.summary", { n: d.overview.in30 }), children: <MeetingsOverview d={d} /> }} />
      <AllMeetings d={d} />
    </>
  );
}
