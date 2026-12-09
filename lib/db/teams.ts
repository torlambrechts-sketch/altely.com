import "server-only";
import type { Ctx } from "./context";
import { load } from "./home";
import { getMembers } from "./queries";
import { roster } from "@/lib/domain/teams";
import type { TeamInfo } from "@/components/betelos/home/types";

/** Per unit: members (as avatars), what its objectives support, its OKR counts and the roster (lead, members, contributors). Plus key result rows for the drawer. */
export async function teamInfo(ctx: Ctx) {
  const d = await load(ctx);
  const ms = await getMembers(ctx.org.id, d.units.map((u) => u.id));
  const memberships = new Map<string, string[]>();
  for (const m of ms) memberships.set(m.personId, [...(memberships.get(m.personId) ?? []), m.unitId]);
  const supported = new Set<string>();
  const out: Record<string, TeamInfo> = {};
  for (const u of d.units) {
    const memberIds = ms.filter((m) => m.unitId === u.id).map((m) => m.personId);
    const krs = d.krs.filter((k) => k.unitId === u.id);
    const objs = d.objs.filter((o) => o.unitId === u.id);
    const sup = [...new Set(objs.flatMap((o) => (o.supportsKrId ? [o.supportsKrId] : [])))].map((id) => d.krById.get(id)).filter((k) => !!k);
    sup.forEach((k) => supported.add(k.id));
    out[u.id] = {
      people: [u.leadId, ...memberIds.filter((id) => id !== u.leadId)].map(d.p).filter((p) => !!p),
      supports: sup.map((k) => ({ krId: k.id, title: k.title })),
      objectives: objs.length, krs: krs.length,
      roster: roster({ id: u.id, leadId: u.leadId }, memberIds, krs, memberships).map((r) => ({
        person: d.p(r.personId)!, title: d.people.find((p) => p.id === r.personId)?.title ?? "", role: r.role, owns: r.owns, with: r.with,
        alsoIn: r.alsoIn.map((id) => d.unitById.get(id)?.name ?? "").filter(Boolean),
      })).filter((r) => r.person),
    };
  }
  return { teams: out, krs: d.krs.filter((k) => supported.has(k.id)).map(d.row) };
}
