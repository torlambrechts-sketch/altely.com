import { sqliteTable, text, integer, index, uniqueIndex } from "drizzle-orm/sqlite-core";
import { base, people } from "./app";

/** The org's strategy foundation: purpose, ambition, how we work and the current period. One per org. */
export const strategies = sqliteTable("strategies", {
  ...base(),
  purpose: text("purpose").notNull().default(""),
  ambition: text("ambition").notNull().default(""),
  /** Label of the strategy horizon, e.g. "FY27". */
  horizon: text("horizon").notNull().default(""),
  horizonStart: text("horizon_start"),
  horizonEnd: text("horizon_end"),
  /** Current period (quarter): label, first Monday (YYYY-MM-DD) and length in weeks. */
  periodLabel: text("period_label").notNull().default(""),
  periodStart: text("period_start"),
  periodWeeks: integer("period_weeks").notNull().default(13),
  nextReview: text("next_review").notNull().default(""),
  nextReviewOn: text("next_review_on"),
  ownerId: text("owner_id").references(() => people.id, { onDelete: "set null" }),
  ownerNote: text("owner_note").notNull().default(""),
  publishedOn: text("published_on"),
  /** "How we work": short rules, in order. */
  howWeWork: text("how_we_work", { mode: "json" }).$type<string[]>().notNull().default([]),
}, (t) => [uniqueIndex("strategies_org").on(t.orgId)]);

/** A strategic pillar. Company objectives sit under one pillar. `tone` is 1–4 (token --pillar-N). */
export const pillars = sqliteTable("pillars", {
  ...base(),
  title: text("title").notNull(),
  ownerId: text("owner_id").references(() => people.id, { onDelete: "set null" }),
  tone: integer("tone").notNull().default(1),
  sort: integer("sort").notNull().default(0),
}, (t) => [index("pillars_org").on(t.orgId)]);
