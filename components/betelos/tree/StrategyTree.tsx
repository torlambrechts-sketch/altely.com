"use client";
import { useItem } from "../drawer/useItem";
import { ViewSwitch } from "../ViewSwitch";
import { useMemo, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { ContentBox } from "../ContentBox";
import { FilterBar, type FilterValues } from "../FilterBar";
import { DataTable } from "../DataTable";
import { StrategyChip } from "../StrategyChip";
import { StatusPill } from "../StatusPill";
import { ProgressBar } from "../ProgressBar";
import { PersonAvatar } from "../PersonAvatar";
import { UnitTag } from "../UnitTag";
import { TypeChip } from "../TypeChip";
import { useT } from "../Strings";
import { Icon } from "../Icon";
import type { Status, UnitType } from "@/lib/domain/enums";

type Strat = { kind: "company" } | { kind: "own"; status: "none" | "draft" | "sent" | "approved"; version: number } | { kind: "inherits"; from: string };
export type TreeUnit = { id: string; name: string; type: UnitType; depth: number; parentId: string | null; lead: string; leadInitials: string; leadColor: string; headcount: number; people: number; strategy: Strat; coverage: boolean[]; objectives: number; notLinked: number; progress: number; status: Status | null; parts: Record<string, string> };
export type TreeVM = {
  units: TreeUnit[]; pillars: { id: string; name: string }[];
  cascade: { id: string; name: string; objectives: { id: string; name: string; status: Status; departments: { id: string; name: string; unit: string; status: Status }[] }[] }[];
  unlinked: { id: string; name: string; unit: string }[];
  tiles: { units: number; approved: number; departments: number; coverage: number; notLinked: number; byType: Record<string, number>; pending: { name: string; status: string }[]; parts: { written: number; total: number }; notLinkedUnits: string[] };
};
const VIEWS = ["tree", "chart", "matrix", "cascade"] as const;

/** Strategy tree: Tree, Chart, Matrix, Cascade. Clicking a unit switches to it and opens its Foundation. */
export function StrategyTree({ d }: { d: TreeVM }) {
  const t = useT();
  const router = useRouter();
  const path = usePathname();
  const params = useSearchParams();
  const view = (VIEWS as readonly string[]).includes(params.get("view") ?? "") ? params.get("view")! : "tree";
  const setView = (v: string) => { const q = new URLSearchParams(params); q.set("view", v); router.replace(`${path}?${q}`); };
  const [q, setQ] = useState("");
  const [f, setF] = useState<FilterValues>({});
  const stratKey = (s: Strat) => (s.kind === "own" ? s.status : s.kind);
  // Expand / collapse a unit in the tree (prototype stx); while searching or filtering every match shows.
  const [shut, setShut] = useState<Record<string, boolean>>({});
  const filtering = !!(q || f.type || f.strategy);
  const hidden = (u: TreeUnit): boolean => { const p = d.units.find((x) => x.id === u.parentId); return !!p && (!!shut[p.id] || hidden(p)); };
  const hasKids = (id: string) => d.units.some((x) => x.parentId === id);
  const units = useMemo(() => d.units.filter((u) => (filtering || !hidden(u)) && (!q || `${u.name} ${u.lead}`.toLowerCase().includes(q.toLowerCase())) && (!f.type || u.type === f.type) && (!f.strategy || stratKey(u.strategy) === f.strategy)), [d.units, q, f, shut]); // eslint-disable-line react-hooks/exhaustive-deps
  // A unit opens its plan in the item drawer (with links to its plan and foundation), not a new page.
  const { open: openItem, isSelected } = useItem();
  const open = (id: string) => openItem(`unit:${id}`);
  const sel = (id: string) => isSelected(`unit:${id}`);
  const chip = (s: Strat) => s.kind === "company" ? <StrategyChip kind="approved" label={t("tree.company")} />
    : s.kind === "inherits" ? <StrategyChip kind="inherits" label={t("tree.inherits", { dept: s.from })} />
    : <span className="flex items-center gap-1.5"><StrategyChip kind={s.status} label={t(`strategy.${s.status}`)} />{s.version > 0 && <span className="text-[13px] text-mut">v{s.version}</span>}</span>;
  const tag = (u: TreeUnit) => <UnitTag type={u.type} typeLabel={t(`unitType.${u.type}`)} />;

  return (
    <ContentBox boxKey="strategy-tree" title={t("tree.box")} sub={t(`tree.view.${view}`)}
      actions={<ViewSwitch label={t("tree.views")} options={VIEWS.map((v) => ({ value: v, label: t(`tree.view.${v}`) }))} value={view} onChange={setView} />}
      bar={<FilterBar filterSetId="tree" placeholder={t("tree.search")} q={q} onQ={setQ} values={f} onValues={setF} count={t("tree.count", { n: units.length })}
        filters={[
          { key: "type", label: t("org.filter.type"), options: (["group", "department", "company", "team"] as const).map((x) => ({ value: x, label: t(`unitType.${x}`) })) },
          { key: "strategy", label: t("tree.strategy"), options: ["company", "approved", "sent", "draft", "none", "inherits"].map((x) => ({ value: x, label: t(x === "company" || x === "inherits" ? `tree.${x}Label` : `strategy.${x}`) })) },
        ]} />}>
      {view === "tree" && (
        <DataTable label={t("tree.box")} rows={units} rowKey={(u) => u.id} itemKey={(u) => `unit:${u.id}`} indent={q || f.type || f.strategy ? undefined : (u) => u.depth}
          columns={[
            { key: "unit", header: t("org.col.unit"), sort: (u) => u.name, cell: (u) => <span className="flex items-center gap-2 whitespace-nowrap font-semibold text-ink">
              {!filtering && hasKids(u.id) ? <button type="button" onClick={() => setShut({ ...shut, [u.id]: !shut[u.id] })} aria-expanded={!shut[u.id]} aria-label={t(shut[u.id] ? "tree.expand" : "tree.collapse", { name: u.name })} className="grid h-6 w-6 place-items-center rounded text-mut hover:bg-soft hover:text-navy"><Icon name={shut[u.id] ? "chevron-right" : "chevron-down"} size={14} /></button> : <span className="w-6" />}
              {u.name}{tag(u)}</span> },
            { key: "lead", header: t("org.col.lead"), cell: (u) => u.lead ? <span className="flex items-center gap-2 whitespace-nowrap"><PersonAvatar initials={u.leadInitials} color={u.leadColor} size={22} />{u.lead}</span> : "—" },
            { key: "people", header: t("tree.people"), align: "right", sort: (u) => u.people, cell: (u) => u.people },
            { key: "strategy", header: t("tree.strategy"), cell: (u) => chip(u.strategy) },
            { key: "dots", header: t("fnd.tab.pillars"), cell: (u) => <span role="img" className="flex gap-1" aria-label={t("tree.coverage", { n: u.coverage.filter(Boolean).length, m: u.coverage.length })}>{u.coverage.map((c, i) => <i key={i} className="h-2.5 w-2.5 rounded-full" style={{ background: c ? "var(--navy)" : "var(--track)" }} />)}</span> },
            { key: "objs", header: t("fnd.col.objectives"), cell: (u) => <span>{u.objectives}{u.notLinked > 0 && <span className="font-semibold text-[var(--st-off-tx)]"> · {t("tree.notLinkedN", { n: u.notLinked })}</span>}</span> },
            { key: "progress", header: t("plan.col.progress"), sort: (u) => u.progress, cell: (u) => u.status ? <span className="flex items-center gap-2 whitespace-nowrap"><ProgressBar value={u.progress} status={u.status} width={90} /><b className="text-ink">{u.progress}%</b></span> : <span className="text-[13px] text-mut">{t("tree.noKrs")}</span> },
            { key: "status", header: t("plan.col.status"), cell: (u) => u.status ? <StatusPill status={u.status} dot label={t(`status.${u.status}`)} /> : null },
          ]} />
      )}
      {view === "chart" && (
        <div className="overflow-x-auto py-4">
          <Chart units={units} parentId={units[0]?.parentId ?? null} t={t} open={open} sel={sel} />
        </div>
      )}
      {view === "matrix" && (
        <table className="w-full border-collapse text-[14px]" aria-label={t("tree.view.matrix")}>
          <thead><tr><th className="border-b border-bd px-2.5 py-3 text-left text-[13.5px] font-semibold text-mut">{t("org.col.unit")}</th>{d.pillars.map((p) => <th key={p.id} className="border-b border-bd px-2.5 py-3 text-left text-[13.5px] font-semibold text-mut">{p.name}</th>)}</tr></thead>
          <tbody>
            {units.filter((u) => u.type !== "group").map((u) => (
              <tr key={u.id} data-row={u.name} className="border-b border-bd-2 align-top">
                <td className="px-2.5 py-2.5"><button type="button" onClick={() => open(u.id)} className={`flex items-center gap-2 text-left font-semibold hover:text-navy ${sel(u.id) ? "text-navy underline" : "text-ink"}`}>{tag(u)}{u.name}</button></td>
                {d.pillars.map((p, i) => {
                  const part = u.parts[p.id];
                  const dept = u.type === "department";
                  return <td key={p.id} className="px-2.5 py-2.5" style={dept && !part ? { background: "var(--st-off-bg)", color: "var(--st-off-tx)" } : undefined}>
                    {dept ? (part || t("tree.noPart")) : <span className="text-mut">{u.coverage[i] ? t("tree.inheritsShort") : "—"}</span>}
                  </td>;
                })}
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {view === "cascade" && (
        <div className="flex flex-col gap-4 py-2">
          {d.cascade.map((p) => (
            <section key={p.id}>
              <TypeChip type="pillar" label={p.name} />
              <ul className="m-0 mt-2 flex list-none flex-col gap-2 p-0 pl-6">
                {p.objectives.map((o) => (
                  <li key={o.id}>
                    <span className="flex items-center gap-2"><TypeChip type="objective" label={t("plan.type.objective")} /><b className="font-semibold">{o.name}</b><StatusPill status={o.status} dot label={t(`status.${o.status}`)} /></span>
                    <ul className="m-0 mt-1 flex list-none flex-col gap-1 p-0 pl-8">
                      {o.departments.map((x) => <li key={x.id} className="flex items-center gap-2 text-[14.5px]"><span className="text-mut">↳</span>{x.name} <span className="text-mut">· {x.unit}</span><StatusPill status={x.status} dot label={t(`status.${x.status}`)} /></li>)}
                    </ul>
                  </li>
                ))}
              </ul>
            </section>
          ))}
          {d.unlinked.length > 0 && <section><h3 className="kicker mb-1">{t("tree.unlinked")}</h3><ul className="m-0 list-none p-0">{d.unlinked.map((o) => <li key={o.id} className="flex items-center gap-2 py-1 text-[14.5px]"><StrategyChip kind="not_linked" label={t("plan.notLinked")} />{o.name} <span className="text-mut">· {o.unit}</span></li>)}</ul></section>}
        </div>
      )}
    </ContentBox>
  );
}

function Chart({ units, parentId, t, open, sel }: { units: TreeUnit[]; parentId: string | null; t: (k: string, v?: Record<string, string | number>) => string; open: (id: string) => void; sel?: (id: string) => boolean }) {
  const level = units.filter((u) => u.parentId === parentId || (parentId === null && !units.some((x) => x.id === u.parentId)));
  if (!level.length) return null;
  return (
    <div className="flex justify-center gap-4">
      {level.map((u) => (
        <div key={u.id} className="flex flex-col items-center gap-4">
          <button type="button" onClick={() => open(u.id)} data-selected={sel?.(u.id) || undefined} className="w-[200px] rounded-box border border-bd bg-white p-3 text-left shadow-box hover:border-navy data-[selected]:ring-2 data-[selected]:ring-navy" style={{ borderTop: `4px solid var(--st-${{ on_track: "on", at_risk: "risk", off_track: "off", completed: "done", not_started: "ns" }[u.status ?? "not_started"]}-dot)` }}>
            <span className="text-[12px] font-bold uppercase tracking-[.06em] text-navy">{t(`unitType.${u.type}`)}</span>
            <b className="block text-[15px] text-ink">{u.name}</b>
            <span className="text-[13px] text-mut">{u.lead} · {u.headcount.toLocaleString("en")}</span>
          </button>
          <Chart units={units} parentId={u.id} t={t} open={open} sel={sel} />
        </div>
      ))}
    </div>
  );
}
