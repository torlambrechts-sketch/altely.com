import "server-only";
import { getCtx, type Ctx } from "./context";
import { homeBadges, sidebarWidgets } from "./homeDash";
import { getUnits, getPeople, getRoles, getMembers, getNav, getBadges, getPrefs } from "./queries";
import { inboxUnread } from "./inbox";
import { treeOrder, descendantIds, unitTypesForView, type HomeView } from "@/lib/domain/units";
import { locate, flatten, type NavItem } from "@/components/betelos/nav";

/** What every area needs for its providers: strings and the person's preferences. */
export async function providerData(slug: string) {
  const ctx = await getCtx(slug);
  return { ctx, prefs: await getPrefs(ctx) };
}

/** Modules of the simple app (nav_items keys starting with "s."); the main app leaves them out. */
const isSimple = (m: { key: string }) => m.key.startsWith("s.");

/** The simple app's shell: its own modules, me and the people to switch to in the demo. */
export async function simpleShellData(slug: string) {
  const ctx = await getCtx(slug);
  const [nav, people] = await Promise.all([getNav(ctx.org.id), getPeople(ctx.org.id)]);
  const person = (p: { id: string; name: string; initials: string; color: string; title: string }) => ({ id: p.id, name: p.name, initials: p.initials, color: p.color, title: p.title });
  return { ctx, nav: nav.filter(isSimple), me: person(ctx.me), people: people.map(person) };
}

/** Everything the shell needs (all from the database). */
export async function shellData(slug: string) {
  const ctx = await getCtx(slug);
  const [allNav, base, units, people, prefs, inbox, widgets] = await Promise.all([getNav(ctx.org.id), getBadges(ctx), getUnits(ctx.org.id), getPeople(ctx.org.id), getPrefs(ctx), inboxUnread(ctx), sidebarWidgets(ctx)]);
  const nav = allNav.filter((m) => !isSimple(m));
  const badges = { ...base, inbox, ...(await homeBadges(ctx)) };
  const person = (p: { id: string; name: string; initials: string; color: string; title: string }) => ({ id: p.id, name: p.name, initials: p.initials, color: p.color, title: p.title });
  return { ctx, nav, badges, prefs, widgets, units: units.map((u) => ({ id: u.id, name: u.name, type: u.type, parentId: u.parentId, sort: u.sort, memberCount: u.memberCount })), me: person(ctx.me), people: people.map(person) };
}

/** The nav row for a route (page title, kicker, help). */
export async function pageInfo(ctx: Ctx, path: string, query: Record<string, string | undefined>) {
  const nav = (await getNav(ctx.org.id)) as unknown as NavItem[];
  const q = new URLSearchParams(Object.entries(query).filter(([, v]) => v !== undefined) as [string, string][]);
  const here = locate(nav, path, q);
  return { module: here?.module ?? null, page: here?.page ?? null, item: here?.item ?? null, all: flatten(nav) };
}

export async function orgLists(ctx: Ctx) {
  const [units, people, roles] = await Promise.all([getUnits(ctx.org.id), getPeople(ctx.org.id), getRoles(ctx.org.id)]);
  const ordered = treeOrder(units);
  return {
    units: ordered,
    parents: Object.fromEntries(units.map((u) => [u.id, u.name])),
    people,
    unitOptions: ordered.map((u) => ({ value: u.id, label: `${"  ".repeat(u.depth)}${u.name}` })),
    personOptions: people.map((p) => ({ value: p.id, label: p.name })),
    roleOptions: roles.map((r) => ({ value: r.id, label: r.name })),
  };
}

/** Home dashboard scope: which unit, its branch, and the people in it. */
export async function homeData(ctx: Ctx, view: HomeView, unitParam: string | undefined) {
  const lists = await orgLists(ctx);
  const root = lists.units.find((u) => !u.parentId)!;
  const allowed = unitTypesForView(view);
  let unit = lists.units.find((u) => u.id === unitParam);
  if (view === "organization") unit = root;
  else if (view === "my") unit = undefined;
  // Default: the first unit of the preferred type (a team before a company).
  else if (!unit || !allowed.includes(unit.type)) unit = allowed.map((ty) => lists.units.find((u) => u.type === ty)).find(Boolean);
  if (view === "my") {
    const mine = await getMembers(ctx.org.id, lists.units.map((u) => u.id));
    const myUnitIds = mine.filter((m) => m.personId === ctx.me.id).map((m) => m.unitId);
    return { ...lists, view, unit: null, branch: lists.units.filter((u) => myUnitIds.includes(u.id)).map((u) => ({ ...u, depth: 0 })), branchPeople: lists.people.filter((p) => p.id === ctx.me.id), choices: [] };
  }
  const ids = unit ? descendantIds(lists.units, unit.id) : [];
  const mem = await getMembers(ctx.org.id, ids);
  const personIds = new Set(mem.map((m) => m.personId));
  return {
    ...lists, view, unit: unit ?? null,
    branch: lists.units.filter((u) => ids.includes(u.id)).map((u) => ({ ...u, depth: u.depth - (unit?.depth ?? 0) })),
    branchPeople: lists.people.filter((p) => personIds.has(p.id)),
    choices: lists.units.filter((u) => allowed.includes(u.type)).map((u) => ({ value: u.id, label: u.name })),
  };
}
