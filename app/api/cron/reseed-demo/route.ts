// Weekly job (vercel.json crons, Mondays 03:00 UTC): rebuild the Northwind demo so its check-ins end in the current week.
// Vercel sends `Authorization: Bearer $CRON_SECRET`; without that secret set, the job refuses to run.
import { reseedDemo } from "@/lib/db/demo";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) return new Response("Unauthorized", { status: 401 });
  const started = Date.now();
  await reseedDemo();
  return Response.json({ ok: true, ms: Date.now() - started });
}
