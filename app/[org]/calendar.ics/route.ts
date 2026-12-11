import { getCtx } from "@/lib/db/context";
import { getPeriods } from "@/lib/db/periods";
import { orgForFeed } from "@/lib/db/calendarFeed";
import { UI } from "@/lib/strings";
import { checkInDayOf, cycleEvents, toIcs } from "@/lib/domain/cycle";

/** The OKR cycle calendar (F1 Share): planning week, weekly check-in, mid-cycle review and close of every open period, as an .ics file.
 *  With `?key=` (the signed feed key) Google Calendar and Outlook can subscribe without signing in; otherwise the person must be signed in. */
export async function GET(req: Request, { params }: { params: Promise<{ org: string }> }) {
  const { org: slug } = await params;
  const key = new URL(req.url).searchParams.get("key");
  let org: { id: string; name: string; slug: string; settings: unknown };
  if (key) {
    const o = await orgForFeed(slug, key);
    if (!o) return new Response(UI["common.notFound"], { status: 404 });
    org = o;
  } else org = (await getCtx(slug)).org;
  const w = (k: string) => UI[k] ?? k;
  const events = cycleEvents(await getPeriods(org.id), checkInDayOf(org.settings as never), { planning: w("cycle.ics.planning"), checkIn: w("cycle.ics.checkIn"), review: w("cycle.ics.review"), close: w("cycle.ics.close") });
  const stamp = new Date().toISOString().replace(/[-:]/g, "").slice(0, 15) + "Z";
  return new Response(toIcs(`${org.name} · OKRs`, events, stamp), {
    headers: { "content-type": "text/calendar; charset=utf-8", ...(key ? {} : { "content-disposition": `attachment; filename="${org.slug}-okr-cycle.ics"` }) },
  });
}
