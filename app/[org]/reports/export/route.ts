import { getCtx } from "@/lib/db/context";
import { reportCsv } from "@/lib/db/reports";
import { toCsv } from "@/lib/domain/reports";

/** Reports CSV export (F11): ?what=krs (every key result of the period) or teams; optional &period=<id>. */
export async function GET(req: Request, { params }: { params: Promise<{ org: string }> }) {
  const { org } = await params;
  const ctx = await getCtx(org);
  const url = new URL(req.url);
  const what = url.searchParams.get("what") === "teams" ? "teams" : "krs";
  const csv = toCsv(await reportCsv(ctx, what, url.searchParams.get("period") ?? undefined));
  return new Response(`﻿${csv}`, { headers: { "content-type": "text/csv; charset=utf-8", "content-disposition": `attachment; filename="${org}-${what}-${new Date().toISOString().slice(0, 10)}.csv"` } });
}
