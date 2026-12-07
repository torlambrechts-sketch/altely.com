"use client";
import { useT } from "../Strings";
import { PERSPECTIVE_COUNT, landings, type FwPack, type Landing, type LevelCounts } from "@/lib/domain/frameworks";

/** Compare › Data flow (mockup FWC4): the org's items per level in Betelos (left) and where they land in one framework (right). Band height = number of items. */
export function FrameworkFlow({ p, base, counts }: { p: FwPack; base: FwPack; counts: LevelCounts }) {
  const t = useT();
  const w = 380, h = 300, gap = 6, xl = 92, xr = w - 132, bw = 10;
  const rows = landings(p, base, counts);
  const hOf = (n: number) => Math.max(10, n);
  const k = (h - 30) / (rows.reduce((s, r) => s + hOf(r.count), 0) * 1 + gap * (rows.length - 1));
  let y = 20;
  const placed = rows.map((r) => { const hh = hOf(r.count) * k, y0 = y; y += hh + gap * k; return { r, y0, hh }; });
  const dest = (r: Landing) => r.kind === "tags" ? t("fwc.flow.tags") : r.kind === "folded" ? t("fwc.flow.folded", { group: r.to.toLowerCase() }) : r.kind === "regrouped" ? t("fwc.flow.regrouped", { n: PERSPECTIVE_COUNT, group: r.to.toLowerCase() }) : r.to;
  const band = (r: Landing) => r.kind === "same" ? "var(--fw-flow-same)" : r.kind === "tags" || r.kind === "folded" ? "var(--fw-flow-hidden)" : "var(--fw-renamed-bd)";
  const mid = (xl + bw + xr) / 2;
  return (
    <svg viewBox={`0 0 ${w} ${h}`} width="100%" role="img" aria-label={t("fwc.flow.title", { org: "" })} data-testid="framework-flow" data-framework={p.key}>
      <text x={xl + bw / 2} y={10} fontSize={11} fontWeight={700} fill="var(--mut)" textAnchor="middle" letterSpacing=".06em">{base.name.toUpperCase()}</text>
      <text x={xr + bw / 2} y={10} fontSize={11} fontWeight={700} fill="var(--mut)" textAnchor="middle" letterSpacing=".06em">{p.name.toUpperCase()}</text>
      {placed.map(({ r, y0, hh }) => {
        const hidden = r.kind === "tags" || r.kind === "folded";
        return (
          <g key={r.level} data-level={r.level} data-kind={r.kind}>
            <path d={`M${xl + bw},${y0} C${mid},${y0} ${mid},${y0} ${xr},${y0} L${xr},${y0 + hh} C${mid},${y0 + hh} ${mid},${y0 + hh} ${xl + bw},${y0 + hh} Z`} fill={band(r)} fillOpacity={hidden ? 0.18 : 0.22} stroke={hidden ? band(r) : undefined} strokeDasharray={hidden ? "3 3" : undefined} />
            <rect x={xl} y={y0} width={bw} height={hh} rx={2} fill="var(--fw-betelos)" />
            <text x={xl - 8} y={y0 + hh / 2} fontSize={12} fill="var(--ink)" textAnchor="end" dominantBaseline="middle">{r.from} <tspan fill="var(--mut)">{r.count}</tspan></text>
            <rect x={xr} y={y0} width={bw} height={hh} rx={2} fill={hidden ? "var(--ibd)" : `var(--fw-${p.key}, var(--navy))`} />
            <text x={xr + bw + 8} y={y0 + hh / 2} fontSize={12} fontWeight={r.kind === "same" ? 400 : 600} fill={hidden ? "var(--mut)" : "var(--ink)"} dominantBaseline="middle">{dest(r)}</text>
          </g>
        );
      })}
    </svg>
  );
}
