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
  /** Strategy it moves: item keys like "initiative:<id>", "key_result:<id>", "kpi:<id>". */
  links: text("links", { mode: "json" }).$type<string[]>().notNull().default([]),
  /** Two-letter code for its badge (e.g. "DE"). */
  code: text("code").notNull().default(""),
  milestones: text("milestones", { mode: "json" }).$type<Milestone[]>().notNull().default([]),
  /** Budget in k€: approved, actual so far, forecast at completion. */
  budget: text("budget", { mode: "json" }).$type<{ approved: number; actual: number; forecast: number }>(),
  /** End date in the approved plan (schedule health compares the current end with it). */
  baselineEnd: text("baseline_end"),
  /** A stage gate waiting for a decision (prototype phases[].gate with status Requested). */
  gate: text("gate", { mode: "json" }).$type<Gate | null>(),
});

export type Milestone = { id: string; name: string; date: string; done?: boolean };
export type Gate = { phase: "initiate" | "plan" | "deliver" | "close"; requestedBy: string | null; requestedAt: string; approverId: string | null };

/** Short status updates on a workspace (prototype wsup). */
export const workspaceUpdates = sqliteTable("workspace_updates", {
  ...base(),
  workspaceId: text("workspace_id").notNull().references(() => workspaces.id, { onDelete: "cascade" }),
  authorId: text("author_id").references(() => people.id, { onDelete: "set null" }),
  date: text("date").notNull(),
  status: text("status", { enum: STATUSES }).notNull().default("on_track"),
  summary: text("summary").notNull().default(""),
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
  /** Strategy it moves: item keys like "key_result:<id>", "initiative:<id>". */
  links: text("links", { mode: "json" }).$type<string[]>().notNull().default([]),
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
  /** Day the owner starred it as today's focus (My work); it is in today's focus while this is today. */
  focusOn: text("focus_on"),
}, (t) => [index("tasks_owner").on(t.ownerId)]);

/** Decisions (Health › Decisions): proposed, then approved or rejected, with votes. */
export const decisions = sqliteTable("decisions", {
  ...base(),
  title: text("title").notNull(),
  status: text("status", { enum: ["proposed", "approved", "rejected", "deferred"] }).notNull().default("proposed"),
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
  /** blocks / depends_on between work items; between objectives also the planner link kinds (lib/domain/enums LINK_KINDS). */
  kind: text("kind", { enum: ["blocks", "depends_on", "delivered_with", "shares_kpi", "needs_input", "conflicts"] }).notNull(),
  status: text("status", { enum: ["active", "broken", "resolved"] }).notNull().default("active"),
  note: text("note").notNull().default(""),
  /** Planner agreements: when the two units review the link. */
  reviewOn: text("review_on"),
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
  sort: integer("sort").notNull().default(0),
});

/** A section of a meeting's notes (heading from the template's note headings). */
export type NoteSection = { heading: string; body: string };
/** A mark in a meeting's notes (prototype MK): decision, task, info update, roll over or risk; `ref` is what it became (task, decision or risk id). */
export type NoteMark = { id: string; kind: "dec" | "task" | "info" | "roll" | "risk"; text: string; section: string; ref?: string | null; to?: string | null };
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
  /** Headings the notes of this meeting type start from (prototype NTD). */
  noteHeadings: text("note_headings", { mode: "json" }).$type<string[]>().notNull().default([]),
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
  /** Structured notes (Meetings › Notes): sections, their status, who took them and the marks in them. */
  noteSections: text("note_sections", { mode: "json" }).$type<NoteSection[]>().notNull().default([]),
  noteStatus: text("note_status", { enum: ["draft", "shared", "final"] }),
  noteBy: text("note_by"),
  marks: text("marks", { mode: "json" }).$type<NoteMark[]>().notNull().default([]),
}, (t) => [index("meetings_date").on(t.date)]);

export const actions = sqliteTable("actions", {
  ...base(),
  meetingId: text("meeting_id").references(() => meetings.id, { onDelete: "set null" }),
  title: text("title").notNull(),
  ownerId: text("owner_id").references(() => people.id, { onDelete: "set null" }),
  due: text("due"),
  status: text("status", { enum: ["open", "done"] }).notNull().default("open"),
  /** The work item (task) this action was turned into ("→ Work item"). */
  taskId: text("task_id"),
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
