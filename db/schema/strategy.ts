import { sqliteTable, text, integer, real, index, uniqueIndex } from "drizzle-orm/sqlite-core";
import { sql } from "drizzle-orm";
import { orgs, units, people } from "./app";
import { STATUSES, INITIATIVE_STATUSES, FOUNDATION_STATUSES, FOUNDATION_SECTIONS, PLAN_VERSION_STATUSES, EVENT_KINDS, PLAN_STAGES } from "../../lib/domain/enums";

const now = () => sql`(unixepoch('subsec') * 1000)`;
const base = () => ({
  id: text("id").primaryKey().$defaultFn(() => crypto.randomUUID()),
  orgId: text("org_id").notNull().references(() => orgs.id, { onDelete: "cascade" }),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull().default(now()),
  createdBy: text("created_by"),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull().default(now()),
});
const owner = () => text("owner_id").references(() => people.id, { onDelete: "set null" });

/** One per company (unit_id null) and per department. */
export const foundations = sqliteTable("foundations", {
  ...base(),
  unitId: text("unit_id").references(() => units.id, { onDelete: "cascade" }),
  title: text("title").notNull().default(""),
  purpose: text("purpose").notNull().default(""),
  vision: text("vision").notNull().default(""),
  mission: text("mission").notNull().default(""),
  charter: text("charter").notNull().default(""),
  status: text("status", { enum: FOUNDATION_STATUSES }).notNull().default("none"),
  version: integer("version").notNull().default(1),
  approverId: text("approver_id").references(() => people.id, { onDelete: "set null" }),
  approvedAt: integer("approved_at", { mode: "timestamp_ms" }),
});

export type ItemExtra = { time?: string; budget?: string; focus?: string; now?: boolean; base?: number; current?: number; target?: number; baseLabel?: string; currentLabel?: string; targetLabel?: string } & import("@/lib/domain/foundationStatus").ItemLinks;

/** Rows for every list in a foundation (where to play, how we win, horizons, values, guardrails, ambition, our part). */
export const foundationItems = sqliteTable("foundation_items", {
  ...base(),
  foundationId: text("foundation_id").notNull().references(() => foundations.id, { onDelete: "cascade" }),
  section: text("section", { enum: FOUNDATION_SECTIONS }).notNull(),
  key: text("key").notNull().default(""),
  text: text("text").notNull().default(""),
  value: text("value").notNull().default(""),
  pillarId: text("pillar_id"),
  extra: text("extra", { mode: "json" }).$type<ItemExtra>().notNull().default({}),
  sort: integer("sort").notNull().default(0),
}, (t) => [index("fi_foundation").on(t.foundationId)]);

export const foundationVersions = sqliteTable("foundation_versions", {
  ...base(),
  foundationId: text("foundation_id").notNull().references(() => foundations.id, { onDelete: "cascade" }),
  version: integer("version").notNull(),
  snapshot: text("snapshot", { mode: "json" }).$type<unknown>().notNull(),
  submittedBy: text("submitted_by"),
  approvedBy: text("approved_by"),
  approvedAt: integer("approved_at", { mode: "timestamp_ms" }),
});

export const pillars = sqliteTable("pillars", {
  ...base(),
  name: text("name").notNull(),
  description: text("description").notNull().default(""),
  ownerId: owner(),
  sort: integer("sort").notNull().default(0),
});

export const objectives = sqliteTable("objectives", {
  ...base(),
  name: text("name").notNull(),
  ownerId: owner(),
  pillarId: text("pillar_id").references(() => pillars.id, { onDelete: "set null" }),
  unitId: text("unit_id").references(() => units.id, { onDelete: "cascade" }),
  supportsId: text("supports_id"),
  runTheBusiness: integer("run_the_business", { mode: "boolean" }).notNull().default(false),
  due: text("due"),
  /** Planning board stage (idea · draft · review · approved); null = live. */
  stage: text("stage", { enum: PLAN_STAGES }),
  sort: integer("sort").notNull().default(0),
}, (t) => [index("obj_pillar").on(t.pillarId)]);

