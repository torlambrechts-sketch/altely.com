"use client";
import { cn } from "../cn";

const H = 118;

/** Stacked bars per week (on track at the bottom, at risk, off track on top), 2 px gaps, rounded tops (prototype ovWeekBars). */
export function WeekBars({ weeks, label, title }: { weeks: { index: number; on: number; risk: number; off: number }[]; label: string; title: (w: { index: number; on: number; risk: number; off: number }) => string }) {
  const max = Math.max(1, ...weeks.map((w) => w.on + w.risk + w.off));
  const bw = 22, gap = 10, W = weeks.length * (bw + gap);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="h-[118px] w-full" preserveAspectRatio="none" role="img" aria-label={label}>
      {weeks.map((w, i) => {
        const x = i * (bw + gap) + 2;
        let y = H;
        const seg = (v: number, color: string, k: string) => { if (!v) return null; const h = Math.max(3, (v / max) * (H - 6)); y -= h; return <rect key={k} x={x} y={y + 1} width={bw} height={h - 2} rx={2} fill={color} />; };
        return (
          <g key={w.index} data-week={w.index}>
            <title>{title(w)}</title>
            {seg(w.on, "var(--ov-on)", "on")}{seg(w.risk, "var(--ov-risk)", "risk")}{seg(w.off, "var(--ov-off)", "off")}
            <rect x={x - gap / 2} y={0} width={bw + gap} height={H} fill="transparent" />
          </g>
        );
      })}
    </svg>
  );
}

/** Actual (solid) against expected pace (dashed), 0–100 %, with recessive grid lines (prototype planOverview c2). */
export function PaceLine({ actual, expected, label, title }: { actual: (number | null)[]; expected: number[]; label: string; title: (i: number) => string }) {
  const W = 260, n = expected.length;
  const x = (i: number) => (i * W) / Math.max(1, n - 1), y = (v: number) => H - 4 - (v / 100) * (H - 12);
  const path = (a: (number | null)[]) => a.map((v, i) => (v == null ? null : `${x(i).toFixed(1)} ${y(v).toFixed(1)}`)).filter(Boolean).map((p, i) => `${i ? "L" : "M"}${p}`).join(" ");
  const last = actual.length - 1;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="h-[118px] w-full" preserveAspectRatio="none" role="img" aria-label={label}>
      {[25, 50, 75].map((g) => <line key={g} x1={0} x2={W} y1={y(g)} y2={y(g)} stroke="var(--ov-grid)" />)}
      <path d={path(expected)} fill="none" stroke="var(--ov-pace)" strokeWidth={2} strokeDasharray="5 4" vectorEffect="non-scaling-stroke" />
      <path d={path(actual)} fill="none" stroke="var(--ov-line)" strokeWidth={2} vectorEffect="non-scaling-stroke" />
      {actual[last] != null && <circle cx={x(last)} cy={y(actual[last]!)} r={4.5} fill="var(--ov-line)" />}
      {expected.map((_, i) => <rect key={i} x={x(i) - W / Math.max(1, n - 1) / 2} y={0} width={W / Math.max(1, n - 1)} height={H} fill="transparent"><title>{title(i)}</title></rect>)}
    </svg>
  );
}

/** Horizontal bars with name and %, each a button (click filters the page below; prototype ovf). */
export function BarList({ rows, onPick, pickLabel, pickHint }: { rows: { id: string; name: string; value: number; color: string; pressed?: boolean; text?: string }[]; onPick?: (id: string) => void; pickLabel?: (name: string, value: number) => string; pickHint?: string }) {
  return (
    <div className="flex flex-col gap-1">
      {rows.map((r) => (
        <button key={r.id} type="button" disabled={!onPick} onClick={() => onPick?.(r.id)} aria-pressed={onPick ? !!r.pressed : undefined} title={pickLabel?.(r.name, r.value)} data-pick={r.name}
          className={cn("grid grid-cols-[minmax(0,1fr)_90px_44px] items-center gap-3 rounded-btn px-1 py-1 text-left text-[14px] outline-none focus-visible:ring-2 focus-visible:ring-white", onPick && "hover:bg-white/10", r.pressed && "bg-white/15")}>
          <span className="truncate">{r.name}</span>
          <span className="h-[7px] overflow-hidden rounded-full bg-[var(--ov-track)]"><i className="block h-full rounded-full" style={{ width: `${r.value}%`, background: r.color }} /></span>
          <b className="text-right">{r.text ?? `${r.value} %`}</b>
          {pickHint && <span className="sr-only">, {pickHint}</span>}
        </button>
      ))}
    </div>
  );
}

