// Drops every table (local/demo databases only).
import { client } from "./client";

const url = process.env.TURSO_DATABASE_URL ?? "file:./local.db";
if (!url.startsWith("file:") && process.env.ALLOW_REMOTE_RESET !== "1") {
  throw new Error("Refusing to reset a remote database. Set ALLOW_REMOTE_RESET=1 to confirm.");
}
const rs = await client.execute("SELECT name FROM sqlite_schema WHERE type='table' AND name NOT LIKE 'sqlite_%'");
// One request, so the pragma holds for every drop (over HTTP each execute may use a new connection).
await client.executeMultiple(["PRAGMA foreign_keys = OFF;", ...rs.rows.map((r) => `DROP TABLE IF EXISTS "${String(r.name)}";`)].join("\n"));
console.log("reset", url);
client.close();
