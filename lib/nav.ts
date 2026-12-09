// The app's menu: modules in the left bar, their pages in the side menu, tabs on a page. New page = a new entry here.
import type { NavItem } from "@/components/betelos/nav";

type NavSeed = { key: string; kind: "module" | "section" | "page" | "tab" | "link"; label: string; route?: string; icon?: string; help?: string; badge?: string; children?: NavSeed[] };

const NAV_SEED: NavSeed[] = [
  { key: "home", kind: "module", label: "Home", icon: "home", route: "home", children: [
    { key: "home.start", kind: "page", label: "Home", route: "home", help: "How the company, your team and you are doing on this quarter's OKRs. Confidence is the share of key results on track minus the share off track.", children: [
      { key: "home.company", kind: "tab", label: "Company", route: "home?tab=company" },
      { key: "home.team", kind: "tab", label: "My team", route: "home?tab=team" },
      { key: "home.me", kind: "tab", label: "Me", route: "home?tab=me" },
    ] },
  ] },
  { key: "settings", kind: "module", label: "Settings", icon: "settings", route: "settings/organization", children: [
    { key: "settings.organization", kind: "page", label: "Organization", route: "settings/organization", badge: "units", help: "Your organisation's structure: units (company, departments, teams) and the people in them.", children: [
      { key: "settings.organization.structure", kind: "tab", label: "Structure", route: "settings/organization?tab=structure" },
      { key: "settings.organization.departments", kind: "tab", label: "Departments", route: "settings/organization?tab=departments", badge: "departments" },
      { key: "settings.organization.teams", kind: "tab", label: "Teams", route: "settings/organization?tab=teams", badge: "teams" },
      { key: "settings.organization.users", kind: "tab", label: "Users", route: "settings/organization?tab=users", badge: "people" },
    ] },
  ] },
];

const build = (xs: NavSeed[]): NavItem[] => xs.map((n) => ({ id: n.key, key: n.key, kind: n.kind, label: n.label, route: n.route ?? null, icon: n.icon ?? null, help: n.help ?? null, badge: n.badge ?? null, children: build(n.children ?? []) }));
export const NAV: NavItem[] = build(NAV_SEED);
