import "server-only";
import { and, desc, eq, inArray } from "drizzle-orm";
import { db } from "@/db/client";
import { tasks, kpis, events, workspaces, goals, issues, meetingTemplates, checkIns, dependencies } from "@/db/schema";
import { spendRows } from "./brief";
import { byMonth, money, reportedThrough, shareWord, yearMonths } from "@/lib/domain/brief";
import { fill } from "@/lib/domain/format";
import { getPlan } from "./strategy";
import { getPeople, getUnits } from "./queries";
import { average, initiativeTone, kpiStatus, krProgress, rollupStatus, taskTone } from "@/lib/domain/progress";
import { pace } from "@/lib/domain/pace";
import { goalHealth, smartChecks } from "@/lib/domain/goals";
import { goalProgress } from "@/lib/domain/fiveAnswers";
import { asOfDate } from "@/lib/domain/heatmap";
import type { Status } from "@/lib/domain/enums";
import type { Ctx } from "./context";

/** Item types the drawer opens. Keys are `${type}:${id}`. */
export const ITEM_TYPES = ["pillar", "objective", "key_result", "initiative", "task", "kpi", "goal", "unit", "issue"] as const;
export type ItemType = (typeof ITEM_TYPES)[number];

export type DrawerRow = { key: string; name: string; sub: string; ownerId: string | null; progress: number | null; status: Status; statusLabel: string; extra: string };
/** A detail line: label and value are ui_strings keys or plain values (`labelKey` is always a key). */
export type DrawerDetail = { labelKey: string; value: string; link?: string; personId?: string; href?: string };

