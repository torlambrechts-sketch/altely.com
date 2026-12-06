// Logical backup: every table to one JSON file (in addition to Turso's point-in-time restore).
// Usage: npm run db:backup [-- backups/]   (uses TURSO_DATABASE_URL / TURSO_AUTH_TOKEN like the app)
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { client } from "../db/client";

const dir = process.argv[2] ?? "backups";
mkdirSync(dir, { recursive: true });
const tables = (await client.execute("select name from sqlite_master where type = 'table' and name not like 'sqlite_%' and name not like '\\_\\_%' escape '\\' order by name")).rows.map((r) => String(r.name));
const out: Record<string, unknown[]> = {};
for (const t of tables) out[t] = (await client.execute(`select * from "${t}"`)).rows.map((r) => ({ ...r }));
const file = join(dir, `betelos-${new Date().toISOString().replace(/[:.]/g, "-")}.json`);
writeFileSync(file, JSON.stringify({ takenAt: new Date().toISOString(), tables: out }));
console.log(`backup ${file}: ${tables.length} tables, ${Object.values(out).reduce((n, r) => n + r.length, 0)} rows`);
