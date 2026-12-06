import type { UnitType } from "./enums";

export type UnitLike = { id: string; parentId: string | null; type: UnitType; sort: number; name: string };

/** Units in tree order (parent before children) with their depth. */
export function treeOrder<T extends UnitLike>(units: T[], rootId?: string | null): (T & { depth: number })[] {
  const byParent = new Map<string | null, T[]>();
  for (const u of units) {
    const k = u.parentId;
    byParent.set(k, [...(byParent.get(k) ?? []), u]);
  }
  for (const list of byParent.values()) list.sort((a, b) => a.sort - b.sort || a.name.localeCompare(b.name));
  const out: (T & { depth: number })[] = [];
  const walk = (parent: string | null, depth: number) => {
    for (const u of byParent.get(parent) ?? []) {
      out.push({ ...u, depth });
      walk(u.id, depth + 1);
    }
  };
  if (rootId) {
    const root = units.find((u) => u.id === rootId);
    if (!root) return [];
    out.push({ ...root, depth: 0 });
    walk(root.id, 1);
  } else walk(null, 0);
  return out;
}

/** The unit and every unit below it. */
export function descendantIds(units: UnitLike[], id: string): string[] {
  return treeOrder(units, id).map((u) => u.id);
}

export type HomeView = "my" | "team" | "department" | "organization";

/** Which Home dashboard a unit opens (handover §4: Home jumps to the unit's dashboard). */
export function homeViewForUnit(type: UnitType): HomeView {
  if (type === "group") return "organization";
  if (type === "department") return "department";
  return "team";
}

/** Unit types a Home view can show in its unit dropdown. */
export function unitTypesForView(view: HomeView): UnitType[] {
  if (view === "organization") return ["group"];
  if (view === "department") return ["department"];
  if (view === "team") return ["team", "company"];
  return [];
}
