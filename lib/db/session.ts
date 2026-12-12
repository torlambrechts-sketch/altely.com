import "server-only";
import { submittedSessions } from "./reviews";
import { and, eq, inArray, isNull } from "drizzle-orm";
import { db } from "@/db/client";
import { sessionIdeas, sessionVotes, confidenceVotes, objectives, keyResults, members, retros, initiatives, krInitiatives } from "@/db/schema";
import type { Ctx } from "./context";
import { getPeriods } from "./periods";
import { lookBackPeriod } from "@/lib/domain/periods";
import { getUnits, getPeople } from "./queries";
import { load, myTeams } from "./home";
import { ancestors } from "@/lib/domain/approval";
import { limitsOf } from "@/lib/domain/limits";
import { canJoinSession, rankIdeas, pollSummary, capacityCheck, VOTES_PER_PERSON } from "@/lib/domain/session";
import { canCreateObjective } from "@/lib/domain/okrEdit";

export type SessionData = Awaited<ReturnType<typeof sessionData>>;

/** Execution › Session (F9, P14): one team's planning session for the next period. */
export async function sessionData(ctx: Ctx, teamId?: string) {
  const [ps, units, people, mine] = await Promise.all([getPeriods(ctx.org.id), getUnits(ctx.org.id), getPeople(ctx.org.id), myTeams(ctx)]);
  const next = ps.find((p) => p.state === "next") ?? null;
  // AC49: look back on the quarter being finished, not the last closed one.
  const last = lookBackPeriod(ps);
  const unit = units.find((u) => u.id === teamId) ?? units.find((u) => u.id === mine[0]?.id) ?? null;
  const options = units.map((u) => ({ value: u.id, label: u.name }));
  if (!next || !unit) return { next: null, unit: null, options } as const;
  const ms = await db.select({ personId: members.personId, unitId: members.unitId }).from(members).where(eq(members.orgId, ctx.org.id));
  const memberOf = ms.filter((m) => m.personId === ctx.me.id).map((m) => m.unitId);
  const canJoin = canJoinSession(ctx.actor, unit.id, memberOf, ancestors(units, unit.id));
  const person = (id: string | null) => { const p = people.find((x) => x.id === id); return p ? { name: p.name, initials: p.initials, color: p.color } : null; };

  // 1. Look back: the period being finished (or the last closed one): its objectives of the team with score and decision, and the retro's "change".
  const back = last ? await load(ctx, last.id) : null;
  const lookBack = back ? back.objs.filter((o) => o.unitId === unit.id).map((o) => { const r = back.objRow(o, []); return { id: o.id, title: o.title, decision: o.decision, learning: o.learning, score: r.score ?? null }; }) : [];
  const [retro] = last ? await db.select().from(retros).where(and(eq(retros.orgId, ctx.org.id), eq(retros.periodId, last.id), eq(retros.unitId, unit.id))) : [];

  // 2–3. Ideas and dot votes.
  const ideas = await db.select().from(sessionIdeas).where(and(eq(sessionIdeas.orgId, ctx.org.id), eq(sessionIdeas.periodId, next.id), eq(sessionIdeas.unitId, unit.id)));
  const votes = ideas.length ? await db.select().from(sessionVotes).where(inArray(sessionVotes.ideaId, ideas.map((i) => i.id))) : [];
  const ranked = rankIdeas(ideas.map((i) => ({ ...i, votes: votes.filter((v) => v.ideaId === i.id).length })));
  const myVotes = votes.filter((v) => v.personId === ctx.me.id).length;

  // 4. Confidence poll on the team's draft key results in the next period.
  const objs = await db.select({ id: objectives.id, title: objectives.title }).from(objectives).where(and(eq(objectives.orgId, ctx.org.id), eq(objectives.periodId, next.id), eq(objectives.unitId, unit.id), isNull(objectives.deletedAt)));
  const krs = objs.length ? await db.select().from(keyResults).where(and(isNull(keyResults.deletedAt), inArray(keyResults.objectiveId, objs.map((o) => o.id)))) : [];
  const polls = krs.length ? await db.select().from(confidenceVotes).where(inArray(confidenceVotes.keyResultId, krs.map((k) => k.id))) : [];
  const teamPeople = [...new Set(ms.filter((m) => m.unitId === unit.id).map((m) => m.personId).concat(unit.leadId ? [unit.leadId] : []))];

  // 5. Link work and capacity: planned hours of the initiatives linked to the team's draft key results, against the team's capacity.
  const links = krs.length ? await db.select({ id: krInitiatives.initiativeId }).from(krInitiatives).where(inArray(krInitiatives.keyResultId, krs.map((k) => k.id))) : [];
  const work = links.length ? await db.select({ id: initiatives.id, title: initiatives.title, hours: initiatives.plannedHours }).from(initiatives).where(and(isNull(initiatives.deletedAt), eq(initiatives.orgId, ctx.org.id), inArray(initiatives.id, [...new Set(links.map((l) => l.id))]))) : [];
  const perWeek = limitsOf(ctx.org.settings).okrHours;
  const capacity = { ...capacityCheck(work.reduce((n, w) => n + w.hours, 0), teamPeople.length, next.weeks, perWeek), people: teamPeople.length, weeks: next.weeks, perWeek, work: work.map((w) => ({ id: w.id, title: w.title, hours: w.hours })) };
  const submitted = (await submittedSessions(ctx, next.id)).get(unit.id) ?? null;
  return {
    submitted, capacity,
    next: { id: next.id, label: next.label }, last: last?.label ?? null,
    unit: { id: unit.id, name: unit.name }, options, canJoin, canCreate: canCreateObjective(ctx.actor, unit.id),
    lookBack, retroChange: retro?.change ?? "",
    ideas: ranked.map((i) => ({ id: i.id, title: i.title, votes: i.votes, mine: votes.some((v) => v.ideaId === i.id && v.personId === ctx.me.id), top: i.top, author: person(i.authorId), objectiveId: i.objectiveId, ownerId: i.authorId })),
    votesLeft: Math.max(0, VOTES_PER_PERSON - myVotes),
    owners: teamPeople.map((id) => ({ value: id, label: people.find((p) => p.id === id)?.name ?? "" })).filter((o) => o.label),
    polls: krs.map((k) => {
      const vs = polls.filter((v) => v.keyResultId === k.id);
      return { id: k.id, title: k.title, objective: objs.find((o) => o.id === k.objectiveId)?.title ?? "", target: k.target, start: k.startValue, mine: vs.find((v) => v.personId === ctx.me.id)?.value ?? null, ...pollSummary(vs.map((v) => v.value)) };
    }),
  } as const;
}
