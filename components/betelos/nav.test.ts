import { describe, it, expect } from "vitest";
import { locate, matchScore, href, shellNav, type NavItem } from "./nav";

const n = (key: string, kind: string, route: string | null, children: NavItem[] = []): NavItem => ({ id: key, key, kind, label: key, route, icon: null, help: null, badge: null, children });
const NAV = [
  n("home", "module", "home", [n("inbox", "page", "inbox"), n("dash", "section", null, [n("my", "page", "home?view=my"), n("dept", "page", "home?view=department")])]),
  n("settings", "module", "settings/organization", [n("org", "page", "settings/organization", [n("users", "tab", "settings/organization?tab=users")])]),
];

describe("nav", () => {
  it("prefers the route whose query matches", () => {
    expect(matchScore("home?view=my", "home", new URLSearchParams("view=department"))).toBe(0);
    expect(locate(NAV, "home", new URLSearchParams("view=department&unit=x"))?.item.key).toBe("dept");
  });
  it("finds the page for a tab", () => {
    const l = locate(NAV, "settings/organization", new URLSearchParams("tab=users"));
    expect(l?.item.key).toBe("users");
    expect(l?.page?.key).toBe("org");
  });
  it("prefers the page over its module on equal routes", () => {
    expect(locate(NAV, "settings/organization", new URLSearchParams())?.page?.key).toBe("org");
  });
  it("keeps the unit in links", () => {
    expect(href("nw", "home?view=my", "u2")).toBe("/nw/home?view=my&unit=u2");
  });
});

describe("tabPages", () => {
  const pg = (id: string) => ({ id, key: id, kind: "page", label: id, route: id, children: [] }) as never;
  const mod = { id: "m", key: "m", kind: "module", label: "M", children: [pg("a"), pg("b"), { id: "s", key: "s", kind: "section", label: "S", route: "c", children: [pg("c"), pg("d")] }] } as never;
  it("a section with a route is one tab, its pages a second row", async () => {
    const { tabPages, subTabs } = await import("./nav");
    expect(tabPages(mod).map((p) => p.id)).toEqual(["a", "b", "s"]);
    expect(subTabs(mod, pg("c")).map((p) => p.id)).toEqual(["c", "d"]);
    expect(subTabs(mod, pg("a"))).toEqual([]);
  });
});

describe("shellNav (spec v16 page anatomy)", () => {
  // Real menu rows: Strategy has one page with tabs, Execution has two pages (Cycle with sections).
  const R = [
    n("Strategy", "module", "strategy", [n("Strategy", "page", "strategy", [n("Foundation", "tab", "strategy?tab=foundation"), n("Company OKRs", "tab", "strategy?tab=company")])]),
    n("Execution", "module", "execution", [n("Execution", "page", "execution"), n("Cycle", "page", "execution?tab=planning", [n("Planning", "tab", "execution?tab=planning"), n("Close", "tab", "execution?tab=close")])]),
  ];
  const at = (path: string, qs = "") => shellNav(locate(R, path, new URLSearchParams(qs)));
  const labels = (xs: NavItem[]) => xs.map((x) => x.label);
  it("shows a single page's tabs as the tab row, the first one active by default", () => {
    const s = at("strategy");
    expect(labels(s.tabs)).toEqual(["Foundation", "Company OKRs"]);
    expect(s.activeTab?.label).toBe("Foundation");
    expect(s.sections).toEqual([]);
    expect(labels(s.crumbs)).toEqual(["Strategy", "Foundation"]);
  });
  it("shows a module's pages as tabs and the page's tabs as sections", () => {
    const s = at("execution", "tab=close");
    expect(labels(s.tabs)).toEqual(["Execution", "Cycle"]);
    expect(s.activeTab?.label).toBe("Cycle");
    expect(labels(s.sections)).toEqual(["Planning", "Close"]);
    expect(s.activeSection?.label).toBe("Close");
    expect(labels(s.crumbs)).toEqual(["Execution", "Cycle", "Close"]);
  });
  it("never repeats a word in the breadcrumb", () => {
    expect(labels(at("execution").crumbs)).toEqual(["Execution"]);
  });
});
