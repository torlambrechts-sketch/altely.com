"use client";
import type { Status } from "@/lib/domain/enums";

const TONE: Record<Status, string> = { on_track: "on", at_risk: "risk", off_track: "off", completed: "done", not_started: "ns" };
const MOVE = { worse: "var(--st-off-dot)", better: "var(--st-on-dot)", same: "var(--flow-same)" } as const;
const LANES: Status[] = ["completed", "on_track", "at_risk", "off_track"];

export type FlowRow = { key: string; name: string; from: Status; to: Status; move: "better" | "worse" | "same"; meta: string };

/** Status flow (prototype ckDiagram): last week's status on the left, this week's on the right, one strand per item, red when worse, green when better. */
export function StatusFlow({ rows, label, labels, onOpen }: { rows: FlowRow[]; label: string; labels: { lastWeek: string; thisWeek: string; status: (s: Status) => string; count: (n: number) => string; move: (r: FlowRow) => string }; onOpen: (key: string) => void }) {
  const SL = 26, GAP = 26, PAD = 8, W = 1000, X0 = 170, X1 = 560, NW = 14;
  const rank: Record<Status, number> = { completed: 0, on_track: 1, not_started: 1, at_risk: 2, off_track: 3 };
  const norm = (s: Status): Status => (s === "not_started" ? "on_track" : s);
  const R = rows.map((r) => ({ ...r, from: norm(r.from), to: norm(r.to) }));
  const lanes = LANES.filter((s) => R.some((r) => r.from === s || r.to === s));
  const stack = (right: boolean) => {
    let y = 34; const pos: Partial<Record<Status, { y: number; h: number; items: typeof R }>> = {};
    for (const s of lanes) {
      const items = R.filter((r) => (right ? r.to : r.from) === s).sort((a, b) => rank[right ? a.from : a.to] - rank[right ? b.from : b.to] || a.name.localeCompare(b.name));
      const h = Math.max(1, items.length) * SL + PAD * 2; pos[s] = { y, h, items }; y += h + GAP;
    }
    return { pos, h: y };
  };
  const A = stack(false), B = stack(true); const H = Math.max(A.h, B.h) + 6;
  const yOf = (st: Status, r: (typeof R)[number], right: boolean) => { const p = (right ? B : A).pos[st]!; return p.y + PAD + p.items.indexOf(r) * SL + SL / 2; };
  const xm = (X0 + NW + X1) / 2;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={label} className="block h-auto w-full overflow-visible" data-chart="status-flow">
      <text x={X0 + NW / 2} y={18} textAnchor="middle" className="fill-[var(--t2)] text-[12px] font-bold tracking-[.06em]">{labels.lastWeek}</text>
      <text x={X1 + NW / 2} y={18} textAnchor="middle" className="fill-[var(--t2)] text-[12px] font-bold tracking-[.06em]">{labels.thisWeek}</text>
      {R.map((r) => { const y0 = yOf(r.from, r, false), y1 = yOf(r.to, r, true); return (
        <g key={r.key} className="cursor-pointer [&:hover_.nm]:underline" onClick={() => onOpen(r.key)} data-flow={r.key}>
          <title>{`${r.name}: ${labels.status(r.from)} → ${labels.status(r.to)} (${r.meta})`}</title>
          <path d={`M${X0 + NW} ${y0} C ${xm} ${y0}, ${xm} ${y1}, ${X1} ${y1}`} stroke={MOVE[r.move]} strokeWidth={SL - 8} fill="none" strokeOpacity={r.move === "same" ? 0.35 : 0.5} />
          <text x={X1 + NW + 12} y={y1 + 5} className="nm fill-[var(--ink)] text-[13.5px] font-semibold">{r.name.length > 44 ? `${r.name.slice(0, 43)}…` : r.name}</text>
          <text x={W - 6} y={y1 + 5} textAnchor="end" className="fill-[var(--t2)] text-[12px]">{labels.move(r)} · {r.meta}</text>
        </g>); })}
      {lanes.map((s) => { const a = A.pos[s]!, b = B.pos[s]!; const fill = `var(--st-${TONE[s]}-dot)`; return (
        <g key={s} className="pointer-events-none">
          <rect x={X0} y={a.y} width={NW} height={a.h} rx={4} fill={fill} />
          <text x={X0 - 12} y={a.y + a.h / 2 - 4} textAnchor="end" className="fill-[var(--ink)] text-[14px] font-bold">{labels.status(s)}</text>
          <text x={X0 - 12} y={a.y + a.h / 2 + 14} textAnchor="end" className="fill-[var(--t2)] text-[12px]">{labels.count(a.items.length)}</text>
          <rect x={X1} y={b.y} width={NW} height={b.h} rx={4} fill={fill} />
        </g>); })}
    </svg>
  );
}

