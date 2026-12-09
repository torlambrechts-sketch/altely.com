import { and, eq, isNull } from "drizzle-orm";
import { db, client } from "../client";
import { deriveMarks } from "../../lib/domain/notes";
import { workspaceUpdates } from "../schema";
import { orgs, roles, people, units, members, navItems, uiStrings, foundations, foundationItems, foundationVersions, pillars, objectives, keyResults, initiatives, initiativeSpend, planVersions, checkIns, kpis, goals, comments, shoutouts, templates, workspaces, sprints, tasks, decisions, dependencies, frameworkPacks, meetingTemplates, meetings, actions, issues, risks, committees, boardPacks, investorUpdates, allocations, dataSources, plans, planSnapshots, events, pulseRuns, pulseResponses } from "../schema";
import packs from "./frameworks.json" with { type: "json" };
import { takePlanSnapshot } from "../snapshot";
import strategy from "./demo-strategy.json" with { type: "json" };
import { NAV, UI, PLANS, type NavSeed } from "./product";
import { lastWeeks, mondayOf } from "../../lib/domain/overview";
import { seedTeams } from "./teams";
import { DEMO_ORG, DEMO_ROLES, DEMO_PEOPLE, DEMO_UNITS, DEMO_HOME_UNIT, DEMO_CAPACITY } from "./demo";

const DAY = 86_400_000;

async function seedProduct() {
  await db.delete(navItems).where(isNull(navItems.orgId));
  await db.delete(uiStrings).where(isNull(uiStrings.orgId));
  const insert = async (items: NavSeed[], parentId: string | null) => {
    for (const [i, n] of items.entries()) {
      const [row] = await db.insert(navItems).values({
        parentId, kind: n.kind, key: n.key, label: n.label, route: n.route ?? null,
        icon: n.icon ?? null, help: n.help ?? null, badge: n.badge ?? null, sort: i,
      }).returning({ id: navItems.id });
      if (n.children && row) await insert(n.children, row.id);
    }
  };
  await insert(NAV, null);
  await db.insert(uiStrings).values(Object.entries(UI).map(([key, text]) => ({ key, text })));
}

async function seedPacks() {
  await db.delete(plans);
  await db.insert(plans).values(PLANS.map((p, sort) => ({ ...p, sort })));
  await db.delete(frameworkPacks);
  await db.insert(frameworkPacks).values(packs.map((p, sort) => ({ ...p, levels: p.levels as Record<string, [string, string]>, sort })));
}

async function seedDemo() {
  await db.delete(orgs).where(eq(orgs.slug, DEMO_ORG.slug));
  const [org] = await db.insert(orgs).values({ ...DEMO_ORG, isDemo: true }).returning();
  if (!org) throw new Error("org insert failed");
  const orgId = org.id;

  const roleIds: Record<string, string> = {};
  for (const [i, r] of DEMO_ROLES.entries()) {
    const [row] = await db.insert(roles).values({ orgId, name: r.name, description: r.description, scope: r.scope, isAdmin: r.isAdmin ?? false, isSystem: true, sort: i }).returning();
    roleIds[r.key] = row!.id;
  }

  const personIds: Record<string, string> = {};
  for (const [key, name, title, color, role, days, status] of DEMO_PEOPLE) {
    const first = name.split(" ")[0]!.toLowerCase();
    const [row] = await db.insert(people).values({
      orgId, name, initials: key, title, color, status, roleId: roleIds[role] ?? null,
      email: `${first}@${DEMO_ORG.settings.domain}`,
      lastActiveAt: days === null ? null : new Date(Date.now() - days * DAY), capacityHours: DEMO_CAPACITY[key] ?? 6,
    }).returning();
    personIds[key] = row!.id;
  }

  const unitIds: Record<string, string> = {};
  for (const [i, [key, name, type, parent, lead, headcount, country]] of DEMO_UNITS.entries()) {
    const [row] = await db.insert(units).values({
      orgId, name, type, headcount, country, sort: i,
      parentId: parent ? unitIds[parent]! : null, leadId: personIds[lead]!,
    }).returning();
    unitIds[key] = row!.id;
  }

  for (const [key, , , , lead, , , mem] of DEMO_UNITS) {
    const all = new Set([...mem, ...Object.entries(DEMO_HOME_UNIT).filter(([, u]) => u === key).map(([p]) => p)]);
    for (const p of all) {
      const isAdmin = DEMO_PEOPLE.find((x) => x[0] === p)?.[4] === "admin";
      await db.insert(members).values({
        orgId, personId: personIds[p]!, unitId: unitIds[key]!,
        role: isAdmin && key === "u1" ? "admin" : p === lead ? "leader" : "member",
        isPrimary: DEMO_HOME_UNIT[p] === key,
        status: DEMO_PEOPLE.find((x) => x[0] === p)?.[6] ?? "active",
      });
    }
  }
  await seedStrategy(orgId, personIds, unitIds);
  console.log("demo org", DEMO_ORG.slug, orgId);
}

