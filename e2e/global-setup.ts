import { execSync } from "node:child_process";
import { rmSync } from "node:fs";

/** Fresh demo database for every e2e run. */
export default function setup() {
  const env = { ...process.env, TURSO_DATABASE_URL: "file:./e2e.db" };
  execSync("npm run -s db:reset", { env, stdio: "inherit" });
  rmSync("./e2e-outbox.jsonl", { force: true });
}
