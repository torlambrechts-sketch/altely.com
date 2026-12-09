import { sqliteTable, text, integer, index, uniqueIndex } from "drizzle-orm/sqlite-core";
import { sql } from "drizzle-orm";
import { orgs, people, units } from "./app";
import { keyResults } from "./strategy";
import { BACKLOG_LANES, COMMITMENT_STATUSES } from "../../lib/domain/enums";

// Simple app › Teams: team charter, async standup, weekly commitments and the team backlog (docs/simple.md).
const now = () => sql`(unixepoch('subsec') * 1000)`;
const base = () => ({
  id: text("id").primaryKey().$defaultFn(() => crypto.randomUUID()),
  orgId: text("org_id").notNull().references(() => orgs.id, { onDelete: "cascade" }),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull().default(now()),
  createdBy: text("created_by"),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull().default(now()),
});
const unit = () => text("unit_id").notNull().references(() => units.id, { onDelete: "cascade" });
const kr = () => text("key_result_id").references(() => keyResults.id, { onDelete: "set null" });

/** One charter per team: purpose ("This team exists to …"), norms, who decides what, rituals, who has signed. */
export const teamCharters = sqliteTable("team_charters", {
  ...base(),
  unitId: unit(),
  purpose: text("purpose").notNull().default(""),
  norms: text("norms", { mode: "json" }).$type<string[]>().notNull().default([]),
  decisions: text("decisions", { mode: "json" }).$type<{ what: string; who: string }[]>().notNull().default([]),
  rituals: text("rituals", { mode: "json" }).$type<{ name: string; what: string; when: string }[]>().notNull().default([]),
  signedBy: text("signed_by", { mode: "json" }).$type<string[]>().notNull().default([]),
}, (t) => [uniqueIndex("charter_unit").on(t.unitId)]);

/** Async standup answer: done, next, blocked, linked to a key result. */
export const standups = sqliteTable("standups", {
  ...base(),
  unitId: unit(),
  personId: text("person_id").references(() => people.id, { onDelete: "cascade" }),
  day: text("day").notNull(),
  done: text("done").notNull().default(""),
  next: text("next").notNull().default(""),
  blocked: text("blocked").notNull().default(""),
  keyResultId: kr(),
}, (t) => [index("standup_unit_day").on(t.unitId, t.day)]);

/** Weekly commitment: made in the Monday round, closed on Friday. */
export const commitments = sqliteTable("commitments", {
  ...base(),
  unitId: unit(),
  ownerId: text("owner_id").references(() => people.id, { onDelete: "set null" }),
  name: text("name").notNull(),
  week: text("week").notNull(),
  status: text("status", { enum: COMMITMENT_STATUSES }).notNull().default("open"),
  keyResultId: kr(),
  note: text("note").notNull().default(""),
}, (t) => [index("commit_unit_week").on(t.unitId, t.week)]);

/** Team backlog: now, next, later, done; every item should link to a key result. */
export const backlogItems = sqliteTable("backlog_items", {
  ...base(),
  unitId: unit(),
  name: text("name").notNull(),
  ownerId: text("owner_id").references(() => people.id, { onDelete: "set null" }),
  keyResultId: kr(),
  lane: text("lane", { enum: BACKLOG_LANES }).notNull().default("later"),
  sort: integer("sort").notNull().default(0),
}, (t) => [index("backlog_unit").on(t.unitId)]);
