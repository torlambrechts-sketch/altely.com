import { z } from "zod";
import { heartbeat } from "@/lib/db/presenceActions";

const Body = z.object({ slug: z.string().min(1).max(80), target: z.string().min(1).max(120) });

/**
 * Leaving an item (AC19), sent with navigator.sendBeacon when a side window closes. A beacon, not a server action:
 * a server action fired while the drawer unmounts mid-navigation can stall the action queue, and a later Undo then never runs.
 */
export async function POST(req: Request) {
  const v = Body.safeParse(await req.json().catch(() => null));
  if (!v.success) return new Response(null, { status: 400 });
  await heartbeat(v.data.slug, v.data.target, true).catch(() => undefined);
  return new Response(null, { status: 204 });
}
