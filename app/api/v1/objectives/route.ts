import { UI } from "@/lib/strings";
import { apiCtx } from "@/lib/db/integrations";
import { load } from "@/lib/db/home";
import { asApiPerson } from "@/lib/db/context";
import { createObjective } from "@/lib/db/okrEditActions";

/** GET /api/v1/objectives — the current period's objectives the key's person may see (F15 public API). */
export async function GET(req: Request) {
  const ctx = await apiCtx(req);
  if (!ctx) return Response.json({ error: UI["api.err.key"] }, { status: 401 });
  const d = await load(ctx);
  return Response.json({
    period: d.per ? { id: d.per.id, label: d.per.label } : null,
    objectives: d.objs.map((o) => ({ id: o.id, title: o.title, unitId: o.unitId, unit: d.unitById.get(o.unitId)?.name ?? null, ownerId: o.ownerId, approval: o.approval, keyResultIds: d.krs.filter((k) => k.objectiveId === o.id).map((k) => k.id) })),
  });
}

/** POST /api/v1/objectives — create an objective as the key's person: { unitId, title, ownerId?, supportsKrId?, kind?, periodId? }. Same rules as the app (team leads and admins). */
export async function POST(req: Request) {
  const ctx = await apiCtx(req);
  if (!ctx) return Response.json({ error: UI["api.err.key"] }, { status: 401 });
  const b = await req.json().catch(() => null) as Record<string, unknown> | null;
  if (!b || typeof b !== "object") return Response.json({ error: UI["api.err.body"] }, { status: 400 });
  const r = await asApiPerson(ctx, () => createObjective(ctx.org.slug, { unitId: String(b.unitId ?? ""), title: String(b.title ?? ""), ownerId: (b.ownerId as string) ?? null, supportsKrId: (b.supportsKrId as string) ?? null, pillarId: (b.pillarId as string) ?? null, periodId: (b.periodId as string) ?? null, kind: (b.kind as "committed") ?? "committed" }));
  return r.ok ? Response.json({ ok: true, id: r.id, message: r.message }, { status: 201 }) : Response.json({ ok: false, error: r.message }, { status: 422 });
}
