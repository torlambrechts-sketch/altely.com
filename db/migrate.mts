import { migrate } from "drizzle-orm/libsql/migrator";
import { db, client } from "./client";

await migrate(db, { migrationsFolder: "./db/migrations" });
console.log("migrated", process.env.TURSO_DATABASE_URL ?? "file:./local.db");
client.close();
