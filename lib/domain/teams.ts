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

// Teams (F20): rules behind Teams › All teams and the team page; loaders in lib/db/teams.ts.

/** Teams are every unit under the top of the organisation (departments, companies and teams alike). */
export const isTeam = (u: { parentId: string | null }) => !!u.parentId;

/** AC69: my own teams first, then the rest by name. */
export function teamOrder<T extends { id: string; name: string }>(rows: T[], mine: string[]): T[] {
  return [...rows].sort((a, b) => Number(mine.includes(b.id)) - Number(mine.includes(a.id)) || a.name.localeCompare(b.name));
}

/** The share of key results on track, as "n of m" parts (null when the team has none). */
export function onTrack(statuses: (string | null | undefined)[]): { on: number; all: number } | null {
  return statuses.length ? { on: statuses.filter((s) => s === "on_track").length, all: statuses.length } : null;
}

export const WORK_SCOPES = ["all", "ours", "contributing"] as const;
export type WorkScope = (typeof WORK_SCOPES)[number];
export const isWorkScope = (v: unknown): v is WorkScope => typeof v === "string" && (WORK_SCOPES as readonly string[]).includes(v);

/**
 * AC73: how an initiative relates to a team. Ours when the team owns it; Contributing when someone in the team does one of its tasks
 * (a task's doing team comes from its owner's memberships, F20 Data). Named contributing teams come with slice 66.
 */
export function workRelation(i: { unitId: string; tasks: { owner: { id: string } | null }[] }, teamId: string, memberIds: Set<string>): "ours" | "contributing" | null {
  if (i.unitId === teamId) return "ours";
  return i.tasks.some((x) => !!x.owner && memberIds.has(x.owner.id)) ? "contributing" : null;
}

/** Filter by Ours · Contributing · All. */
export const inScope = (relation: "ours" | "contributing" | null, scope: WorkScope) => !!relation && (scope === "all" || relation === scope);

/** AC76 Helping us: people outside the team who do tasks on the team's initiatives, each once with what they help on. */
export function helpersOf(tasks: { title: string; owner: { id: string } | null }[], memberIds: Set<string>): { personId: string; titles: string[] }[] {
  const by = new Map<string, string[]>();
  for (const x of tasks) if (x.owner && !memberIds.has(x.owner.id)) by.set(x.owner.id, [...(by.get(x.owner.id) ?? []), x.title]);
  return [...by].map(([personId, titles]) => ({ personId, titles }));
}
