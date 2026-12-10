import { getCtx } from "@/lib/db/context";
import { getPeriods } from "@/lib/db/periods";
import { checkInDayOf, cycleEvents, toIcs } from "@/lib/domain/cycle";

/** The OKR cycle calendar (F1 Share): planning week, weekly check-in, mid-cycle review and close of every open period, as an .ics file. */
export async function GET(_req: Request, { params }: { params: Promise<{ org: string }> }) {
  const { org } = await params;
  const ctx = await getCtx(org);
  const w = (k: string) => ctx.t[k] ?? k;
  const events = cycleEvents(await getPeriods(ctx.org.id), checkInDayOf(ctx.org.settings), { planning: w("cycle.ics.planning"), checkIn: w("cycle.ics.checkIn"), review: w("cycle.ics.review"), close: w("cycle.ics.close") });
  const stamp = new Date().toISOString().replace(/[-:]/g, "").slice(0, 15) + "Z";
  return new Response(toIcs(`${ctx.org.name} · OKRs`, events, stamp), {
    headers: { "content-type": "text/calendar; charset=utf-8", "content-disposition": `attachment; filename="${ctx.org.slug}-okr-cycle.ics"` },
  });
}
