// Deployment check: is the database configured and reachable? (No secrets in the response.)
export const dynamic = "force-dynamic";

export async function GET() {
  const url = process.env.TURSO_DATABASE_URL ?? "";
  const info = { database: url ? url.replace(/\/\/([^/]*)\/?.*/, "//$1").replace(/^(\w+:\/\/)[^.]+/, "$1***") : "not set", token: process.env.TURSO_AUTH_TOKEN ? "set" : "not set" };
  try {
    const { client } = await import("@/db/client");
    const rs = await client.execute("select count(*) as n from orgs");
    return Response.json({ ok: true, ...info, orgs: Number(rs.rows[0]?.n ?? 0) });
  } catch (e) {
    return Response.json({ ok: false, ...info, error: e instanceof Error ? e.message : String(e) }, { status: 500 });
  }
}
