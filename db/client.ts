import { createClient as createNodeClient, type Client } from "@libsql/client";
import { createClient as createWebClient } from "@libsql/client/web";
import { drizzle } from "drizzle-orm/libsql";
import * as schema from "./schema";

let real: Client | null = null;

/** Created on first use, so a build without database variables still succeeds; a request without them gets a clear error. */
function connect(): Client {
  if (real) return real;
  const url = process.env.TURSO_DATABASE_URL ?? (process.env.VERCEL ? "" : "file:./local.db");
  if (!url) throw new Error("TURSO_DATABASE_URL is not set for this deployment. Add it in Vercel → Settings → Environment Variables, then redeploy.");
  const authToken = process.env.TURSO_AUTH_TOKEN || undefined;
  // Local files use the Node client; Turso (libsql://, https://) uses the HTTP client, which needs no native modules.
  real = url.startsWith("file:") ? createNodeClient({ url, authToken }) : createWebClient({ url, authToken });
  return real;
}

export const client: Client = new Proxy({} as Client, {
  get(_, prop) {
    const c = connect();
    const v = Reflect.get(c, prop, c);
    return typeof v === "function" ? v.bind(c) : v;
  },
});
const makeDb = () => drizzle(connect(), { schema });
export type DB = ReturnType<typeof makeDb>;
let realDb: DB | null = null;
export const db: DB = new Proxy({} as DB, {
  get(_, prop) {
    realDb ??= makeDb();
    const v = Reflect.get(realDb, prop, realDb);
    return typeof v === "function" ? v.bind(realDb) : v;
  },
});
