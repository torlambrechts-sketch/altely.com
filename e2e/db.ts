import { createClient, type InValue } from "@libsql/client";

/** Raw SQL against the e2e database, for data the UI cannot set (a deleted_at 31 days ago, a state). Restore what you change. */
const client = createClient({ url: process.env.E2E_DB ?? "file:./e2e.db" });

export async function sql<T = Record<string, unknown>>(q: string, args: InValue[] = []): Promise<T[]> {
  const r = await client.execute({ sql: q, args });
  return r.rows as unknown as T[];
}
