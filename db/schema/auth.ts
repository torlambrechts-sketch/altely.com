import { sqliteTable, text, integer, index } from "drizzle-orm/sqlite-core";
import { sql } from "drizzle-orm";

const now = () => sql`(unixepoch('subsec') * 1000)`;

/** A login. One user can be a person in several organisations (people.user_id). */
export const users = sqliteTable("users", {
  id: text("id").primaryKey().$defaultFn(() => crypto.randomUUID()),
  email: text("email").notNull().unique(),
  name: text("name").notNull(),
  passwordHash: text("password_hash").notNull(),
  emailVerifiedAt: integer("email_verified_at", { mode: "timestamp_ms" }),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull().default(now()),
});

/** Sign-in sessions. Only a hash of the token is stored; the token lives in an httpOnly cookie. */
export const sessions = sqliteTable("sessions", {
  id: text("id").primaryKey().$defaultFn(() => crypto.randomUUID()),
  userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  tokenHash: text("token_hash").notNull().unique(),
  expiresAt: integer("expires_at", { mode: "timestamp_ms" }).notNull(),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull().default(now()),
}, (t) => [index("sessions_user").on(t.userId)]);

/** One-time links sent by email (invite, password reset, email verification). Only a hash of the token is stored. */
export const authTokens = sqliteTable("auth_tokens", {
  id: text("id").primaryKey().$defaultFn(() => crypto.randomUUID()),
  kind: text("kind", { enum: ["invite", "reset", "verify"] }).notNull(),
  tokenHash: text("token_hash").notNull().unique(),
  userId: text("user_id").references(() => users.id, { onDelete: "cascade" }),
  personId: text("person_id"),
  email: text("email").notNull(),
  expiresAt: integer("expires_at", { mode: "timestamp_ms" }).notNull(),
  usedAt: integer("used_at", { mode: "timestamp_ms" }),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull().default(now()),
});

/** Sign-in and reset attempts, for rate limiting. */
export const authAttempts = sqliteTable("auth_attempts", {
  id: text("id").primaryKey().$defaultFn(() => crypto.randomUUID()),
  kind: text("kind", { enum: ["sign_in", "reset"] }).notNull(),
  email: text("email").notNull(),
  ip: text("ip").notNull().default(""),
  ok: integer("ok", { mode: "boolean" }).notNull().default(false),
  at: integer("at", { mode: "timestamp_ms" }).notNull().default(now()),
}, (t) => [index("attempts_email").on(t.email, t.at), index("attempts_ip").on(t.ip, t.at)]);
