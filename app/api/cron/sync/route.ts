// Daily job (vercel.json crons, 06:00 UTC): sync key results that take their value from a URL, Jira or Linear (F15), move quarters past their end to Closing (F1)
// purge the trash after 30 days (design rule 5) and remind team leads about help requests open for 3 working days (AC92). Each step is logged with actor Altely and source "job".
import { syncAll } from "@/lib/db/connectors";
import { autoClosePeriods } from "@/lib/db/periods";
import { purgeTrash } from "@/lib/db/trash";
import { remindHelpRequests } from "@/lib/db/helpReminders";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) return new Response("Unauthorized", { status: 401 });
  return Response.json({ ok: true, ...(await syncAll()), ...(await autoClosePeriods()), ...(await purgeTrash()), ...(await remindHelpRequests()) });
}
