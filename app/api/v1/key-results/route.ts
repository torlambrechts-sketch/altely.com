import { UI } from "@/lib/strings";
import { apiCtx } from "@/lib/db/integrations";
import { load } from "@/lib/db/home";

/** GET /api/v1/key-results — the current period's key results with value, target, status and progress. */
export async function GET(req: Request) {
  const ctx = await apiCtx(req);
  if (!ctx) return Response.json({ error: UI["api.err.key"] }, { status: 401 });
  const d = await load(ctx);
  return Response.json({
    keyResults: d.krs.map((k) => { const r = d.row(k); return { id: k.id, objectiveId: k.objectiveId, title: k.title, unit: r.unitName, owner: r.owner?.name ?? null, start: k.startValue, target: k.target, value: r.value ?? null, status: r.status, progress: r.progress }; }),
  });
}
