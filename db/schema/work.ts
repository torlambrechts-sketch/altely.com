import { sqliteTable, text, integer, real, index } from "drizzle-orm/sqlite-core";
import { sql } from "drizzle-orm";
import { orgs, people, units } from "./app";
import { initiatives, keyResults, foundationItems } from "./strategy";
import { STATUSES, TASK_STATUSES, PRIORITIES, SPRINT_STATUSES, GOAL_KINDS, TEMPLATE_TYPES, WORKSPACE_STAGES, WORKSPACE_TYPES } from "../../lib/domain/enums";

const now = () => sql`(unixepoch('subsec') * 1000)`;
const base = () => ({
  id: text("id").primaryKey().$defaultFn(() => crypto.randomUUID()),
  orgId: text("org_id").notNull().references(() => orgs.id, { onDelete: "cascade" }),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull().default(now()),
  createdBy: text("created_by"),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull().default(now()),
});

export type GoalMetric = { label: string; unit: string; base: number; current: number; target: number };

export const goals = sqliteTable("goals", {
  ...base(),
  personId: text("person_id").notNull().references(() => people.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  kind: text("kind", { enum: GOAL_KINDS }).notNull().default("performance"),
  keyResultId: text("key_result_id").references(() => keyResults.id, { onDelete: "set null" }),
  due: text("due"),
  metric: text("metric", { mode: "json" }).$type<GoalMetric>().notNull(),
  milestones: text("milestones", { mode: "json" }).$type<{ name: string; done: boolean }[]>().notNull().default([]),
}, (t) => [index("goals_person").on(t.personId)]);

/** Comments on any item; @mentions are stored as person ids. Replies point at the thread's first comment. */
export const comments = sqliteTable("comments", {
  ...base(),
  targetType: text("target_type").notNull(),
  targetId: text("target_id").notNull(),
  parentId: text("parent_id"),
  authorId: text("author_id").references(() => people.id, { onDelete: "set null" }),
  body: text("body").notNull(),
  mentions: text("mentions", { mode: "json" }).$type<string[]>().notNull().default([]),
}, (t) => [index("comments_target").on(t.targetType, t.targetId)]);

export const shoutouts = sqliteTable("shoutouts", {
  ...base(),
  fromId: text("from_id").references(() => people.id, { onDelete: "set null" }),
  toId: text("to_id").notNull().references(() => people.id, { onDelete: "cascade" }),
  valueId: text("value_id").references(() => foundationItems.id, { onDelete: "set null" }),
  text: text("text").notNull(),
});

export const templates = sqliteTable("templates", {
  ...base(),
  type: text("type", { enum: TEMPLATE_TYPES }).notNull(),
  name: text("name").notNull(),
  category: text("category").notNull().default(""),
  description: text("description").notNull().default(""),
  source: text("source").notNull().default("company"),
  published: integer("published", { mode: "boolean" }).notNull().default(false),
  body: text("body", { mode: "json" }).$type<unknown>().notNull().default({}),
});

export const workspaces = sqliteTable("workspaces", {
  ...base(),
  name: text("name").notNull(),
  ownerId: text("owner_id").references(() => people.id, { onDelete: "set null" }),
  status: text("status", { enum: STATUSES }).notNull().default("on_track"),
  start: text("start"),
  end: text("end"),
  purpose: text("purpose").notNull().default(""),
  /** Portfolio: programme or project, stage, priority rank (1 = first) and parent programme. */
  type: text("type", { enum: WORKSPACE_TYPES }).notNull().default("project"),
  stage: text("stage", { enum: WORKSPACE_STAGES }).notNull().default("in_delivery"),
  rank: integer("rank").notNull().default(99),
  parentId: text("parent_id"),
  initiativeId: text("initiative_id"),
});

/** Portfolio allocations: share of a person's time (or an unfilled role) on a workspace, month from–to (YYYY-MM). */
export const allocations = sqliteTable("allocations", {
  ...base(),
  workspaceId: text("workspace_id").notNull().references(() => workspaces.id, { onDelete: "cascade" }),
  personId: text("person_id").references(() => people.id, { onDelete: "cascade" }),
  role: text("role").notNull().default(""),
  pct: integer("pct").notNull(),
  from: text("from").notNull(),
  to: text("to").notNull(),
});

export const sprints = sqliteTable("sprints", {
  ...base(),
  name: text("name").notNull(),
  unitId: text("unit_id").references(() => units.id, { onDelete: "set null" }),
  workspaceId: text("workspace_id").references(() => workspaces.id, { onDelete: "set null" }),
  status: text("status", { enum: SPRINT_STATUSES }).notNull().default("planned"),
  start: text("start"),
  end: text("end"),
  goal: text("goal").notNull().default(""),
});

export const tasks = sqliteTable("tasks", {
  ...base(),
  name: text("name").notNull(),
  ownerId: text("owner_id").references(() => people.id, { onDelete: "set null" }),
  initiativeId: text("initiative_id").references(() => initiatives.id, { onDelete: "set null" }),
  workspaceId: text("workspace_id").references(() => workspaces.id, { onDelete: "set null" }),
  sprintId: text("sprint_id").references(() => sprints.id, { onDelete: "set null" }),
  status: text("status", { enum: TASK_STATUSES }).notNull().default("to_do"),
  priority: text("priority", { enum: PRIORITIES }),
  estimate: real("estimate"),
  due: text("due"),
  /** Day the owner plans to do it (My week). */
  plannedOn: text("planned_on"),
}, (t) => [index("tasks_owner").on(t.ownerId)]);

/** Decisions (Health › Decisions): proposed, then approved or rejected, with votes. */
export const decisions = sqliteTable("decisions", {
  ...base(),
  title: text("title").notNull(),
  status: text("status", { enum: ["proposed", "approved", "rejected"] }).notNull().default("proposed"),
  proposedBy: text("proposed_by").references(() => people.id, { onDelete: "set null" }),
  ownerId: text("owner_id").references(() => people.id, { onDelete: "set null" }),
  decidedAt: text("decided_at"),
  linkType: text("link_type"),
  linkId: text("link_id"),
  votes: text("votes", { mode: "json" }).$type<Record<string, "for" | "against" | "abstain">>().notNull().default({}),
  meetingId: text("meeting_id"),
  /** Decide-by date. */
  due: text("due"),
});

/** Dependencies between plan items: `from` blocks / depends on `to`. Broken = the dependency is late or failing. */
export const dependencies = sqliteTable("dependencies", {
  ...base(),
  fromType: text("from_type").notNull(),
  fromId: text("from_id").notNull(),
  toType: text("to_type").notNull(),
  toId: text("to_id").notNull(),
  kind: text("kind", { enum: ["blocks", "depends_on"] }).notNull(),
  status: text("status", { enum: ["active", "broken", "resolved"] }).notNull().default("active"),
  note: text("note").notNull().default(""),
});

/** Strategy framework packs (product-level): level names, meetings and scorecard per framework. */
export const frameworkPacks = sqliteTable("framework_packs", {
  id: text("id").primaryKey().$defaultFn(() => crypto.randomUUID()),
  key: text("key").notNull().unique(),
  name: text("name").notNull(),
  tag: text("tag").notNull().default(""),
  description: text("description").notNull().default(""),
  /** level → [singular, plural]: ambition, pillar, obj, kr, ini, task, kpi */
  levels: text("levels", { mode: "json" }).$type<Record<string, [string, string]>>().notNull(),
  meetings: text("meetings", { mode: "json" }).$type<string[]>().notNull().default([]),
  scorecard: text("scorecard").notNull().default(""),
  /** Levels the framework does not show in the cascade (kept as tags), e.g. ["pillar"] for OKR. */
  hide: text("hide", { mode: "json" }).$type<string[]>().notNull().default([]),
  /** How the plan is grouped: pillars, or the four Balanced Scorecard perspectives. */
  grouping: text("grouping", { enum: ["pillar", "perspective"] }).notNull().default("pillar"),
  /** How often the scorecard is checked. */
  cadence: text("cadence", { enum: ["Daily", "Weekly", "Monthly", "Quarterly"] }).notNull().default("Monthly"),
  /** Meeting templates the framework adds when applied (operating rhythm). */
  rhythm: text("rhythm", { mode: "json" }).$type<FrameworkMeeting[]>().notNull().default([]),
  /** Short lines for "What is added", "Best for", foundation, the step after applying, a one-line summary and what only this framework has. */
  extras: text("extras", { mode: "json" }).$type<string[]>().notNull().default([]),
  bestFor: text("best_for").notNull().default(""),
  foundation: text("foundation").notNull().default(""),
  afterApply: text("after_apply").notNull().default(""),
  summary: text("summary").notNull().default(""),
  unique: text("unique_points", { mode: "json" }).$type<string[]>().notNull().default([]),
  sort: integer("sort").notNull().default(0),
});

export type FrameworkMeeting = { name: string; cadence: "Daily" | "Weekly" | "Monthly" | "Quarterly"; minutes: number; agenda: { title: string; minutes: number }[] };

export type AgendaItem = { title: string; minutes: number; kind: "info" | "review" | "plan" | "decide"; source: "" | "krs" | "kpis" | "tasks" | "risks" | "issues" | "actions" | "scorecard" };

/** Meeting templates (operating rhythm): cadence, chair, purpose and agenda. */
export const meetingTemplates = sqliteTable("meeting_templates", {
  ...base(),
  name: text("name").notNull(),
  cadence: text("cadence").notNull().default("Weekly"),
  minutes: integer("minutes").notNull().default(30),
  chair: text("chair").notNull().default(""),
  participants: text("participants").notNull().default(""),
  purpose: text("purpose").notNull().default(""),
  agenda: text("agenda", { mode: "json" }).$type<AgendaItem[]>().notNull().default([]),
  sort: integer("sort").notNull().default(0),
  /** Governance: the board or committee this meeting series belongs to. */
  committeeId: text("committee_id"),
});

export const meetings = sqliteTable("meetings", {
  ...base(),
  templateId: text("template_id").references(() => meetingTemplates.id, { onDelete: "set null" }),
  name: text("name").notNull(),
  date: text("date").notNull(),
  time: text("time").notNull().default(""),
  minutes: integer("minutes").notNull().default(30),
  chairId: text("chair_id").references(() => people.id, { onDelete: "set null" }),
  status: text("status", { enum: ["planned", "held", "cancelled"] }).notNull().default("planned"),
  notes: text("notes").notNull().default(""),
  ratings: text("ratings", { mode: "json" }).$type<Record<string, number>>().notNull().default({}),
}, (t) => [index("meetings_date").on(t.date)]);

export const actions = sqliteTable("actions", {
  ...base(),
  meetingId: text("meeting_id").references(() => meetings.id, { onDelete: "set null" }),
  title: text("title").notNull(),
  ownerId: text("owner_id").references(() => people.id, { onDelete: "set null" }),
  due: text("due"),
  status: text("status", { enum: ["open", "done"] }).notNull().default("open"),
});

/** Issues list: raised, ranked, then solved (who and when). */
export const issues = sqliteTable("issues", {
  ...base(),
  title: text("title").notNull(),
  raisedBy: text("raised_by").references(() => people.id, { onDelete: "set null" }),
  rank: integer("rank").notNull().default(0),
  votes: text("votes", { mode: "json" }).$type<string[]>().notNull().default([]),
  status: text("status", { enum: ["open", "solved"] }).notNull().default("open"),
  solvedBy: text("solved_by").references(() => people.id, { onDelete: "set null" }),
  solvedAt: integer("solved_at", { mode: "timestamp_ms" }),
  solution: text("solution").notNull().default(""),
  templateId: text("template_id"),
  /** Where it was raised from (e.g. a Health early warning key), so the warning shows "On the issues list". */
  sourceKey: text("source_key"),
});
