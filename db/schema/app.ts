import { sqliteTable, text, integer, real, uniqueIndex, index, type AnySQLiteColumn } from "drizzle-orm/sqlite-core";
import { sql } from "drizzle-orm";
import { users } from "./auth";
import { UNIT_TYPES, MEMBER_ROLES, MEMBER_STATUSES, NAV_KINDS, FRAMEWORKS, TEAM_KINDS, TEAM_STAGES } from "../../lib/domain/enums";

const id = () => text("id").primaryKey().$defaultFn(() => crypto.randomUUID());
const now = () => sql`(unixepoch('subsec') * 1000)`;
/** Columns every tenant table carries (handover §5). */
const base = () => ({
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
  /** Plans and billing: current plan key (plans.key). Onboarding finished. */
  plan?: string; onboarded?: boolean;
  /** The org's current date for date rules (YYYY-MM-DD); the demo pins it, real orgs leave it empty (= today). */
  asOf?: string;
};

/** Product plans (no payment provider yet): price per seat per month, seat limit, what is included. */
export const plans = sqliteTable("plans", {
  id: text("id").primaryKey().$defaultFn(() => crypto.randomUUID()),
  key: text("key").notNull().unique(),
  name: text("name").notNull(),
  pricePerSeat: integer("price_per_seat").notNull().default(0),
  currency: text("currency").notNull().default("EUR"),
  maxSeats: integer("max_seats"),
  description: text("description").notNull().default(""),
  features: text("features", { mode: "json" }).$type<string[]>().notNull().default([]),
  sort: integer("sort").notNull().default(0),
});

export const orgs = sqliteTable("orgs", {
  id: id(),
  slug: text("slug").notNull().unique(),
  name: text("name").notNull(),
  framework: text("framework", { enum: FRAMEWORKS }).notNull().default("okr"),
  /** Labels for domain terms (pillar, objective, …) — shown instead of built-in words. */
  terms: text("terms", { mode: "json" }).$type<Record<string, string>>().notNull().default({}),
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
  /** Hours available per working day (My week). */
  capacityHours: real("capacity_hours").notNull().default(6),
  /** Portfolio: share of time (%) available for projects. */
  projectCapacity: integer("project_capacity").notNull().default(60),
}, (t) => [uniqueIndex("people_org_email").on(t.orgId, t.email)]);

export const units = sqliteTable("units", {
  ...base(),
  name: text("name").notNull(),
  type: text("type", { enum: UNIT_TYPES }).notNull(),
  parentId: text("parent_id").references((): AnySQLiteColumn => units.id, { onDelete: "cascade" }),
  leadId: text("lead_id").references(() => people.id, { onDelete: "set null" }),
  country: text("country").notNull().default(""),
  headcount: integer("headcount").notNull().default(0),
  sort: integer("sort").notNull().default(0),
  /** Simple app › Teams: static (default) or dynamic; a dynamic team has a sponsor, dates, a lifecycle stage and a mission. */
  teamKind: text("team_kind", { enum: TEAM_KINDS }).notNull().default("static"),
  sponsorId: text("sponsor_id"),
  startsOn: text("starts_on"),
  endsOn: text("ends_on"),
  stage: text("stage", { enum: TEAM_STAGES }),
  mission: text("mission").notNull().default(""),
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

/** Navigation: rail modules, sidebar sections and pages, page tabs. Org null = product default. */
export const navItems = sqliteTable("nav_items", {
  id: id(),
  orgId: text("org_id").references(() => orgs.id, { onDelete: "cascade" }),
  parentId: text("parent_id").references((): AnySQLiteColumn => navItems.id, { onDelete: "cascade" }),
  kind: text("kind", { enum: NAV_KINDS }).notNull(),
  key: text("key").notNull(),
  label: text("label").notNull(),
  /** Route under /[org], e.g. "home" or "settings/organization". */
  route: text("route"),
  icon: text("icon"),
  help: text("help"),
  /** Named counter shown as a badge, resolved by lib/db/badges. */
  badge: text("badge"),
  sort: integer("sort").notNull().default(0),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull().default(now()),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull().default(now()),
}, (t) => [index("nav_parent").on(t.parentId)]);

/** All UI text (labels, placeholders, messages). Org null = product default; an org row overrides. */
export const uiStrings = sqliteTable("ui_strings", {
  id: id(),
  orgId: text("org_id").references(() => orgs.id, { onDelete: "cascade" }),
  key: text("key").notNull(),
  text: text("text").notNull(),
}, (t) => [uniqueIndex("ui_strings_org_key").on(t.orgId, t.key)]);

export const userPrefs = sqliteTable("user_prefs", {
  ...base(),
  personId: text("person_id").notNull().references(() => people.id, { onDelete: "cascade" }),
  key: text("key").notNull(),
  value: text("value", { mode: "json" }).$type<unknown>().notNull(),
}, (t) => [uniqueIndex("user_prefs_key").on(t.orgId, t.personId, t.key)]);
