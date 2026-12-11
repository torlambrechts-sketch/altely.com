"use client";
import { useT } from "../Strings";
import { ContentBox } from "../ContentBox";
import { useItem } from "../drawer/useItem";

type Cell = { id: string; title: string; status: { on: number; risk: number; off: number; none: number; total: number } };
export type AlignRow = { id: string; name: string; depth: number; cells: Cell[][] };
export type AlignCol = { id: string; title: string; coverage: number };

const tone = (h: Cell["status"]) => (!h.total || h.none === h.total ? "ns" : h.off > 0 ? "off" : h.risk > 0 ? "risk" : "on");

/** Strategy › Alignment (F5): units × strategic pillars. Each cell lists the objectives serving that pillar (open the drawer); the header says how many cover it, or "No OKRs support this". */
export function AlignmentMatrix({ cols, rows: all, q = "" }: { cols: AlignCol[]; rows: AlignRow[]; /** P3 search: keep objectives (and teams) whose name matches. */ q?: string }) {
  const t = useT();
  const { open } = useItem();
  const s = q.trim().toLowerCase();
  const rows = !s ? all : all.flatMap((r) => (r.name.toLowerCase().includes(s) ? [r] : (() => { const cells = r.cells.map((c) => c.filter((o) => o.title.toLowerCase().includes(s))); return cells.some((c) => c.length) ? [{ ...r, cells }] : []; })()));
  return (
    <ContentBox boxKey="strategy.alignment" title={t("align.title")} sub={t("align.sub")}>
      <div className="overflow-x-auto p-6">
        <table className="w-full border-separate border-spacing-1 text-sm" data-alignment>
          <caption className="sr-only">{t("align.title")}</caption>
          <thead><tr>
            <th scope="col" className="px-2 py-2 text-left text-xs font-semibold text-fg-muted">{t("align.unit")}</th>
            {cols.map((c) => (
              <th key={c.id} scope="col" className="px-2 py-2 text-left align-bottom" data-coverage={c.id}>
                <span className="block text-sm font-bold text-fg">{c.title}</span>
                <span className={c.coverage || c.id === "none" ? "text-xs font-normal text-fg-muted" : "text-xs font-semibold text-danger-fg"}>
                  {c.id === "none" ? t("align.notLinkedN", { n: c.coverage }) : c.coverage ? t("align.coverage", { n: c.coverage }) : t("align.noOkrs")}</span>
              </th>
            ))}
          </tr></thead>
          <tbody>{!rows.length && <tr><td colSpan={cols.length + 1} className="px-2 py-4 text-sm text-fg-muted">{t("align.noMatch")}</td></tr>}{rows.map((r) => (
            <tr key={r.id}>
              <th scope="row" className="whitespace-nowrap px-2 py-2 text-left align-top font-normal text-fg">{"  ".repeat(r.depth)}{r.name}</th>
              {r.cells.map((objs, i) => (
                <td key={cols[i]!.id} className="rounded-control bg-page px-2 py-2 align-top">
                  <ul className="m-0 flex list-none flex-col gap-1 p-0">
                    {objs.map((o) => <li key={o.id}><button type="button" data-item onClick={() => open(`obj:${o.id}`)} className="flex items-start gap-2 rounded-control text-left text-sm text-fg outline-none hover:text-accent focus-visible:ring-2 focus-visible:ring-accent">
                      <i aria-hidden className="mt-2 inline-block h-2 w-2 shrink-0 rounded-full" style={{ background: `var(--st-${tone(o.status)}-dot)` }} />{o.title}</button></li>)}
                  </ul>
                </td>
              ))}
            </tr>
          ))}</tbody>
        </table>
      </div>
    </ContentBox>
  );
}
