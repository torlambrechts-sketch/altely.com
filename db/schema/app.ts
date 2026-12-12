import { sqliteTable, text, integer, uniqueIndex, index, type AnySQLiteColumn } from "drizzle-orm/sqlite-core";
import { sql } from "drizzle-orm";
import { users } from "./auth";
import { UNIT_TYPES, MEMBER_ROLES, MEMBER_STATUSES, EVENT_KINDS, NOTIFY_KINDS } from "../../lib/domain/enums";

const id = () => text("id").primaryKey().$defaultFn(() => crypto.randomUUID());
const now = () => sql`(unixepoch('subsec') * 1000)`;
/** Columns every tenant table carries (handover §5). */
export const base = () => ({
  id: id(),
  orgId: text("org_id").notNull().references(() => orgs.id, { onDelete: "cascade" }),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull().default(now()),
  createdBy: text("created_by"),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull().default(now()),
});

export type OrgSettings = {
  legalName?: string; orgNumber?: string; country?: string; currency?: string;
  fiscalYearStart?: string; timeZone?: string; language?: string; weekStart?: string;
  cycle?: string; period?: string; domain?: string; seats?: number;
  /** The org's current date for date rules (YYYY-MM-DD); the demo pins it, real orgs leave it empty (= today). */
  asOf?: string;
  /** Cycle settings (F1): the weekday check-ins are due, 1 = Monday … 5 = Friday (default). */
  checkInDay?: number;
  /** Wording (F19): what objectives and key results are called. */
  terms?: { objective?: string; keyResult?: string };
  /** Status thresholds (F7): points behind the expected progress before a key result is at risk / off track (default 10 / 25). */
  thresholds?: { risk?: number; off?: number };
  /** Limits and approvals (P13): soft limits that warn, an optional hard cap on objectives per unit and period, and which target changes need approval. */
  /** Rules, permissions and notifications (P13). */
  rules?: { supportsRequired?: boolean; membersCreate?: boolean; reminders?: boolean; missed?: boolean; digest?: boolean };
  limits?: { objectives?: number; krsMax?: number; hardCap?: number | null; targetApproval?: "committed" | "all" | "none"; tags?: string[]; okrHours?: number; reviewer?: "lead" | "ceo" | "both"; reviewRule?: "any" | "all" };
};

export const orgs = sqliteTable("orgs", {
  id: id(),
  slug: text("slug").notNull().unique(),
  name: text("name").notNull(),
  settings: text("settings", { mode: "json" }).$type<OrgSettings>().notNull().default({}),
  isDemo: integer("is_demo", { mode: "boolean" }).notNull().default(false),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull().default(now()),
  createdBy: text("created_by"),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull().default(now()),
});

/** Access roles (Settings › Roles & access). */
export const roles = sqliteTable("roles", {
  ...base(),
  name: text("name").notNull(),
  description: text("description").notNull().default(""),
  isSystem: integer("is_system", { mode: "boolean" }).notNull().default(false),
  isAdmin: integer("is_admin", { mode: "boolean" }).notNull().default(false),
  scope: text("scope").notNull().default(""),
  permissions: text("permissions", { mode: "json" }).$type<Record<string, string>>().notNull().default({}),
  sort: integer("sort").notNull().default(0),
}, (t) => [uniqueIndex("roles_org_name").on(t.orgId, t.name)]);

/** A person in an org (demo MVP: signing in = choosing a person). */
export const people = sqliteTable("people", {
  ...base(),
  userId: text("user_id").references(() => users.id, { onDelete: "set null" }),
  name: text("name").notNull(),
  initials: text("initials").notNull(),
  title: text("title").notNull().default(""),
  email: text("email").notNull(),
  /** Avatar colour: per-person data, chosen at invite. */
  color: text("color").notNull(),
  roleId: text("role_id").references(() => roles.id, { onDelete: "set null" }),
  status: text("status", { enum: MEMBER_STATUSES }).notNull().default("active"),
  lastActiveAt: integer("last_active_at", { mode: "timestamp_ms" }),
  /** F13: access ends after this day (YYYY-MM-DD), e.g. for board members; null = no end. Admins are never cut off. */
  accessUntil: text("access_until"),
}, (t) => [uniqueIndex("people_org_email").on(t.orgId, t.email)]);

export const units = sqliteTable("units", {
  ...base(),
  name: text("name").notNull(),
  type: text("type", { enum: UNIT_TYPES }).notNull(),
  parentId: text("parent_id").references((): AnySQLiteColumn => units.id, { onDelete: "cascade" }),
  leadId: text("lead_id").references(() => people.id, { onDelete: "set null" }),
  country: text("country").notNull().default(""),
  /** Hours per period the team can give to OKR work (F4 capacity); 0 = headcount × weeks × FOCUS_HOURS. */
  capacityHours: integer("capacity_hours").notNull().default(0),
  headcount: integer("headcount").notNull().default(0),
  sort: integer("sort").notNull().default(0),
}, (t) => [index("units_org").on(t.orgId), index("units_parent").on(t.parentId)]);