export const keyResults = sqliteTable("key_results", {
  ...base(),
  objectiveId: text("objective_id").notNull().references(() => objectives.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  ownerId: owner(),
  baseline: real("baseline").notNull().default(0),
  current: real("current").notNull().default(0),
  target: real("target").notNull().default(0),
  unitLabel: text("unit_label").notNull().default(""),
  status: text("status", { enum: STATUSES }).notNull().default("not_started"),
  checkedIn: integer("checked_in", { mode: "boolean" }).notNull().default(false),
  history: text("history", { mode: "json" }).$type<number[]>().notNull().default([]),
  sort: integer("sort").notNull().default(0),
  /** Lead (a driver you can act on now) or lag (the outcome); a lag result can name the lead measure that drives it (key result or KPI id). */
  kind: text("kind", { enum: ["lead", "lag"] }),
  leadId: text("lead_id"),
  /** Planning board stage (idea · draft · review · approved); null = live. */
  stage: text("stage", { enum: PLAN_STAGES }),
}, (t) => [index("kr_objective").on(t.objectiveId)]);

/** Strategy pulse (Health › Priority recall): a short survey run, e.g. once a quarter. */
export const pulseRuns = sqliteTable("pulse_runs", {
  ...base(),
  label: text("label").notNull(),
  at: text("at").notNull(),
});
/** One person's answers: the priorities they recall (free text), 1–5 ratings, and leaders' ranking of the pillars. */
export const pulseResponses = sqliteTable("pulse_responses", {
  ...base(),
  runId: text("run_id").notNull().references(() => pulseRuns.id, { onDelete: "cascade" }),
  personId: text("person_id").notNull().references(() => people.id, { onDelete: "cascade" }),
  recall: text("recall", { mode: "json" }).$type<string[]>().notNull().default([]),
  ratings: text("ratings", { mode: "json" }).$type<Record<string, number>>().notNull().default({}),
  rank: text("rank", { mode: "json" }).$type<Record<string, number> | null>(),
});

/** Retrospective on a finished initiative or a quarter (Health › Learning loop): planned, what happened, why, what we change. */
export const retrospectives = sqliteTable("retrospectives", {
  ...base(),
  targetType: text("target_type").notNull(),
  targetId: text("target_id").notNull(),
  authorId: text("author_id").references(() => people.id, { onDelete: "set null" }),
  planned: text("planned").notNull().default(""),
  happened: text("happened").notNull().default(""),
  why: text("why").notNull().default(""),
  change: text("change").notNull().default(""),
});

export const initiatives = sqliteTable("initiatives", {
  ...base(),
  objectiveId: text("objective_id").notNull().references(() => objectives.id, { onDelete: "cascade" }),
  keyResultId: text("key_result_id").references(() => keyResults.id, { onDelete: "set null" }),
  name: text("name").notNull(),
  ownerId: owner(),
  status: text("status", { enum: INITIATIVE_STATUSES }).notNull().default("not_started"),
  overrideReason: text("override_reason"),
  progress: integer("progress").notNull().default(0),
  start: text("start"),
  due: text("due"),
  /** Planning board stage (idea · draft · review · approved); null = live. */
  stage: text("stage", { enum: PLAN_STAGES }),
  sort: integer("sort").notNull().default(0),
}, (t) => [index("ini_objective").on(t.objectiveId)]);

/** Money per initiative per month (Lab › Executive brief): planned and actual spend in k€; actual is null until the month is reported. */
export const initiativeSpend = sqliteTable("initiative_spend", {
  ...base(),
  initiativeId: text("initiative_id").notNull().references(() => initiatives.id, { onDelete: "cascade" }),
  /** YYYY-MM */
  month: text("month").notNull(),
  plan: real("plan").notNull().default(0),
  actual: real("actual"),
}, (t) => [index("spend_initiative").on(t.initiativeId)]);

export const planVersions = sqliteTable("plan_versions", {
  ...base(),
  version: integer("version").notNull(),
  status: text("status", { enum: PLAN_VERSION_STATUSES }).notNull(),
  snapshot: text("snapshot", { mode: "json" }).$type<unknown>().notNull(),
  publishedBy: text("published_by"),
});

/** Append-only change log. Drives History and "what changed". */
export const events = sqliteTable("events", {
  ...base(),
  entityType: text("entity_type").notNull(),
  entityId: text("entity_id").notNull(),
  unitId: text("unit_id"),
  actorId: text("actor_id"),
  kind: text("kind", { enum: EVENT_KINDS }).notNull(),
  section: text("section"),
  field: text("field"),
  before: text("before", { mode: "json" }).$type<unknown>(),
  after: text("after", { mode: "json" }).$type<unknown>(),
  version: integer("version"),
  note: text("note"),
}, (t) => [index("events_entity").on(t.entityType, t.entityId)]);

/** Weekly check-ins on key results, objectives and initiatives. */
export const checkIns = sqliteTable("check_ins", {
  ...base(),
  targetType: text("target_type").notNull(),
  targetId: text("target_id").notNull(),
  authorId: text("author_id").references(() => people.id, { onDelete: "set null" }),
  status: text("status", { enum: STATUSES }).notNull(),
  value: real("value"),
  confidence: integer("confidence"),
  note: text("note").notNull().default(""),
  next: text("next").notNull().default(""),
  week: text("week").notNull(),
  /** Status before this check-in (for "what changed since last week"). */
  prevStatus: text("prev_status", { enum: STATUSES }),
}, (t) => [index("ck_target").on(t.targetType, t.targetId)]);

export const kpis = sqliteTable("kpis", {
  ...base(),
  name: text("name").notNull(),
  unitLabel: text("unit_label").notNull().default(""),
  baseline: real("baseline").notNull().default(0),
  value: real("value").notNull().default(0),
  target: real("target").notNull().default(0),
  direction: text("direction", { enum: ["up", "down"] }).notNull().default("up"),
  band: real("band").notNull().default(0),
  objectiveId: text("objective_id").references(() => objectives.id, { onDelete: "set null" }),
  ownerId: owner(),
  frequency: text("frequency").notNull().default(""),
  history: text("history", { mode: "json" }).$type<number[]>().notNull().default([]),
  source: text("source", { mode: "json" }).$type<Record<string, string>>().notNull().default({}),
});

/** Weekly snapshot of plan progress (the Plan overview's "Plan delivered" line). One row per org and week (Monday). */
export const planSnapshots = sqliteTable("plan_snapshots", {
  ...base(),
  week: text("week").notNull(),
  progress: integer("progress").notNull(),
}, (t) => [uniqueIndex("plan_snapshots_week").on(t.orgId, t.week)]);
