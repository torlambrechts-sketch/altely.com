import { apiCtx } from "@/lib/db/integrations";
import { load } from "@/lib/db/home";

/** GET /api/v1/objectives — the current period's objectives the key's person may see (F15 public API). */
export async function GET(req: Request) {
  const ctx = await apiCtx(req);
  if (!ctx) return Response.json({ error: "Missing or unknown API key" }, { status: 401 });
  const d = await load(ctx);
  return Response.json({
    period: d.per ? { id: d.per.id, label: d.per.label } : null,
    objectives: d.objs.map((o) => ({ id: o.id, title: o.title, unit: d.unitById.get(o.unitId)?.name ?? null, ownerId: o.ownerId, approval: o.approval, keyResultIds: d.krs.filter((k) => k.objectiveId === o.id).map((k) => k.id) })),
  });
}
