"use client";
import { useT } from "../Strings";
import { ArcText } from "./Radial";
import { sectorPath, slice, polar } from "@/lib/domain/radial";
import { LEVELS, hoursPerMonth, isHidden, name, type FwPack, type Level, type LevelCounts } from "@/lib/domain/frameworks";

const R: Record<Level, [number, number]> = { ambition: [78, 140], pillar: [140, 202], obj: [202, 264], kr: [264, 326], ini: [326, 384], task: [384, 432] };
const DARK_TEXT: Level[] = ["ambition", "pillar"];

/** Compare › Wheel (mockup FWC7): one slice per framework, one coloured ring per level, names bent along the rings, navy outer band with name, scorecard and meeting hours. */
export function FrameworkWheel({ packs, base, counts, org }: { packs: FwPack[]; base: FwPack; counts: LevelCounts; org: string }) {
  const t = useT();
  const W = 1000, c = W / 2;
  const total = Object.values(counts).reduce((s, n) => s + n, 0);
  return (
    <svg viewBox={`0 0 ${W} ${W}`} width="100%" role="img" aria-label={t("fwc.wheel.title")} data-testid="framework-wheel">
      <defs>
        <pattern id="fw-hatch" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="7" height="7" fill="var(--hatch-b)" /><line x1="0" y1="0" x2="0" y2="7" stroke="var(--ibd)" strokeWidth="3" /></pattern>
      </defs>
      <circle cx={c} cy={c} r={498} fill="var(--navy)" />
      {packs.map((p, i) => {
        const { a0, a1, mid } = slice(i, packs.length);
        return (
          <g key={p.key} data-framework={p.key}>
            {LEVELS.map((l) => {
              const [r0, r1] = R[l]; const hid = isHidden(p, l); const same = name(p, l) === name(base, l);
              const fg = DARK_TEXT.includes(l) ? `var(--fw-ring-${l}-tx)` : "var(--white)";
              const dot = polar(c, c, r1 - 8, mid);
              return (
                <g key={l} data-level={l} data-hidden={hid || undefined} data-renamed={!same || undefined}>
                  <path d={sectorPath(c, c, r0, r1, a0, a1)} fill={hid ? "url(#fw-hatch)" : `var(--fw-ring-${l})`} stroke="var(--white)" strokeWidth={3} />
                  {hid ? <>
                    <ArcText cx={c} cy={c} r={(r0 + r1) / 2 + 7} a0={a0} a1={a1} text={name(p, l)} size={13} fill="var(--mut)" />
                    <ArcText cx={c} cy={c} r={(r0 + r1) / 2 - 9} a0={a0} a1={a1} text={t("fwc.wheel.hiddenTag")} size={9.5} fill="var(--mut)" weight={700} spacing={1} maxLines={1} />
                  </> : <>
                    <ArcText cx={c} cy={c} r={(r0 + r1) / 2} a0={a0} a1={a1} text={name(p, l)} size={l === "ambition" ? 13 : 15} fill={fg} weight={same ? 500 : 700} />
                    {!same && <circle cx={dot.x} cy={dot.y} r={3.5} fill="var(--white)" stroke="var(--navy)" strokeWidth={1.5} />}
                  </>}
                </g>
              );
            })}
            <path d={sectorPath(c, c, 432, 498, a0, a1)} fill="var(--navy)" stroke="var(--white)" strokeWidth={3} />
            <ArcText cx={c} cy={c} r={474} a0={a0} a1={a1} text={p.name} size={20} fill="var(--white)" weight={700} maxLines={1} />
            <ArcText cx={c} cy={c} r={450} a0={a0} a1={a1} text={t("fwc.wheel.bandTx", { kpi: name(p, "kpi"), cadence: t(`fwc.cad.${p.cadence}`).toLowerCase(), h: Math.round(hoursPerMonth(p)) })} size={11.5} fill="var(--on-navy-2)" maxLines={1} />
          </g>
        );
      })}
      <circle cx={c} cy={c} r={78} fill="var(--white)" stroke="var(--navy)" strokeWidth={3} />
      <text x={c} y={c - 8} fontSize={15} fontWeight={800} fill="var(--navy)" textAnchor="middle">{org}</text>
      <text x={c} y={c + 14} fontSize={12} fill="var(--t2)" textAnchor="middle">{t("fwc.wheel.centre", { n: total })}</text>
    </svg>
  );
}
