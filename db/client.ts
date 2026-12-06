import { createClient as createNodeClient } from "@libsql/client";
import { createClient as createWebClient } from "@libsql/client/web";
import { drizzle } from "drizzle-orm/libsql";
import * as schema from "./schema";

const url = process.env.TURSO_DATABASE_URL ?? (process.env.VERCEL ? "" : "file:./local.db");
if (!url) throw new Error("TURSO_DATABASE_URL is not set for this deployment. Add it in Vercel → Settings → Environment Variables, then redeploy.");
const authToken = process.env.TURSO_AUTH_TOKEN || undefined;

/** Local files use the Node client; Turso (libsql://, https://) uses the HTTP client, which needs no native modules. */
export const client = url.startsWith("file:") ? createNodeClient({ url, authToken }) : createWebClient({ url, authToken });
export const db = drizzle(client, { schema });
export type DB = typeof db;
