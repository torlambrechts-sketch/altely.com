import { sqliteTable, text, integer } from "drizzle-orm/sqlite-core";
import { sql } from "drizzle-orm";
import { orgs, people } from "./app";
import { meetings, templates } from "./work";
import { DATA_SOURCE_TYPES, DATA_SOURCE_STATUSES, RISK_STATUSES, RISK_CATEGORIES, PACK_STATUSES, UPDATE_STATUSES, type PackSection } from "../../lib/domain/enums";

const now = () => sql`(unixepoch('subsec') * 1000)`;
const base = () => ({
  id: text("id").primaryKey().$defaultFn(() => crypto.randomUUID()),
  orgId: text("org_id").notNull().references(() => orgs.id, { onDelete: "cascade" }),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull().default(now()),
  createdBy: text("created_by"),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull().default(now()),
});

/** Risk register: likelihood × impact (1–5 each); the previous score gives the trend. */
export const risks = sqliteTable("risks", {
  ...base(),
  name: text("name").notNull(),
  category: text("category", { enum: RISK_CATEGORIES }).notNull().default("strategic"),
  ownerId: text("owner_id").references(() => people.id, { onDelete: "set null" }),
  likelihood: integer("likelihood").notNull().default(3),
  impact: integer("impact").notNull().default(3),
  prevLikelihood: integer("prev_likelihood"),
  prevImpact: integer("prev_impact"),
  mitigation: text("mitigation").notNull().default(""),
  status: text("status", { enum: RISK_STATUSES }).notNull().default("open"),
  linkType: text("link_type"),
  linkId: text("link_id"),
});

/** The board of directors (isBoard) and its committees. */
export const committees = sqliteTable("committees", {
  ...base(),
  name: text("name").notNull(),
  isBoard: integer("is_board", { mode: "boolean" }).notNull().default(false),
  chairId: text("chair_id").references(() => people.id, { onDelete: "set null" }),
  memberIds: text("member_ids", { mode: "json" }).$type<string[]>().notNull().default([]),
  cadence: text("cadence").notNull().default(""),
  charter: text("charter").notNull().default(""),
  sort: integer("sort").notNull().default(0),
});

export type PackSectionRow = { key: PackSection; on: boolean; note: string };

/** Board packs: sections from a report template, commentary, asks; reads tracked per director. */
export const boardPacks = sqliteTable("board_packs", {
  ...base(),
  name: text("name").notNull(),
  meetingId: text("meeting_id").references(() => meetings.id, { onDelete: "set null" }),
  templateId: text("template_id").references(() => templates.id, { onDelete: "set null" }),
  sections: text("sections", { mode: "json" }).$type<PackSectionRow[]>().notNull().default([]),
  asks: text("asks", { mode: "json" }).$type<string[]>().notNull().default([]),
  status: text("status", { enum: PACK_STATUSES }).notNull().default("draft"),
  sentAt: text("sent_at"),
  reads: text("reads", { mode: "json" }).$type<Record<string, string>>().notNull().default({}),
  preparedBy: text("prepared_by").references(() => people.id, { onDelete: "set null" }),
});

/** Monthly investor updates: KPI metrics plus highlights, lowlights, asks and thanks. */
export const investorUpdates = sqliteTable("investor_updates", {
  ...base(),
  month: text("month").notNull(),
  status: text("status", { enum: UPDATE_STATUSES }).notNull().default("draft"),
  publishedAt: text("published_at"),
  highlights: text("highlights").notNull().default(""),
  lowlights: text("lowlights").notNull().default(""),
  asks: text("asks").notNull().default(""),
  thanks: text("thanks").notNull().default(""),
  kpiIds: text("kpi_ids", { mode: "json" }).$type<string[]>().notNull().default([]),
  recipients: integer("recipients").notNull().default(0),
  opened: integer("opened").notNull().default(0),
});

/** KPI data sources (Settings › Integrations). Credentials are never stored here. */
export const dataSources = sqliteTable("data_sources", {
  ...base(),
  name: text("name").notNull(),
  type: text("type", { enum: DATA_SOURCE_TYPES }).notNull(),
  detail: text("detail").notNull().default(""),
  status: text("status", { enum: DATA_SOURCE_STATUSES }).notNull().default("connected"),
  sync: text("sync").notNull().default(""),
  lastSync: text("last_sync").notNull().default(""),
  error: text("error").notNull().default(""),
});
