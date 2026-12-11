import { UI } from "@/lib/strings";
import { apiCtx } from "@/lib/db/integrations";
import { checkInWith } from "@/lib/db/checkInCore";

/** POST /api/v1/key-results/{id}/check-ins — check in as the key's person: { value, confidence (1–10), note?, skipped? }. */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const ctx = await apiCtx(req);
  if (!ctx) return Response.json({ error: UI["api.err.key"] }, { status: 401 });
  const { id } = await params;
  const body = await req.json().catch(() => null);
  if (!body || typeof body !== "object") return Response.json({ error: UI["api.err.body"] }, { status: 400 });
  const r = await checkInWith(ctx, id, body);
  return r.ok ? Response.json({ ok: true, message: r.message }, { status: 201 }) : Response.json({ ok: false, error: r.message }, { status: 422 });
}
