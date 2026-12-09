// Pure helpers for matching the current URL against navigation rows from the database.
export type NavItem = { id: string; key: string; kind: string; label: string; route: string | null; icon: string | null; help: string | null; badge: string | null; children: NavItem[] };

const split = (route: string) => {
  const [path = "", qs = ""] = route.split("?");
  return { path, query: new URLSearchParams(qs) };
};

/** Score how well a nav route matches the current path + query (0 = no match). */
export function matchScore(route: string | null, path: string, query: URLSearchParams): number {
  if (!route) return 0;
  const r = split(route);
  if (r.path !== path) return 0;
  for (const [k, v] of r.query) if (query.get(k) !== v) return 0;
  return 1 + [...r.query.keys()].length;
}

export function flatten(items: NavItem[]): NavItem[] {
  return items.flatMap((i) => [i, ...flatten(i.children)]);
}

/** The module and the most specific page/tab for a path under /[org]. Shortcuts (kind "link") sit in a sidebar but never win over the real page. */
export function locate(nav: NavItem[], path: string, query: URLSearchParams) {
  let best: { module: NavItem; item: NavItem; score: number } | null = null;
  for (const m of nav) {
    for (const item of flatten([m])) {
      if (item.kind === "list" || item.kind === "card") continue; // sidebar widgets, not pages
      const s = matchScore(item.route, path, query);
      if (s && (!best || s > best.score || (s === best.score && item.kind !== "module" && best.item.kind !== "tab" && !(item.kind === "link" && best.item.kind === "page")))) best = { module: m, item, score: s };
    }
  }
  if (!best) {
    const m = nav.find((m) => path.startsWith((m.route ?? "").split("?")[0]!.split("/")[0]!)) ?? nav[0];
    return m ? { module: m, item: m, page: null as NavItem | null } : null;
  }
  const pages = flatten(best.module.children).filter((i) => i.kind === "page");
  // A shortcut (kind "link") is only the page when no real page has that route.
  const page = best.item.kind === "page" || best.item.kind === "link" ? best.item : pages.find((p) => flatten(p.children).some((c) => c.id === best!.item.id)) ?? null;
  return { module: best.module, item: best.item, page };
}

/** Pages of a module in sidebar order (sections flattened). */
export function modulePages(m: NavItem): NavItem[] {
  return m.children.flatMap((c) => (c.kind === "section" ? c.children.filter((x) => x.kind === "page") : c.kind === "page" ? [c] : []));
}

/**
 * Top tabs (prototype utabs): the module's pages, and each section with its own route (e.g. Meetings › Governance) as one tab.
 * The module's landing page (same route as the module) leads the row.
 */
export function tabPages(m: NavItem): NavItem[] {
  const list = m.children.flatMap((c) => (c.kind === "page" ? [c] : c.kind === "section" && c.route ? [c] : c.kind === "section" ? c.children.filter((x) => x.kind === "page") : []));
  return [...list.filter((p) => p.route === m.route), ...list.filter((p) => p.route !== m.route)];
}
/** Second tab row (prototype Governance sub-tabs): the pages of the routed section the current page is in. */
export function subTabs(m: NavItem, current: NavItem | null): NavItem[] {
  const sec = m.children.find((c) => c.kind === "section" && c.route && c.children.some((x) => x.id === current?.id));
  return sec ? sec.children.filter((x) => x.kind === "page") : [];
}

/** Build an href under the org, keeping the selected unit. */
export function href(slug: string, route: string | null, unit: string | null) {
  const r = split(route ?? "");
  if (unit) r.query.set("unit", unit);
  const qs = r.query.toString();
  return `/${slug}/${r.path}${qs ? `?${qs}` : ""}`;
}

/** Main-app routes that the simple app (/[org]/s) has its own page for; components shared by both apps link through this. */
const SIMPLE: Record<string, string> = { "strategy/plan": "s/strategy/okrs", "strategy/foundation": "s/strategy/foundation", home: "s/home" };
export function inApp(path: string, slug: string, to: string) {
  return path.startsWith(`/${slug}/s/`) || path === `/${slug}/s` ? SIMPLE[to.split("?")[0]!] ? to.replace(to.split("?")[0]!, SIMPLE[to.split("?")[0]!]!) : to : to;
}
