// Monitoring: every server error is logged as one JSON line (Vercel → Logs; filter on "betelos.error").
// No request bodies, cookies or headers are logged.
export async function register() {}

export async function onRequestError(err: unknown, request: { path: string; method: string }, context: { routerKind: string; routePath: string; routeType: string }) {
  const e = err as Error & { digest?: string };
  console.error(JSON.stringify({ event: "betelos.error", at: new Date().toISOString(), method: request.method, path: request.path.split("?")[0], route: context.routePath, type: context.routeType, digest: e?.digest, message: e?.message, stack: e?.stack?.split("\n").slice(0, 6).join("\n") }));
}
