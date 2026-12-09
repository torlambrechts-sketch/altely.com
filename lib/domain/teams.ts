// Who is in a team and how: the lead, members, and contributors (people working on the team's key results without being members).
export type TeamRole = "lead" | "member" | "contributor";
export type RosterLine = { personId: string; role: TeamRole; owns: number; with: number; alsoIn: string[] };

/**
 * The roster of one unit. `memberIds` are its members; `krs` are the unit's own key results; `memberships` maps each person to all units they are in.
 * Order: lead, members, contributors; within each, most key results first.
 */
export function roster(unit: { id: string; leadId: string | null }, memberIds: string[], krs: { ownerId: string | null; contributorIds: string[] }[], memberships: Map<string, string[]>): RosterLine[] {
  const ids = new Set(memberIds);
  if (unit.leadId) ids.add(unit.leadId);
  for (const k of krs) for (const p of [k.ownerId, ...k.contributorIds]) if (p) ids.add(p);
  const rank: Record<TeamRole, number> = { lead: 0, member: 1, contributor: 2 };
  return [...ids].map((personId): RosterLine => ({
    personId,
    role: personId === unit.leadId ? "lead" : memberIds.includes(personId) ? "member" : "contributor",
    owns: krs.filter((k) => k.ownerId === personId).length,
    with: krs.filter((k) => k.contributorIds.includes(personId)).length,
    alsoIn: (memberships.get(personId) ?? []).filter((u) => u !== unit.id),
  })).sort((a, b) => rank[a.role] - rank[b.role] || b.owns + b.with - (a.owns + a.with));
}
