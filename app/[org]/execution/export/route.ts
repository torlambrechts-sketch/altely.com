import { getCtx } from "@/lib/db/context";
import { outline } from "@/lib/db/strategy";
import { outlineCsv } from "@/lib/domain/outline";

/** Execution ⋯ › Export CSV: the objectives and key results of the chosen units and period, one row each. */
export async function GET(req: Request, { params }: { params: Promise<{ org: string }> }) {
  const { org } = await params;
  const ctx = await getCtx(org);
  const q = new URL(req.url).searchParams;
  const d = await outline(ctx, q.get("scope") ?? "mine", q.get("period") ?? undefined);
  const head = ["export.type", "export.title", "export.team", "export.owner", "export.value", "export.progress", "export.status", "export.last"].map((k) => ctx.t[k] ?? k);
  const csv = outlineCsv(d.objectives, new Map(d.krs.map((k) => [k.id, { ...k, lastCheckIn: k.history[0]?.atLabel ?? "" }])), head);
  return new Response(csv, { headers: { "content-type": "text/csv; charset=utf-8", "content-disposition": 'attachment; filename="okrs.csv"' } });
}
