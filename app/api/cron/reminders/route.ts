// Job run at 07, 08 and 09 UTC on weekdays (vercel.json); each org is handled at 09:00 in its own time zone (AC18): Friday check-in reminders, Monday missed check-ins (F12).
// Vercel sends `Authorization: Bearer $CRON_SECRET`; without that secret set, the job refuses to run. `?day=1|5` forces the weekday (tests).
import { runReminders } from "@/lib/db/reminders";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) return new Response("Unauthorized", { status: 401 });
  const day = new URL(req.url).searchParams.get("day");
  return Response.json({ ok: true, ...(await runReminders(new Date(), day ? Number(day) : undefined)) });
}
