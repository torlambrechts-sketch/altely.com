"use client";
import { useT } from "../Strings";
import { Lines, Pill, wrap } from "./Radial";
import { polar, slice } from "@/lib/domain/radial";
import { CADENCES, hoursPerMonth, rhythmMarks, type Cadence, type FwPack } from "@/lib/domain/frameworks";

const RING: Record<Cadence, number> = { Daily: 110, Weekly: 200, Monthly: 290, Quarterly: 380 };

/** Compare › Rhythm (mockup FWC3): rings by cadence (daily inside, quarterly outside), one slice per framework, a dot per meeting (size = length) and a square for the scorecard. */
export function RhythmWheel({ packs }: { packs: FwPack[] }) {
  const t = useT();
  const W = 860, c = W / 2;
  return (
    <svg viewBox={`-260 -50 ${W + 520} ${W + 100}`} width="100%" role="img" aria-label={t("fwc.rhythm.title")} data-testid="rhythm-wheel">
      {[...CADENCES].reverse().map((cd, i) => <circle key={cd} cx={c} cy={c} r={RING[cd] + 45} fill={i % 2 ? "var(--white)" : "var(--bg)"} stroke="var(--bd)" />)}
      <circle cx={c} cy={c} r={65} fill="var(--navy)" />
      <text x={c} y={c} fontSize={14} fontWeight={700} fill="var(--white)" textAnchor="middle" dominantBaseline="middle">{t("fwc.rhythm.centre")}</text>
      {CADENCES.map((cd) => <text key={cd} x={c} y={c - RING[cd] - 30} fontSize={11} fontWeight={700} fill="var(--mut)" textAnchor="middle" letterSpacing=".08em">{t(`fwc.cad.${cd}`).toUpperCase()}</text>)}
      {packs.map((p, i) => {
        const s = slice(i, packs.length); const a = s.mid + Math.PI / packs.length; // slices start half a slice later, so the cadence labels sit on a divider
        const col = `var(--fw-${p.key}, var(--navy))`;
        // The scorecard goes first for frameworks whose next slice is crowded (Weekly operating system), so its label moves away.
        const marks = rhythmMarks(p); if (p.key === "os") marks.unshift(marks.pop()!);
        const by = new Map<Cadence, typeof marks>();
        marks.forEach((m) => by.set(m.cadence, [...(by.get(m.cadence) ?? []), m]));
        const pillText = t("fwc.rhythm.pill", { name: p.name, h: Math.round(hoursPerMonth(p)) });
        const pw = 7.6 * pillText.length + 26, side = Math.cos(a) > 0.3 ? 1 : Math.cos(a) < -0.3 ? -1 : 0;
        const pp = polar(c, c, 440, a);
        return (
          <g key={p.key} data-framework={p.key}>
            {[-1, 1].map((k) => { const b = a + (k * Math.PI) / packs.length, p0 = polar(c, c, 65, b), p1 = polar(c, c, 425, b); return <line key={k} x1={p0.x} y1={p0.y} x2={p1.x} y2={p1.y} stroke="var(--bd)" />; })}
            {[...by.entries()].flatMap(([cd, list]) => list.map((m, j) => {
              const off = m.kind === "scorecard" && list.length === 1 && p.rhythm.length ? -0.32 : ((j - (list.length - 1) / 2) * 125) / RING[cd];
              const q = polar(c, c, RING[cd], a + off);
              if (m.kind === "scorecard") return (
                <g key={`${cd}-sc`} data-mark="scorecard">
                  <rect x={q.x - 9} y={q.y - 9} width={18} height={18} rx={4} fill="var(--white)" stroke={col} strokeWidth={2.5} />
                  <Lines x={q.x} y={q.y - 22} lines={[t("fwc.rhythm.scLabel", { kpi: m.label })]} size={12.5} fill="var(--ink)" />
                </g>
              );
              const lines = [...wrap(m.label), t("fwc.rhythm.min", { n: m.minutes })];
              return (
                <g key={`${cd}-${m.label}`} data-mark="meeting">
                  <circle cx={q.x} cy={q.y} r={8 + Math.min(16, m.minutes / 30)} fill={col} stroke="var(--white)" strokeWidth={2} />
                  <Lines x={q.x} y={q.y + 32 + 7 * (lines.length - 1)} lines={lines} size={12.5} fill="var(--ink)" />
                </g>
              );
            }))}
            <Pill x={pp.x + (side * pw) / 2} y={polar(c, c, 465, a).y} text={pillText} fill="var(--white)" color="var(--ink)" stroke={col} />
          </g>
        );
      })}
    </svg>
  );
}