async function seedStrategy(orgId: string, person: Record<string, string>, unit: Record<string, string>) {
  const P = (k: string | null | undefined) => (k ? person[k] ?? null : null);
  const f = strategy.foundation;
  const [fnd] = await db.insert(foundations).values({
    orgId, title: f.title, purpose: f.purpose, vision: f.vision, mission: f.mission, status: "approved",
    version: f.version, approverId: P(f.approver), approvedAt: new Date(f.approvedAt),
  }).returning();
  const sorts: Record<string, number> = {};
  await db.insert(foundationItems).values(strategy.items.map((i) => ({
    orgId, foundationId: fnd!.id, section: i.section as never, key: i.key, text: ("text" in i ? i.text : "") ?? "", value: ("value" in i ? i.value : "") ?? "",
    extra: ("extra" in i ? i.extra : {}) as never, sort: (sorts[i.section] = (sorts[i.section] ?? -1) + 1),
  })));

  const pil: Record<string, string> = {};
  for (const [n, p] of strategy.pillars.entries()) {
    const [row] = await db.insert(pillars).values({ orgId, name: p.name, description: p.description, ownerId: P(p.owner), sort: n }).returning();
    pil[p.key] = row!.id;
  }
  const obj: Record<string, string> = {};
  for (const [n, o] of strategy.objectives.entries()) {
    const [row] = await db.insert(objectives).values({
      orgId, name: o.name, ownerId: P(o.owner), pillarId: o.pillar ? pil[o.pillar]! : null, unitId: o.unit ? unit[o.unit]! : null,
      supportsId: o.supports ? obj[o.supports]! : null, runTheBusiness: o.rtb, due: o.due ?? null, stage: (o as { stage?: never }).stage ?? null, sort: n,
    }).returning();
    obj[o.key] = row!.id;
  }
  for (const [n, k] of strategy.keyResults.entries()) {
    await db.insert(keyResults).values({ orgId, objectiveId: obj[k.objective]!, name: k.name, ownerId: P(k.owner), baseline: k.baseline, current: k.current, target: k.target, unitLabel: k.unitLabel, status: k.status as never, checkedIn: k.checkedIn, history: k.history, stage: (k as { stage?: never }).stage ?? null, sort: n });
  }
  for (const [n, i] of strategy.initiatives.entries()) {
    await db.insert(initiatives).values({ orgId, objectiveId: obj[i.objective]!, name: i.name, ownerId: P(i.owner), status: i.status as never, progress: i.progress, start: i.start ?? null, due: i.due ?? null, stage: (i as { stage?: never }).stage ?? null, sort: n });
  }
  // Department foundations (inherit + extend). Finance has none yet.
  for (const d of strategy.deptFoundations) {
    const [df] = await db.insert(foundations).values({
      orgId, unitId: unit[d.unit]!, charter: d.charter, status: d.status as never, version: d.version, approverId: P(d.approver),
      approvedAt: d.status === "approved" ? new Date("2026-11-30") : null, createdBy: P(d.by),
    }).returning();
    const rows: (typeof foundationItems.$inferInsert)[] = [];
    Object.entries(d.parts).forEach(([pk, txt], n) => rows.push({ orgId, foundationId: df!.id, section: "our_part", key: strategy.pillars.find((p) => p.key === pk)!.name, text: txt, pillarId: pil[pk]!, sort: n }));
    Object.entries(d.wtp).forEach(([k, txt], n) => rows.push({ orgId, foundationId: df!.id, section: "wtp", key: k, text: txt, sort: n }));
    Object.entries(d.htw).forEach(([k, txt], n) => rows.push({ orgId, foundationId: df!.id, section: "htw", key: k, text: txt, sort: n }));
    d.guardrails.forEach(([k, v], n) => rows.push({ orgId, foundationId: df!.id, section: "guardrail", key: k!, value: v!, sort: n }));
    if (rows.length) await db.insert(foundationItems).values(rows);
    const snapshot = await deptSnapshot(df!.id, unit[d.unit]!);
    if (d.status === "approved") {
      await db.insert(foundationVersions).values({ orgId, foundationId: df!.id, version: d.version, snapshot, submittedBy: P(d.by), approvedBy: P(d.approver), approvedAt: new Date("2026-11-30") });
    }
    if (d.unit === strategy.deptV1.unit) {
      // The approved version 1 this draft (v2) builds on.
      const v1 = strategy.deptV1;
      const s1 = JSON.parse(JSON.stringify(snapshot));
      s1.foundation.charter = v1.charter;
      s1.items = s1.items.filter((i: { section: string }) => i.section !== "guardrail").concat(v1.guardrails.map(([k, v], n) => ({ section: "guardrail", key: k, text: "", value: v, sort: n })));
      const drop = v1.withoutObjectives.map((k) => obj[k]);
      s1.objectives = s1.objectives.filter((o: { id: string }) => !drop.includes(o.id));
      await db.insert(foundationVersions).values({ orgId, foundationId: df!.id, version: 1, snapshot: s1, submittedBy: P(d.by), approvedBy: P(d.approver), approvedAt: new Date(v1.approvedAt) });
    }
  }

  const dsIds: Record<string, string> = {};
  for (const x of strategy.dataSources) dsIds[x.key] = (await db.insert(dataSources).values({ orgId, name: x.name, type: x.type as never, detail: x.detail, status: x.status as never, sync: x.sync, lastSync: x.lastSync, error: ("error" in x ? x.error : "") ?? "" }).returning())[0]!.id;
  const kpiIds: Record<string, string> = {};
  for (const k of strategy.kpis) {
    const src = "source" in k && k.source ? { ...k.source, dataSource: dsIds[k.source.dataSource]! } : {};
    kpiIds[k.key] = (await db.insert(kpis).values({ source: src, orgId, name: k.name, unitLabel: k.unitLabel, baseline: k.baseline, value: k.value, target: k.target, direction: k.direction as never, band: k.band, objectiveId: k.objective ? obj[k.objective] ?? null : null, ownerId: P(k.owner), frequency: k.frequency, history: k.history }).returning())[0]!.id;
  }
  const iniIds = Object.fromEntries((await db.select({ id: initiatives.id, sort: initiatives.sort }).from(initiatives)).map((r) => [strategy.initiatives[r.sort]?.key, r.id]));
  // Money per initiative per month (Lab › Executive brief), k€.
  await db.insert(initiativeSpend).values(strategy.spend.filter((x) => iniIds[x.initiative]).map((x) => ({ orgId, initiativeId: iniIds[x.initiative]!, month: x.month, plan: x.plan, actual: x.actual })));
  for (const c of strategy.checkIns) {
    const [type, key] = c.target.split(":");
    const targetId = type === "obj" ? obj[key!] : iniIds[key!];
    if (!targetId) continue;
    await db.insert(checkIns).values({ orgId, targetType: type === "obj" ? "objective" : "initiative", targetId, authorId: P(c.by), status: c.status as never, prevStatus: ("prev" in c ? c.prev : null) as never, confidence: c.confidence ?? null, note: c.note, next: c.next, week: c.at, createdAt: new Date(`${c.at}T09:00:00Z`) });
    // A slipped due date is logged like any edit (events: field due, before → after).
    if ("slip" in c && c.slip) await db.insert(events).values({ orgId, entityType: "initiative", entityId: targetId, actorId: P(c.by), kind: "edited", field: "due", before: c.slip[0], after: c.slip[1], createdAt: new Date(`${c.at}T09:05:00Z`) });
  }

  // Wave 4: goals, work, comments, templates, shout-outs
  const krIds = Object.fromEntries((await db.select({ id: keyResults.id, sort: keyResults.sort }).from(keyResults).where(eq(keyResults.orgId, orgId))).map((r) => [strategy.keyResults[r.sort]?.key, r.id]));
  // Lead or lag on the first four key results (prototype seedHealth).
  for (const [i, k] of ["k1", "k2", "k3", "k4"].entries()) if (krIds[k]) await db.update(keyResults).set({ kind: i % 2 ? "lead" : "lag" }).where(eq(keyResults.id, krIds[k]!));
  // Strategy pulse Q4 2026 (prototype seedPulse): everyone but the board answers; leaders recall more pillars and rank them.
  {
    const [run] = await db.insert(pulseRuns).values({ orgId, label: "Q4 2026", at: "2026-11-20" }).returning();
    const names = strategy.pillars.map((p) => p.name);
    const pick = (i: number, n: number) => [...names.slice(i % names.length), ...names].slice(0, n);
    const vague = ["Grow revenue", "Be more customer focused", "Cost control", "Hire more people", "Improve quality", "AI"];
    const leads = ["TL", "MO", "LV", "JH", "SO", "IL", "PW"];
    const r = (v: number) => Math.max(1, Math.min(5, v));
    for (const [i, [key]] of DEMO_PEOPLE.filter(([k]) => !["BR", "ID", "ED"].includes(k)).entries()) {
      const lead = leads.includes(key);
      const n = lead ? (i % 3 === 0 ? 2 : 3) : i % 3 === 0 ? 3 : i % 2 ? 2 : 1;
      const recall = [...pick(i, n).map((x) => x.split(" ").slice(0, 3).join(" ")), ...vague.slice(i % 3, i % 3 + Math.max(0, 3 - n))];
      const ratings = { los1: r(lead ? 4 : 3 + (i % 2)), los2: r(lead ? 4 : 2 + (i % 3)), rel: r(2 + (i % 3)), mgr: r(lead ? 4 : 2 + (i % 2)), ps1: r(3 + (i % 2)), ps2: r(2 + (i % 3)) };
      const rank = lead ? Object.fromEntries(strategy.pillars.map((p, j) => [pil[p.key]!, ((j + (i % 3 === 1 ? 1 : 0)) % strategy.pillars.length) + 1])) : null;
      await db.insert(pulseResponses).values({ orgId, runId: run!.id, personId: P(key)!, recall, ratings, rank });
    }
  }
  // Foundation choices linked to the key results that prove them (prototype FT_WTP, FT_HTW, FT_GR).
  for (const it of strategy.items) {
    if (!("links" in it) || !it.links) continue;
    const { krKeys, ...rest } = it.links as { krKeys?: string[] } & Record<string, unknown>;
    const [row] = await db.select().from(foundationItems).where(and(eq(foundationItems.foundationId, fnd!.id), eq(foundationItems.section, it.section as never), eq(foundationItems.key, it.key)));
    if (row) await db.update(foundationItems).set({ extra: { ...(row.extra as object), ...rest, krIds: (krKeys ?? []).map((k) => krIds[k]).filter(Boolean) } as never }).where(eq(foundationItems.id, row.id));
  }
  // Key-result check-ins from the prototype feed: the earlier value a week before, then the new one.
  for (const c of strategy.krFeed) {
    const targetId = krIds[c.kr]; if (!targetId) continue;
    const at = new Date(`${c.at}T09:00:00Z`);
    await db.insert(checkIns).values({ orgId, targetType: "key_result", targetId, authorId: P(c.by), status: c.status as never, value: c.from, note: "", next: "", week: new Date(at.getTime() - 7 * 86_400_000).toISOString().slice(0, 10), createdAt: new Date(at.getTime() - 7 * 86_400_000) });
    await db.insert(checkIns).values({ orgId, targetType: "key_result", targetId, authorId: P(c.by), status: c.status as never, value: c.to, note: c.note, next: "", week: c.at, createdAt: at });
  }
  for (const g of strategy.goals) {
    await db.insert(goals).values({ orgId, personId: P(g.person)!, name: g.name, kind: g.kind.toLowerCase() as never, keyResultId: g.kr ? krIds[g.kr] ?? null : null, due: g.due ?? null, metric: g.metric });
  }
  const st = (s: string) => s.toLowerCase().replace(/ /g, "_");
  // Prototype keys ("ini:i1", "kr:k1", "kpi:m2") → item keys ("initiative:<id>", …).
  const linkKeys = (ls: string[] | undefined) => (ls ?? []).map((l) => { const [t, k] = l.split(":") as [string, string]; const id = t === "ini" ? iniIds[k] : t === "kr" ? krIds[k] : kpiIds[k]; return id ? `${t === "ini" ? "initiative" : t === "kr" ? "key_result" : "kpi"}:${id}` : null; }).filter((x): x is string => !!x);
  type WsSeed = { code?: string; links?: string[]; milestones?: { id: string; name: string; date: string; done?: boolean }[]; budget?: { approved: number; actual: number; forecast: number }; baselineEnd?: string; gate?: { phase: "initiate" | "plan"; by: string; at: string; approver: string } };
  const workExtras = (w: WsSeed) => ({ code: w.code ?? "", links: linkKeys(w.links), milestones: w.milestones ?? [], budget: w.budget ?? null, baselineEnd: w.baselineEnd ?? null,
    gate: w.gate ? { phase: w.gate.phase, requestedBy: P(w.gate.by), requestedAt: w.gate.at, approverId: P(w.gate.approver) } : null });
  const ws: Record<string, string> = {};
  for (const w of strategy.workspaces) ws[w.key] = (await db.insert(workspaces).values({ orgId, name: w.name, ownerId: P(w.owner), status: st(w.status) as never, start: w.start, end: w.end, purpose: w.purpose,
    type: w.type as never, stage: w.stage as never, rank: w.rank, initiativeId: "initiative" in w && w.initiative ? iniIds[w.initiative] ?? null : null,
    ...workExtras(w as unknown as WsSeed) }).returning())[0]!.id;
  for (const w of strategy.workspaces) if ("parent" in w && w.parent) await db.update(workspaces).set({ parentId: ws[w.parent]! }).where(eq(workspaces.id, ws[w.key]!));
  for (const a of strategy.allocations) await db.insert(allocations).values({ orgId, workspaceId: ws[a.workspace]!, personId: a.who.startsWith("@") ? null : P(a.who), role: a.who.startsWith("@") ? a.who.slice(1) : "", pct: a.pct, from: a.from, to: a.to });
  for (const [k, v] of Object.entries(strategy.projectCapacity)) await db.update(people).set({ projectCapacity: v }).where(eq(people.id, P(k)!));
  for (const u of (strategy as unknown as { workspaceUpdates: { workspace: string; date: string; by: string; status: string; summary: string }[] }).workspaceUpdates)
    await db.insert(workspaceUpdates).values({ orgId, workspaceId: ws[u.workspace]!, authorId: P(u.by), date: u.date, status: st(u.status) as never, summary: u.summary });
  const sp: Record<string, string> = {};
  const unitByName = Object.fromEntries((await db.select({ id: units.id, name: units.name }).from(units).where(eq(units.orgId, orgId))).map((u) => [u.name, u.id]));
  for (const x of strategy.sprints) sp[x.key] = (await db.insert(sprints).values({ orgId, name: x.name, unitId: x.team ? unitByName[x.team] ?? null : null, workspaceId: x.workspace ? ws[x.workspace] ?? null : null, status: st(x.status) as never, start: x.start, end: x.end, goal: x.goal, links: linkKeys((x as { links?: string[] }).links) }).returning())[0]!.id;
  const taskIds: Record<string, string> = {};
  for (const x of strategy.tasks) {
    taskIds[x.key] = (await db.insert(tasks).values({ orgId, name: x.name, ownerId: P(x.owner), initiativeId: x.initiative ? iniIds[x.initiative] ?? null : null, workspaceId: x.workspace ? ws[x.workspace] ?? null : null, sprintId: x.sprint ? sp[x.sprint] ?? null : null, status: st(x.status) as never, priority: x.priority ? (x.priority.toLowerCase() as never) : null, estimate: x.estimate ?? null, due: x.due ?? null, focusOn: (x as { focus?: boolean }).focus ? DEMO_ORG.settings.asOf : null }).returning())[0]!.id;
  }
  const peopleByName = Object.fromEntries(DEMO_PEOPLE.map(([k, n]) => [n, person[k]!]));
  const roots: Record<string, string> = {};
  for (const [n, c] of strategy.comments.entries()) {
    const [type, key] = c.target.includes(":") ? c.target.split(":") : ["key_result", c.target];
    const targetId = type === "key_result" ? krIds[key!] : taskIds[key!] ?? key!;
    const mentions = [...c.text.matchAll(/@([A-Z][a-z]+ [A-Z]\.)/g)].map((m) => peopleByName[m[1]!]).filter(Boolean) as string[];
    const parentId = roots[c.target] ?? null;
    const [row] = await db.insert(comments).values({ orgId, targetType: type === "key_result" ? "key_result" : "task", targetId: targetId ?? c.target, parentId, authorId: P(c.by), body: c.text, mentions, createdAt: new Date(Date.parse(`${DEMO_ORG.settings.asOf}T18:00:00Z`) - (strategy.comments.length - n) * 3_600_000) }).returning();
    if (!parentId) roots[c.target] = row!.id;
  }
  const tplIds: Record<string, string> = {};
  for (const x of strategy.templates) tplIds[x.name] = (await db.insert(templates).values({ orgId, type: x.type as never, name: x.name, category: x.category, description: x.description, source: x.source, published: x.published, body: ("body" in x ? x.body : {}) as never }).returning())[0]!.id;
  const values = await db.select().from(foundationItems).where(and(eq(foundationItems.foundationId, fnd!.id), eq(foundationItems.section, "value")));
  for (const x of strategy.shoutouts) await db.insert(shoutouts).values({ orgId, fromId: P(x.from), toId: P(x.to)!, valueId: values.find((v) => v.key === x.value)?.id ?? null, text: x.text });

  const tpl: Record<string, string> = {};
  for (const [n, x] of strategy.meetingTemplates.entries()) tpl[x.key] = (await db.insert(meetingTemplates).values({ orgId, name: x.name, cadence: x.cadence, minutes: x.minutes, chair: x.chair, participants: x.participants, purpose: x.purpose, agenda: x.agenda as never, noteHeadings: (x as { noteHeadings?: string[] }).noteHeadings ?? [], sort: n }).returning())[0]!.id;
  const mtg: Record<string, string> = {};
  for (const x of strategy.meetings) mtg[x.key] = (await db.insert(meetings).values({ orgId, templateId: tpl[x.template] ?? null, name: x.name, date: x.date, time: x.time, minutes: x.minutes, chairId: P(x.chair), status: x.status as never, notes: x.notes, ratings: Object.fromEntries(Object.entries(x.ratings).map(([k, v]) => [P(k)!, v])) }).returning())[0]!.id;
  {
    // Structured notes on the six most recent past meetings that have note texts (prototype seedNotes), with marks read from the headings (mkSeed).
    const asOfN = DEMO_ORG.settings.asOf;
    const texts = (strategy as unknown as { noteTexts: Record<string, string[]> }).noteTexts;
    const past = strategy.meetings.filter((m) => m.date < asOfN && texts[m.template]).sort((a, b) => b.date.localeCompare(a.date)).slice(0, 6);
    let seq = 0;
    const mid = () => `mk${++seq}`;
    for (const [n, m] of past.entries()) {
      const heads = (strategy.meetingTemplates.find((t) => t.key === m.template) as { noteHeadings?: string[] } | undefined)?.noteHeadings ?? [];
      const sections = heads.map((h, i) => ({ heading: h, body: texts[m.template]![i] ?? "" }));
      const marks = deriveMarks(sections, mid);
      if (m.template === "t3") {
        const next = strategy.meetings.filter((x) => x.template === "t3" && x.date > m.date).sort((a, b) => a.date.localeCompare(b.date))[0];
        marks.push({ id: mid(), kind: "info", text: "Germany go-live moves from 31 Mar to 30 Apr", section: "Status and off-track items" });
        if (next) marks.push({ id: mid(), kind: "roll", text: "Sales-lead hiring waits for the salary band — take it again when HR has confirmed", section: "Decisions", to: mtg[next.key] ?? null });
      }
      await db.update(meetings).set({ noteSections: sections, noteStatus: n % 3 === 2 ? "draft" : "shared", noteBy: P(m.chair), marks }).where(eq(meetings.id, mtg[m.key]!));
    }
  }
  for (const x of strategy.actions) await db.insert(actions).values({ orgId, meetingId: x.meeting ? mtg[x.meeting] ?? null : null, title: x.title, ownerId: P(x.owner), due: x.due ?? null, status: x.status as never });
  for (const x of strategy.issues) await db.insert(issues).values({ orgId, title: x.title, raisedBy: P(x.by), rank: x.rank, votes: x.votes.map((v) => P(v)!).filter(Boolean), status: x.status as never, createdAt: x.at ? new Date(x.at) : undefined,
    templateId: (x as { template?: string }).template ? tpl[(x as { template: string }).template] ?? null : null, solution: (x as { solution?: string }).solution ?? "", solvedAt: (x as { solvedAt?: string }).solvedAt ? new Date((x as { solvedAt: string }).solvedAt) : null, solvedBy: P((x as { solvedBy?: string }).solvedBy ?? null) });

  for (const d of strategy.decisions) {
    const [type, key] = (d.link ?? ":").split(":");
    await db.insert(decisions).values({ orgId, title: d.title, status: d.status as never, proposedBy: P(d.by), ownerId: P(d.owner), decidedAt: d.decided ?? null,
      linkType: type === "kr" ? "key_result" : type === "ini" ? "initiative" : null, linkId: type === "kr" ? krIds[key!] ?? null : type === "ini" ? iniIds[key!] ?? null : null,
      votes: Object.fromEntries(Object.entries(d.votes).map(([k, v]) => [P(k)!, v])) as never, meetingId: d.meeting ? mtg[d.meeting] ?? null : null,
      // Proposed decisions were raised a few days before the as-of date (prototype: the day before its "today").
      createdAt: d.decided ? new Date(`${d.decided}T12:00:00Z`) : new Date(Date.parse(`${DEMO_ORG.settings.asOf}T12:00:00Z`) - 6 * 86_400_000) });
  }

  // Plan overview history (demo): check-ins in weeks 1–5 on targets that already have later check-ins (so nobody's latest check-in changes), and weekly plan progress.
  {
    const asOf = DEMO_ORG.settings.asOf;
    const weeks = lastWeeks(asOf, 9);
    const targets = (await db.select({ type: checkIns.targetType, id: checkIns.targetId, author: checkIns.authorId }).from(checkIns).where(eq(checkIns.orgId, orgId)));
    const STATUS = ["on_track", "at_risk", "off_track"] as const;
    let n = 0;
    for (const [w, counts] of strategy.overviewHistory.checkIns.entries()) {
      const wk = weeks[w]!;
      for (const [si, c] of counts.entries()) for (let k = 0; k < c; k++) {
        const tg = targets[n++ % targets.length]!;
        await db.insert(checkIns).values({ orgId, targetType: tg.type, targetId: tg.id, authorId: tg.author, status: STATUS[si]!, note: "", next: "", week: wk.start, createdAt: new Date(`${wk.start}T09:00:00Z`) });
      }
    }
    for (const [i, progress] of strategy.overviewHistory.progress.entries()) await db.insert(planSnapshots).values({ orgId, week: mondayOf(weeks[i]!.end), progress });
  }

  // Wave 7: governance
  for (const x of strategy.risks) {
    const [type, key] = (x.link ?? ":").split(":");
    await db.insert(risks).values({ orgId, name: x.name, category: x.category as never, ownerId: P(x.owner), likelihood: x.l, impact: x.i, prevLikelihood: x.pl, prevImpact: x.pi, mitigation: x.mitigation, status: x.status as never,
      linkType: type === "ini" ? "initiative" : type === "kpi" ? "kpi" : null, linkId: type === "ini" ? iniIds[key!] ?? null : type === "kpi" ? kpiIds[key!] ?? null : null });
  }
  for (const [n, x] of strategy.committees.entries()) {
    const [c] = await db.insert(committees).values({ orgId, name: x.name, isBoard: !!("board" in x && x.board), chairId: P(x.chair), memberIds: x.members.map((m) => P(m)!), cadence: x.cadence, charter: x.charter, sort: n }).returning();
    if ("board" in x && x.board) await db.update(meetingTemplates).set({ committeeId: c!.id }).where(eq(meetingTemplates.id, tpl.t5!));
  }
  for (const x of strategy.boardPacks) await db.insert(boardPacks).values({ orgId, name: x.name, meetingId: mtg[x.meeting] ?? null, templateId: tplIds[x.template] ?? null, sections: x.sections as never, asks: x.asks, status: x.status as never, sentAt: x.sentAt, reads: Object.fromEntries(Object.entries(x.reads).map(([k, v]) => [P(k)!, v])), preparedBy: P(x.by) });
  for (const x of strategy.investorUpdates) await db.insert(investorUpdates).values({ orgId, month: x.month, status: x.status as never, publishedAt: x.publishedAt, highlights: x.highlights, lowlights: x.lowlights, asks: x.asks, thanks: x.thanks, kpiIds: x.kpis.map((k) => kpiIds[k]!), recipients: x.recipients, opened: x.opened });

  // Prototype conversations (seedConv), dated from the as-of date.
  {
    const ids: string[] = [];
    const nextReview = strategy.meetings.filter((m) => m.template === "t3" && m.date >= DEMO_ORG.settings.asOf).sort((a, b) => a.date.localeCompare(b.date))[0];
    for (const c of strategy.conversations) {
      const [k, key] = c.target.split(":") as [string, string];
      const type = ({ ini: "initiative", kpi: "kpi", obj: "objective", kr: "key_result", meeting: "meeting" } as Record<string, string>)[k]!;
      const target = type === "initiative" ? iniIds[key] : type === "key_result" ? krIds[key] : type === "objective" ? obj[key] : type === "meeting" ? (key === "next-t3" ? mtg[nextReview!.key] : mtg[key]) : kpiIds[key];
      if (!target) continue;
      const mentions = [...c.text.matchAll(/@([A-Z][a-z]+ [A-Z]\.)/g)].map((m) => peopleByName[m[1]!]).filter(Boolean) as string[];
      const at = new Date(Date.parse(`${DEMO_ORG.settings.asOf}T${c.time}:00Z`) - c.days * 86_400_000);
      const [row] = await db.insert(comments).values({ orgId, targetType: type, targetId: target, parentId: c.re == null ? null : ids[c.re] ?? null, authorId: P(c.by), body: c.text, mentions, createdAt: at }).returning();
      ids.push(row!.id);
    }
    for (const x of strategy.tasks) if ("assignedBy" in x && x.assignedBy) await db.update(tasks).set({ createdBy: P(x.assignedBy as string), createdAt: new Date(Date.parse(`${DEMO_ORG.settings.asOf}T10:30:00Z`) - Number(x.assignedDays ?? 0) * 86_400_000) }).where(eq(tasks.id, taskIds[x.key]!));
  }
  const ref = (r: string) => { const [type, key] = r.split(":"); return type === "task" ? { type: "task", id: taskIds[key!] } : type === "obj" ? { type: "objective", id: obj[key!] } : { type: "initiative", id: iniIds[key!] }; };
  for (const d of strategy.dependencies) {
    const f = ref(d.from), to = ref(d.to);
    if (f.id && to.id) await db.insert(dependencies).values({ orgId, fromType: f.type, fromId: f.id, toType: to.type, toId: to.id, kind: d.kind as never, status: d.status as never, note: d.note, reviewOn: (d as { review?: string }).review ?? null });
  }
  // Prototype change log (D().log): what moved recently on the home dashboard.
  for (const e of strategy.events) {
    const [k, key] = e.target.split(":") as [string, string];
    const type = ({ ini: "initiative", kr: "key_result", obj: "objective" } as Record<string, string>)[k]!;
    const entityId = type === "initiative" ? iniIds[key] : type === "key_result" ? krIds[key] : obj[key];
    if (!entityId) continue;
    const at = "date" in e && e.date ? new Date(`${e.date}T10:00:00Z`) : new Date(Date.parse(`${DEMO_ORG.settings.asOf}T10:00:00Z`) - Number(e.days ?? 0) * 86_400_000);
    await db.insert(events).values({ orgId, entityType: type, entityId, actorId: P(e.by), kind: "edited", field: e.field, before: e.field === "ownerId" ? P(e.before as string | null) : e.before, after: e.field === "ownerId" ? P(e.after as string) : e.after, createdAt: at });
  }

  async function deptSnapshot(foundationId: string, unitId: string) {
    const f = (await db.select().from(foundations).where(eq(foundations.id, foundationId)))[0];
    const items = await db.select().from(foundationItems).where(eq(foundationItems.foundationId, foundationId));
    const os = await db.select().from(objectives).where(eq(objectives.unitId, unitId));
    return { foundation: f, items, objectives: os };
  }

  // Live plan is version 2 (v1 archived); the foundation's approved v3 has a snapshot.
  const snap = await takePlanSnapshot(db, orgId);
  await db.insert(planVersions).values([
    { orgId, version: 1, status: "archived", snapshot: snap, publishedBy: P("TL") },
    { orgId, version: 2, status: "live", snapshot: snap, publishedBy: P("TL") },
  ]);
  await db.insert(foundationVersions).values({ orgId, foundationId: fnd!.id, version: f.version, snapshot: { foundation: fnd, items: strategy.items }, approvedBy: P(f.approver), approvedAt: new Date(f.approvedAt) });
  await seedTeams(orgId, DEMO_ORG.settings.asOf, person, unit, krIds);
}

await seedProduct();
await seedPacks();
await seedDemo();
client.close();
