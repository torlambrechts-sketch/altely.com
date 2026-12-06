// Drops every table (local/demo databases only).
import { client } from "./client";

const url = process.env.TURSO_DATABASE_URL ?? "file:./local.db";
if (!url.startsWith("file:") && process.env.ALLOW_REMOTE_RESET !== "1") {
  throw new Error("Refusing to reset a remote database. Set ALLOW_REMOTE_RESET=1 to confirm.");
}
await client.execute("PRAGMA foreign_keys = OFF");
const rs = await client.execute("SELECT name FROM sqlite_schema WHERE type='table' AND name NOT LIKE 'sqlite_%'");
for (const r of rs.rows) await client.execute(`DROP TABLE IF EXISTS "${String(r.name)}"`);
console.log("reset", url);
client.close();