/** Everything the item drawer shows for one item (prototype renderDrawer, dDetails, dChildren, dLevelList, selPanel, dActivity). */
export async function itemDetail(ctx: Ctx, key: string) {
  const [type, id] = key.split(":") as [ItemType, string];
  if (!ITEM_TYPES.includes(type) || !id) return null;
  const today = asOfDate(ctx.org.settings);
  const [plan, ppl] = await Promise.all([getPlan(ctx), getPeople(ctx.org.id)]);
  const people = Object.fromEntries(ppl.map((p) => [p.id, { name: p.name, initials: p.initials, color: p.color, title: p.title }]));
  const ts = await db.select().from(tasks).where(eq(tasks.orgId, ctx.org.id));
  const kpiRows = await db.select().from(kpis).where(eq(kpis.orgId, ctx.org.id));
  const { objectives: objs, keyResults: krs, initiatives: inis, pillars } = plan;

  // Row builders, one per level.
  const objRow = (o: (typeof objs)[number]): DrawerRow => { const r = plan.roll.obj.get(o.id)!; return { key: `objective:${o.id}`, name: o.name, sub: pillars.find((p) => p.id === o.pillarId)?.name ?? "", ownerId: o.ownerId, progress: r.progress, status: r.status, statusLabel: `status.${r.status}`, extra: o.due ?? "" }; };
  const krRow = (k: (typeof krs)[number]): DrawerRow => ({ key: `key_result:${k.id}`, name: k.name, sub: objs.find((o) => o.id === k.objectiveId)?.name ?? "", ownerId: k.ownerId, progress: plan.roll.kr.get(k.id) ?? krProgress(k), status: k.status, statusLabel: `status.${k.status}`, extra: `${k.current} / ${k.target}${k.unitLabel ? ` ${k.unitLabel}` : ""}` });
  const iniRow = (i: (typeof inis)[number]): DrawerRow => ({ key: `initiative:${i.id}`, name: i.name, sub: objs.find((o) => o.id === i.objectiveId)?.name ?? "", ownerId: i.ownerId, progress: i.progress, status: initiativeTone(i.status), statusLabel: `iniStatus.${i.status}`, extra: i.due ?? "" });
  const taskRow = (x: (typeof ts)[number]): DrawerRow => ({ key: `task:${x.id}`, name: x.name, sub: inis.find((i) => i.id === x.initiativeId)?.name ?? "", ownerId: x.ownerId, progress: null, status: taskTone(x.status), statusLabel: `taskStatus.${x.status}`, extra: x.due ?? "" });

  let name = "", sub = "", status: Status = "not_started", statusLabel = "", progress: number | null = null;
  const trail: { key: string; name: string }[] = [];
  const details: DrawerDetail[] = [];
  const levels: { level: "objective" | "key_result" | "initiative" | "task"; rows: DrawerRow[] }[] = [];
  let edit: { table: "pillars" | "objectives" | "keyResults" | "initiatives"; id: string; values: Record<string, string> } | null = null;
  const v = (x: unknown) => (x === null || x === undefined ? "" : String(x));
  /** Initiatives and portfolios (Lab › Executive brief): the key results they move and its share of the movement, next milestones, what it needs and feeds, and its money. */
  let brief: {
    krs: { key: string; name: string; status: Status; current: number; target: number; baseline: number; unitLabel: string; share: ReturnType<typeof shareWord> | null; trend: number[] }[];
    milestones: { date: string; name: string; status: Status }[];
    deps: { dir: "needs" | "feeds"; key: string; name: string; note: string }[];
    money: ReturnType<typeof money> & { through: string | null; months: ReturnType<typeof byMonth> };
  } | null = null;
  let task: { id: string; status: (typeof ts)[number]["status"]; name: string; ownerId: string | null; due: string | null; context: string } | null = null;
  const owner = (pid: string | null): DrawerDetail => ({ labelKey: "plan.col.owner", value: pid ? `${people[pid]?.name ?? ""}${people[pid]?.title ? ` · ${people[pid]!.title}` : ""}` : "—", personId: pid ?? undefined });
  const pillarOf = (o: (typeof objs)[number] | undefined) => pillars.find((p) => p.id === o?.pillarId);

  /** What a set of initiatives buys (one initiative, or a whole portfolio): key results moved (with the share when it is one initiative), next milestones, what they need and feed outside the set, and their money. */
  const briefFor = async (ids: string[], moved: (typeof krs)[number][], withShare: boolean) => {
    const set = new Set(ids);
    const [rows, cks, deps, wsAll] = await Promise.all([
      spendRows(ctx),
      db.select().from(checkIns).where(and(eq(checkIns.orgId, ctx.org.id), eq(checkIns.targetType, "key_result"))),
      db.select().from(dependencies).where(eq(dependencies.orgId, ctx.org.id)),
      ids.length ? db.select({ milestones: workspaces.milestones }).from(workspaces).where(and(eq(workspaces.orgId, ctx.org.id), inArray(workspaces.initiativeId, ids))) : Promise.resolve([]),
    ]);
    const through = reportedThrough(rows);
    const mine = rows.filter((r) => set.has(r.initiativeId));
    const planYear = (iniId: string) => rows.filter((r) => r.initiativeId === iniId).reduce((a, r) => a + r.plan, 0);
    const movers = (k: (typeof krs)[number]) => inis.filter((x) => x.keyResultId === k.id || (!x.keyResultId && x.objectiveId === k.objectiveId));
    const nameOf = (type: string, oid: string) => type === "initiative" ? inis.find((x) => x.id === oid)?.name : type === "task" ? ts.find((x) => x.id === oid)?.name : type === "objective" ? objs.find((x) => x.id === oid)?.name : undefined;
    const inSet = (type: string, oid: string) => (type === "initiative" && set.has(oid)) || (type === "task" && set.has(ts.find((x) => x.id === oid)?.initiativeId ?? ""));
    // Milestones from their workspaces; without any, their next open tasks with a due date.
    const wsMs = wsAll.flatMap((w) => w.milestones).filter((m) => !m.done);
    const ms = (wsMs.length ? wsMs : ts.filter((x) => x.initiativeId && set.has(x.initiativeId) && x.status !== "done" && x.due).map((x) => ({ name: x.name, date: x.due! }))).sort((a, b) => a.date.localeCompare(b.date));
    return {
      krs: moved.map((k) => {
        const total = movers(k).reduce((a, x) => a + planYear(x.id), 0);
        const pts = cks.filter((c) => c.targetId === k.id && c.value != null).sort((a, b) => a.week.localeCompare(b.week)).map((c) => c.value!);
        const own = ids.reduce((a, x) => a + planYear(x), 0);
        return { key: `key_result:${k.id}`, name: k.name, status: k.status, current: k.current, target: k.target, baseline: k.baseline, unitLabel: k.unitLabel,
          share: withShare ? shareWord(total ? own / total : 1 / Math.max(1, movers(k).length)) : null, trend: [k.baseline, ...pts, k.current] };
      }),
      milestones: ms.slice(0, 3).map((m, n) => ({ date: m.date, name: m.name, status: (m.date < today ? "off_track" : n === 0 ? "on_track" : "not_started") as Status })),
      deps: deps.flatMap((d): { dir: "needs" | "feeds"; key: string; name: string; note: string }[] => {
        const from = inSet(d.fromType, d.fromId) && d.fromType === "initiative", to = inSet(d.toType, d.toId) && d.toType === "initiative";
        if (from && !inSet(d.toType, d.toId) && nameOf(d.toType, d.toId)) return [{ dir: d.kind === "blocks" ? "feeds" : "needs", key: `${d.toType}:${d.toId}`, name: nameOf(d.toType, d.toId)!, note: d.note }];
        if (to && !inSet(d.fromType, d.fromId) && nameOf(d.fromType, d.fromId)) return [{ dir: d.kind === "blocks" ? "needs" : "feeds", key: `${d.fromType}:${d.fromId}`, name: nameOf(d.fromType, d.fromId)!, note: d.note }];
        return [];
      }),
      money: { ...money(mine, through), through, months: byMonth(mine, yearMonths(through ?? today.slice(0, 7))) },
    };
  };

  if (type === "pillar") {
    const p = pillars.find((x) => x.id === id); if (!p) return null;
    const r = plan.roll.pillar.get(p.id)!;
    const os = objs.filter((o) => o.pillarId === p.id);
    const oIds = new Set(os.map((o) => o.id));
    name = p.name; sub = p.description; status = r.status; statusLabel = `status.${r.status}`; progress = r.progress;
    details.push(owner(p.ownerId));
    levels.push({ level: "objective", rows: os.map(objRow) }, { level: "key_result", rows: krs.filter((k) => oIds.has(k.objectiveId)).map(krRow) }, { level: "initiative", rows: inis.filter((i) => oIds.has(i.objectiveId)).map(iniRow) });
    brief = await briefFor(inis.filter((i) => oIds.has(i.objectiveId)).map((i) => i.id), krs.filter((k) => oIds.has(k.objectiveId)), false);
    edit = { table: "pillars", id, values: { name: p.name, description: p.description, ownerId: v(p.ownerId) } };
  } else if (type === "objective") {
    const o = objs.find((x) => x.id === id); if (!o) return null;
    const r = plan.roll.obj.get(o.id)!;
    const pl = pillarOf(o);
    if (pl) trail.push({ key: `pillar:${pl.id}`, name: pl.name });
    name = o.name; sub = pl?.name ?? ""; status = r.status; statusLabel = `status.${r.status}`; progress = r.progress;
    details.push(owner(o.ownerId), { labelKey: "plan.f.pillar", value: pl?.name ?? "—", link: pl ? `pillar:${pl.id}` : undefined }, { labelKey: "plan.f.due", value: o.due ?? "—" });
    const sup = objs.find((x) => x.id === o.supportsId); if (sup) details.push({ labelKey: "drawer.supports", value: sup.name, link: `objective:${sup.id}` });
    const iIds = new Set(inis.filter((i) => i.objectiveId === id).map((i) => i.id));
    levels.push({ level: "key_result", rows: krs.filter((k) => k.objectiveId === id).map(krRow) }, { level: "initiative", rows: inis.filter((i) => i.objectiveId === id).map(iniRow) }, { level: "task", rows: ts.filter((x) => x.initiativeId && iIds.has(x.initiativeId)).map(taskRow) });
    edit = { table: "objectives", id, values: { name: o.name, ownerId: v(o.ownerId), pillarId: v(o.pillarId), due: v(o.due) } };
  } else if (type === "key_result") {
    const k = krs.find((x) => x.id === id); if (!k) return null;
    const o = objs.find((x) => x.id === k.objectiveId); const pl = pillarOf(o);
    if (pl) trail.push({ key: `pillar:${pl.id}`, name: pl.name });
    if (o) trail.push({ key: `objective:${o.id}`, name: o.name });
    name = k.name; sub = `${k.current} / ${k.target}${k.unitLabel ? ` ${k.unitLabel}` : ""}`; status = k.status; statusLabel = `status.${k.status}`; progress = plan.roll.kr.get(k.id) ?? krProgress(k);
    details.push(owner(k.ownerId), { labelKey: "drawer.baseline", value: String(k.baseline) }, { labelKey: "drawer.current", value: String(k.current) }, { labelKey: "plan.col.target", value: `${k.target}${k.unitLabel ? ` ${k.unitLabel}` : ""}` });
    const its = inis.filter((i) => i.keyResultId === id || (!i.keyResultId && i.objectiveId === k.objectiveId));
    const iIds = new Set(its.map((i) => i.id));
    levels.push({ level: "initiative", rows: its.map(iniRow) }, { level: "task", rows: ts.filter((x) => x.initiativeId && iIds.has(x.initiativeId)).map(taskRow) });
    edit = { table: "keyResults", id, values: { name: k.name, ownerId: v(k.ownerId), baseline: v(k.baseline), current: v(k.current), target: v(k.target), unitLabel: k.unitLabel, status: k.status } };
  } else if (type === "initiative") {
    const i = inis.find((x) => x.id === id); if (!i) return null;
    const o = objs.find((x) => x.id === i.objectiveId); const pl = pillarOf(o);
    if (pl) trail.push({ key: `pillar:${pl.id}`, name: pl.name });
    if (o) trail.push({ key: `objective:${o.id}`, name: o.name });
    name = i.name; sub = o?.name ?? ""; status = initiativeTone(i.status); statusLabel = `iniStatus.${i.status}`; progress = i.progress;
    const kr = krs.find((k) => k.id === i.keyResultId);
    details.push(owner(i.ownerId), { labelKey: "plan.col.objective", value: o?.name ?? "—", link: o ? `objective:${o.id}` : undefined });
    if (kr) details.push({ labelKey: "ini.keyResult", value: kr.name, link: `key_result:${kr.id}` });
    details.push({ labelKey: "ws.dates", value: `${i.start ?? "—"} – ${i.due ?? "—"}` });
    const ws = await db.select({ id: workspaces.id, name: workspaces.name }).from(workspaces).where(and(eq(workspaces.orgId, ctx.org.id), eq(workspaces.initiativeId, id)));
    if (ws[0]) details.push({ labelKey: "work.workspace", value: ws[0].name });
    levels.push({ level: "task", rows: ts.filter((x) => x.initiativeId === id).map(taskRow) });
    brief = await briefFor([id], kr ? [kr] : krs.filter((k) => k.objectiveId === i.objectiveId), true);
    edit = { table: "initiatives", id, values: { name: i.name, ownerId: v(i.ownerId), status: i.status, progress: v(i.progress), start: v(i.start), due: v(i.due), overrideReason: v(i.overrideReason) } };
  } else if (type === "task") {
    const x = ts.find((y) => y.id === id); if (!x) return null;
    const i = inis.find((y) => y.id === x.initiativeId); const o = objs.find((y) => y.id === i?.objectiveId);
    if (o) trail.push({ key: `objective:${o.id}`, name: o.name });
    if (i) trail.push({ key: `initiative:${i.id}`, name: i.name });
    name = x.name; sub = i?.name ?? ""; status = taskTone(x.status); statusLabel = `taskStatus.${x.status}`;
    details.push(owner(x.ownerId), { labelKey: "plan.f.due", value: x.due ?? "—" });
    if (i) details.push({ labelKey: "entity.initiative", value: i.name, link: `initiative:${i.id}` });
    task = { id: x.id, status: x.status, name: x.name, ownerId: x.ownerId, due: x.due, context: i?.name ?? "" };
  } else if (type === "unit") {
    // A unit's plan (Map › Plans card): its objectives and what hangs under them; the company plan for the top unit.
    const units = await getUnits(ctx.org.id);
    const u = units.find((x) => x.id === id); if (!u) return null;
    const parent = units.find((x) => x.id === u.parentId);
    if (parent) trail.push({ key: `unit:${parent.id}`, name: parent.name });
    const os = objs.filter((o) => (u.parentId ? o.unitId === id : !o.unitId));
    const oIds = new Set(os.map((o) => o.id));
    const rolled = os.map((o) => plan.roll.obj.get(o.id)!);
    name = u.name; sub = ctx.t[`unitType.${u.type}`] ?? u.type; status = rollupStatus(rolled.map((r) => r.status)); statusLabel = `status.${status}`; progress = os.length ? average(rolled.map((r) => r.progress)) : null;
    details.push({ ...owner(u.leadId), labelKey: "ud.col.lead" }, { labelKey: "ud.col.people", value: u.headcount.toLocaleString("en-GB") }, { labelKey: "drawer.level.objective", value: String(os.length) });
    if (u.parentId && os.length) details.push({ labelKey: "drawer.aligned", value: `${Math.round((os.filter((o) => o.supportsId).length / os.length) * 100)} %` });
    details.push({ labelKey: "drawer.plan", value: ctx.t["drawer.openPlan"] ?? "", href: u.parentId ? `strategy/plan?unit=${id}` : "strategy/plan" },
      { labelKey: "drawer.foundation", value: ctx.t["drawer.openFoundation"] ?? "", href: u.parentId ? `strategy/foundation?unit=${id}` : "strategy/foundation" });
    levels.push({ level: "objective", rows: os.map(objRow) }, { level: "key_result", rows: krs.filter((k) => oIds.has(k.objectiveId)).map(krRow) }, { level: "initiative", rows: inis.filter((i) => oIds.has(i.objectiveId)).map(iniRow) });
  } else if (type === "issue") {
    // An issue from Meetings › Issues (prototype xIss): who raised it and when, the meeting, priority, votes, the solution.
    const [x] = await db.select().from(issues).where(and(eq(issues.orgId, ctx.org.id), eq(issues.id, id)));
    if (!x) return null;
    const [tp] = x.templateId ? await db.select({ name: meetingTemplates.name }).from(meetingTemplates).where(eq(meetingTemplates.id, x.templateId)) : [];
    name = x.title; sub = tp?.name ?? ""; status = x.status === "solved" ? "completed" : x.rank ? "at_risk" : "not_started"; statusLabel = `issStatus.${x.status}`;
    details.push({ ...owner(x.raisedBy), labelKey: "iss.raisedBy" }, { labelKey: "iss.raised", value: x.createdAt.toISOString().slice(0, 10) }, { labelKey: "iss.meeting", value: tp?.name ?? "—" },
      { labelKey: "iss.priority", value: x.rank ? fill(ctx.t["iss.topN"] ?? "", { n: x.rank }) : ctx.t["iss.notSet"] ?? "" },
      { labelKey: "iss.votes", value: `${x.votes.length}${x.votes.length ? ` · ${x.votes.map((p) => people[p]?.name ?? "").join(", ")}` : ""}` });
    if (x.status === "solved") details.push({ labelKey: "iss.solution", value: x.solution || "—" });
  } else if (type === "goal") {
    const [g] = await db.select().from(goals).where(and(eq(goals.orgId, ctx.org.id), eq(goals.id, id)));
    if (!g) return null;
    const p = goalProgress(g.metric); const st = goalHealth(p, g.due, today);
    const kr = krs.find((k) => k.id === g.keyResultId);
    const unit = g.metric.unit ? ` ${g.metric.unit}` : "";
    name = g.name; sub = `${g.metric.label} · ${g.metric.current}${unit} / ${g.metric.target}${unit}`; status = st; statusLabel = `status.${st}`; progress = p;
    details.push(owner(g.personId), { labelKey: "goals.kind", value: ctx.t[`goalKind.${g.kind}`] ?? g.kind }, { labelKey: "goals.linkedTo", value: kr?.name ?? "—", link: kr ? `key_result:${kr.id}` : undefined }, { labelKey: "goals.deadline", value: g.due ?? "—" });
    const sm = smartChecks({ name: g.name, kind: g.kind, keyResultId: g.keyResultId, due: g.due, metric: g.metric });
    for (const c of sm.checks) details.push({ labelKey: `goals.check.${c.key}`, value: ctx.t[c.ok ? "goals.check.ok" : "goals.check.no"] ?? "" });
  } else {
    const k = kpiRows.find((y) => y.id === id); if (!k) return null;
    const o = objs.find((y) => y.id === k.objectiveId);
    if (o) trail.push({ key: `objective:${o.id}`, name: o.name });
    const st = kpiStatus(k);
    name = k.name; sub = `${k.value} / ${k.target}${k.unitLabel ? ` ${k.unitLabel}` : ""}`; status = st; statusLabel = `status.${st}`;
    details.push(owner(k.ownerId), { labelKey: "drawer.current", value: `${k.value}${k.unitLabel ? ` ${k.unitLabel}` : ""}` }, { labelKey: "plan.col.target", value: `${k.target}${k.unitLabel ? ` ${k.unitLabel}` : ""}` }, { labelKey: "kpi.frequency", value: k.frequency || "—" });
    if (o) details.push({ labelKey: "kpi.drives", value: o.name, link: `objective:${o.id}` });
  }

  const evs = await db.select().from(events).where(and(eq(events.orgId, ctx.org.id), inArray(events.entityId, [id]))).orderBy(desc(events.createdAt)).limit(8);
  return {
    key, type, id, name, sub, status, statusLabel, progress, trail, details, levels, edit, task, brief,
    pace: progress != null && type !== "task" && type !== "kpi" ? pace(progress, today) : null,
    activity: evs.map((e) => ({ id: e.id, at: e.createdAt.toISOString().slice(0, 10), actorId: e.actorId, kind: e.kind, field: e.field })),
    people,
    options: { people: ppl.map((p) => ({ value: p.id, label: p.name })), pillars: pillars.map((p) => ({ value: p.id, label: p.name })) },
  };
}
export type ItemDetailVM = NonNullable<Awaited<ReturnType<typeof itemDetail>>>;