/** Bars with a count at the end (Initiatives by status). */
export function CountBars({ rows }: { rows: { id: string; name: string; n: number; color: string }[] }) {
  const max = Math.max(1, ...rows.map((r) => r.n));
  return (
    <div className="flex flex-col gap-1.5">
      {rows.map((r) => (
        <div key={r.id} className="grid grid-cols-[minmax(0,130px)_1fr_24px] items-center gap-3 text-[14px]" title={`${r.name}: ${r.n}`}>
          <span className="truncate">{r.name}</span>
          <span className="h-[7px] overflow-hidden rounded-full bg-[var(--ov-track)]"><i className="block h-full rounded-full" style={{ width: `${(r.n / max) * 100}%`, background: r.color }} /></span>
          <b className="text-right">{r.n}</b>
        </div>
      ))}
    </div>
  );
}

/** Key number tiles. */
export function KeyTiles({ tiles }: { tiles: { label: string; value: string; tone?: "good" | "warn" }[] }) {
  return (
    <div className="grid grid-cols-3 gap-1.5">
      {tiles.map((x) => (
        <div key={x.label} className="rounded-md bg-[var(--ov-tile)] px-2.5 py-2">
          <b className="block text-[17px]" style={{ color: x.tone ? `var(--ov-${x.tone})` : undefined }}>{x.value}</b>
          <span className="block text-[12px] leading-tight text-on-navy-2">{x.label}</span>
        </div>
      ))}
    </div>
  );
}

/** Short list: dot, name, meta; each opens its item. */
export function MiniList({ items, onOpen }: { items: { key: string; name: string; meta: string; color: string }[]; onOpen?: (key: string) => void }) {
  return (
    <ul className="m-0 flex list-none flex-col gap-1 p-0">
      {items.map((x) => (
        <li key={x.key}>
          <button type="button" onClick={() => onOpen?.(x.key)} className="grid w-full grid-cols-[8px_minmax(0,1fr)_auto] items-center gap-2 rounded-btn px-1 py-0.5 text-left text-[13.5px] outline-none hover:bg-white/10 focus-visible:ring-2 focus-visible:ring-white">
            <i aria-hidden className="h-2 w-2 rounded-full" style={{ background: x.color }} />
            <b className="truncate">{x.name}</b>
            <span className="max-w-[120px] truncate text-[12.5px] text-on-navy-2">{x.meta}</span>
          </button>
        </li>
      ))}
    </ul>
  );
}

/** The strategy road (prototype fndJourney): baseline → horizons → summit flag, travelled part lighter, "you are here" pin on the current stop. */
export function JourneyRoad({ stops, now, pin, label }: { stops: number; now: number; pin: string; label: string }) {
  const N = Math.max(2, stops);
  const P = Array.from({ length: N }, (_, i) => [20 + i * (1060 / (N - 1)), i === N - 1 ? 26 : i % 2 ? 60 : 118] as const);
  const seg = (a: readonly number[], b: readonly number[]) => { const mx = (a[0]! + b[0]!) / 2; return `C ${mx} ${a[1]}, ${mx} ${b[1]}, ${b[0]} ${b[1]}`; };
  const path = (to: number) => `M${P[0]![0]} ${P[0]![1]} ${P.slice(1, to + 1).map((p, i) => seg(P[i]!, p)).join(" ")}`;
  const all = path(N - 1);
  return (
    <div className="relative h-[150px]">
      <svg viewBox="0 -10 1100 160" preserveAspectRatio="none" role="img" aria-label={label} className="h-full w-full text-white">
        <path d={all} fill="none" stroke="var(--road)" strokeWidth={20} strokeLinecap="round" />
        {now > 0 && <path d={path(now)} fill="none" stroke="var(--road-done)" strokeWidth={20} strokeLinecap="round" />}
        <path d={all} fill="none" stroke="currentColor" strokeWidth={2} strokeDasharray="8 10" opacity={0.5} />
        {P.map(([x, y], i) => i === now ? <circle key={i} cx={x} cy={y} r={15} fill="var(--ov-good)" stroke="currentColor" strokeWidth={4} />
          : i === N - 1 ? <g key={i}><path d={`M${x} ${y} V${y - 26}`} stroke="currentColor" strokeWidth={3} /><path d={`M${x} ${y - 26} l22 7 l-22 7z`} fill="var(--ov-warn)" /><circle cx={x} cy={y} r={10} fill="var(--ov-warn)" stroke="currentColor" strokeWidth={3} /></g>
          : <circle key={i} cx={x} cy={y} r={10} fill={i < now ? "currentColor" : "var(--road)"} stroke="currentColor" strokeWidth={3} />)}
      </svg>
      <span className="absolute -translate-x-1/2 whitespace-nowrap rounded-md bg-[var(--ov-good)] px-2.5 py-1 text-[12.5px] font-bold text-[var(--st-on-tx)]" style={{ left: `${(P[now]![0] / 1100) * 100}%`, top: P[now]![1] > 90 ? 112 : 0 }}>{pin}</span>
    </div>
  );
}
