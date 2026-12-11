import { UI } from "@/lib/strings";
import { apiCtx } from "@/lib/db/integrations";
import { asApiPerson } from "@/lib/db/context";
import { createKr } from "@/lib/db/okrEditActions";

/** POST /api/v1/objectives/{id}/key-results — add a key result as the key's person: { title, target, startValue?, format?, direction?, ownerId?, dueOn?, cadence? }. */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const ctx = await apiCtx(req);
  if (!ctx) return Response.json({ error: UI["api.err.key"] }, { status: 401 });
  const { id } = await params;
  const b = await req.json().catch(() => null) as Record<string, unknown> | null;
  if (!b || typeof b !== "object") return Response.json({ error: UI["api.err.body"] }, { status: 400 });
  const r = await asApiPerson(ctx, () => createKr(ctx.org.slug, id, { title: String(b.title ?? ""), ownerId: (b.ownerId as string) ?? null, format: (b.format as "count") ?? "count", startValue: Number(b.startValue ?? 0), target: Number(b.target), direction: (b.direction as "increase") ?? "increase", weight: Number(b.weight ?? 1), dueOn: (b.dueOn as string) ?? null, cadence: (b.cadence as "weekly") ?? "weekly" }));
  return r.ok ? Response.json({ ok: true, message: r.message }, { status: 201 }) : Response.json({ ok: false, error: r.message }, { status: 422 });
}
