import "server-only";
import { getCtx, type Ctx } from "./context";
import { getUnits, getPeople, getRoles, getBadges, getPrefs } from "./queries";
import { treeOrder } from "@/lib/domain/units";
import { locate, flatten } from "@/components/betelos/nav";
import { NAV } from "@/lib/nav";

/** Everything the shell needs: the org, the menu (lib/nav.ts), menu counts, units, people and saved preferences. */
export async function shellData(slug: string) {
  const ctx = await getCtx(slug);
  const [badges, units, people, prefs] = await Promise.all([getBadges(ctx), getUnits(ctx.org.id), getPeople(ctx.org.id), getPrefs(ctx)]);
  const person = (p: { id: string; name: string; initials: string; color: string; title: string }) => ({ id: p.id, name: p.name, initials: p.initials, color: p.color, title: p.title });
  return { ctx, nav: NAV, badges, prefs, units: units.map((u) => ({ id: u.id, name: u.name, type: u.type, parentId: u.parentId, sort: u.sort, memberCount: u.memberCount })), me: person(ctx.me), people: people.map(person) };
}

/** The menu entry for a route (page title, kicker, help). */
export async function pageInfo(_ctx: Ctx, path: string, query: Record<string, string | undefined>) {
  const q = new URLSearchParams(Object.entries(query).filter(([, v]) => v !== undefined) as [string, string][]);
  const here = locate(NAV, path, q);
  const item = here?.item ?? null, page = here?.page ?? null;
  // The tab shown as active: the one asked for, or the page's first (spec v16: the title is the tab's name).
  const tab = item?.kind === "tab" ? item : page?.children.find((c) => c.kind === "tab") ?? null;
  return { module: here?.module ?? null, page, item, tab, all: flatten(NAV) };
}

export async function orgLists(ctx: Ctx) {
  const [units, people, roles] = await Promise.all([getUnits(ctx.org.id), getPeople(ctx.org.id), getRoles(ctx.org.id)]);
  const ordered = treeOrder(units);
  return {
    units: ordered,
    parents: Object.fromEntries(units.map((u) => [u.id, u.name])),
    people,
    unitOptions: ordered.map((u) => ({ value: u.id, label: `${"  ".repeat(u.depth)}${u.name}` })),
    personOptions: people.map((p) => ({ value: p.id, label: p.name })),
    roleOptions: roles.map((r) => ({ value: r.id, label: r.name })),
  };
}
