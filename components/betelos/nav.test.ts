import { describe, it, expect } from "vitest";
import { locate, matchScore, href, type NavItem } from "./nav";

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