export type SlipRow = { key: string; name: string; before: string; after: string };

/** Slipped due dates (prototype ckDiagram slips): was due → now due on a month axis, with today marked. */
export function SlipTimeline({ rows, today, label, labels, onOpen }: { rows: SlipRow[]; today: string; label: string; labels: { today: string; days: (n: number) => string; month: (d: Date) => string }; onOpen: (key: string) => void }) {
  if (!rows.length) return null;
  const ms = (s: string) => Date.parse(`${s}T00:00:00Z`);
  const all = [...rows.flatMap((r) => [r.before, r.after]), today].sort();
  const f = new Date(ms(all[0]!)), l = new Date(ms(all[all.length - 1]!));
  const d0 = Date.UTC(f.getUTCFullYear(), f.getUTCMonth(), 1), d1 = Date.UTC(l.getUTCFullYear(), l.getUTCMonth() + 1, 1);
  const LX = 300, RX = 980, RH = 38, H = rows.length * RH + 44;
  const X = (s: string) => LX + ((ms(s) - d0) / (d1 - d0)) * (RX - LX);
  const ticks: Date[] = []; for (let d = new Date(d0); d.getTime() <= d1; d.setUTCMonth(d.getUTCMonth() + 1)) ticks.push(new Date(d));
  return (
    <svg viewBox={`0 0 1000 ${H}`} role="img" aria-label={label} className="block h-auto w-full overflow-visible" data-chart="slips">
      {ticks.map((tk) => { const x = LX + ((tk.getTime() - d0) / (d1 - d0)) * (RX - LX); return <g key={tk.getTime()}><line x1={x} y1={22} x2={x} y2={H - 6} stroke="var(--bd-2)" /><text x={x + 4} y={16} className="fill-[var(--t2)] text-[12px]">{labels.month(tk)}</text></g>; })}
      <line x1={X(today)} y1={22} x2={X(today)} y2={H - 6} stroke="var(--st-off-dot)" strokeWidth={1.5} />
      <text x={X(today) + 4} y={H - 8} className="fill-[var(--st-off-tx)] text-[12px]">{labels.today}</text>
      {rows.map((r, i) => { const y = 40 + i * RH, a = X(r.before), b = X(r.after); const n = Math.round((ms(r.after) - ms(r.before)) / 864e5); return (
        <g key={r.key} className="cursor-pointer" onClick={() => onOpen(r.key)} data-slip={r.key}>
          <title>{`${r.name}: ${r.before} → ${r.after}`}</title>
          <text x={0} y={y + 5} className="fill-[var(--ink)] text-[13.5px] font-semibold">{r.name.length > 34 ? `${r.name.slice(0, 33)}…` : r.name}</text>
          <line x1={a} y1={y} x2={b - 9} y2={y} stroke="var(--st-risk-dot)" strokeWidth={3} strokeDasharray="5 4" />
          <path d={`M${b - 10} ${y - 6} L${b} ${y} L${b - 10} ${y + 6}z`} fill="var(--st-risk-dot)" />
          <circle cx={a} cy={y} r={6} fill="var(--white)" stroke="var(--st-ns-dot)" strokeWidth={2} />
          <circle cx={b} cy={y} r={6.5} fill="var(--st-risk-dot)" />
          <text x={(a + b) / 2} y={y - 10} textAnchor="middle" className="fill-[var(--t2)] text-[12px]">{labels.days(n)}</text>
        </g>); })}
    </svg>
  );
}
