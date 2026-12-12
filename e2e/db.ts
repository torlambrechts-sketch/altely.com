import { createClient, type InValue } from "@libsql/client";

/** Raw SQL against the e2e database, for data the UI cannot set (a deleted_at 31 days ago, a state). Restore what you change. */
const client = createClient({ url: process.env.E2E_DB ?? "file:./e2e.db" });
// The app server writes to the same file: wait for its lock instead of failing.
const ready = client.execute("PRAGMA busy_timeout = 10000");

export async function sql<T = Record<string, unknown>>(q: string, args: InValue[] = []): Promise<T[]> {
  await ready;
  for (let i = 0; ; i++) {
    try {
      return (await client.execute({ sql: q, args })).rows as unknown as T[];
    } catch (e) {
      if (i >= 20 || !/SQLITE_BUSY|database is locked/i.test(String(e))) throw e;
      await new Promise((r) => setTimeout(r, 100));
    }
  }
}