export const members = sqliteTable("members", {
  ...base(),
  personId: text("person_id").notNull().references(() => people.id, { onDelete: "cascade" }),
  unitId: text("unit_id").notNull().references(() => units.id, { onDelete: "cascade" }),
  role: text("role", { enum: MEMBER_ROLES }).notNull().default("member"),
  /** The person's home unit (shown in Users). */
  isPrimary: integer("is_primary", { mode: "boolean" }).notNull().default(false),
  status: text("status", { enum: MEMBER_STATUSES }).notNull().default("active"),
}, (t) => [uniqueIndex("members_person_unit").on(t.personId, t.unitId), index("members_unit").on(t.unitId)]);

export const userPrefs = sqliteTable("user_prefs", {
  ...base(),
  personId: text("person_id").notNull().references(() => people.id, { onDelete: "cascade" }),
  key: text("key").notNull(),
  value: text("value", { mode: "json" }).$type<unknown>().notNull(),
}, (t) => [uniqueIndex("user_prefs_key").on(t.orgId, t.personId, t.key)]);

/** Append-only change log written by lib/db/writeWithEvents. */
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
  note: text("note"),
  /** Where the change came from (F14): web, slack, api, ai (an accepted AI draft), sync (a connected source), correction (a second check-in for the same week) job (an automatic step such as Closing or the trash purge; actor empty = Altely, AC47–AC48) or undo (Undo in a toast; design rule 6). */
  source: text("source", { enum: ["web", "slack", "api", "ai", "sync", "correction", "job", "undo"] }).notNull().default("web"),
}, (t) => [index("events_entity").on(t.entityType, t.entityId)]);

/** In-app notifications (the inbox). `link` is an app route under the org ("home?tab=me&open=kr:<id>"). Unread = no `readAt`. */
export const notifications = sqliteTable("notifications", {
  ...base(),
  personId: text("person_id").notNull().references(() => people.id, { onDelete: "cascade" }),
  kind: text("kind", { enum: NOTIFY_KINDS }).notNull(),
  title: text("title").notNull(),
  body: text("body").notNull().default(""),
  link: text("link").notNull().default(""),
  readAt: integer("read_at", { mode: "timestamp_ms" }),
}, (t) => [index("notifications_person").on(t.orgId, t.personId)]);

/** Public API keys (F15): only a hash is stored; the key acts as the person who made it. */
export const apiKeys = sqliteTable("api_keys", {
  ...base(),
  name: text("name").notNull(),
  personId: text("person_id").notNull().references(() => people.id, { onDelete: "cascade" }),
  hash: text("hash").notNull().unique(),
  /** The first characters, shown so people can tell keys apart. */
  prefix: text("prefix").notNull(),
  lastUsedAt: integer("last_used_at", { mode: "timestamp_ms" }),
});

/** Outgoing webhooks (F15, F12): Slack or Teams incoming-webhook URLs get a message; generic ones get JSON. */
export const webhooks = sqliteTable("webhooks", {
  ...base(),
  kind: text("kind", { enum: ["slack", "teams", "generic"] }).notNull(),
  url: text("url").notNull(),
  /** Event names this hook gets; empty = all. */
  events: text("events", { mode: "json" }).$type<string[]>().notNull().default([]),
  lastStatus: integer("last_status"),
  lastAt: integer("last_at", { mode: "timestamp_ms" }),
});

/** Presence (AC19): who has an item open right now, by heartbeat every 2 seconds; rows older than 10 seconds count as gone. */
export const presence = sqliteTable("presence", {
  ...base(),
  personId: text("person_id").notNull().references(() => people.id, { onDelete: "cascade" }),
  /** What is open: "objective:<id>", "kr:<id>" or "session:<unitId>". */
  target: text("target").notNull(),
  seenAt: integer("seen_at", { mode: "timestamp_ms" }).notNull(),
}, (t) => [uniqueIndex("presence_person_target").on(t.personId, t.target), index("presence_target").on(t.target)]);

/** A connection to Jira or Linear (F15 data connectors): the site and an API token, encrypted at rest. One per kind per org. */
export const connections = sqliteTable("connections", {
  ...base(),
  kind: text("kind", { enum: ["jira", "linear", "hubspot", "salesforce", "slack"] }).notNull(),
  /** Jira: https://<site>.atlassian.net; Linear: empty. */
  site: text("site").notNull().default(""),
  /** Jira: the account email the token belongs to. */
  account: text("account").notNull().default(""),
  tokenEnc: text("token_enc").notNull(),
}, (t) => [uniqueIndex("connections_org_kind").on(t.orgId, t.kind)]);
