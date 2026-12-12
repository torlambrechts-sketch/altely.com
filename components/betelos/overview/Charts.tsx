"use client";
import Link from "next/link";
import { useApp, useT } from "../Strings";
import { href } from "../nav";
import type { Tone } from "@/lib/domain/okr";

const dot = (tone: Tone) => `var(--st-${tone}-dot)`;
const signedNum = (v: number) => `${v > 0 ? "+" : v < 0 ? "−" : ""}${Math.abs(v)}`;

/** A small trend line (F22 map cards and side panels): the values left to right, nulls skipped; decorative, its numbers are shown next to it. */
export function Sparkline({ values, width = 72, height = 24 }: { values: (number | null)[]; width?: number; height?: number }) {
  const pts = values.map((v, i) => [i, v] as const).filter((p): p is readonly [number, number] => p[1] != null);
  if (pts.length < 2) return null;
  const lo = Math.min(...pts.map((p) => p[1])), hi = Math.max(...pts.map((p) => p[1])), span = hi - lo || 1, n = Math.max(1, values.length - 1);
  const d = pts.map(([i, v], k) => `${k ? "L" : "M"}${((i / n) * (width - 4) + 2).toFixed(1)},${(height - 2 - ((v - lo) / span) * (height - 4)).toFixed(1)}`).join(" ");
  return <svg aria-hidden data-sparkline width={width} height={height} className="shrink-0"><path d={d} fill="none" stroke="var(--accent)" strokeWidth={1.5} strokeLinejoin="round" strokeLinecap="round" /></svg>;
}

/**
 * Weekly bars around a zero line (e.g. net confidence, −100 to 100). The last bar is the current week, highlighted and labelled.
 * Each bar shows its value on hover; a hidden table carries the same numbers for screen readers.
 */
export function WeekBars({ label, points, height = 160, percent = false, max }: { label: string; points: { label: string; value: number | null }[]; height?: number; /** Values are 0–100 %, shown as "56%". */ percent?: boolean; /** A fixed top (e.g. 10 for confidence 1–10); values are then shown as plain numbers. */ max?: number }) {
  const t = useT();
  const signed = (v: number) => (percent ? `${v}%` : max !== undefined ? String(v) : signedNum(v));
  const vals = points.map((p) => p.value ?? 0);
  const top = max ?? Math.max(50, Math.ceil(Math.max(...vals, 0) / 25) * 25);
  const bottom = Math.min(0, Math.floor(Math.min(...vals, 0) / 25) * 25);
  const W = 100 * points.length, pad = 20, plotH = height - pad * 2;
  const y = (v: number) => pad + ((top - v) / (top - bottom)) * plotH;
  const zero = y(0);
  return (
    <figure className="m-0" data-chart="week-bars">
      <svg viewBox={`0 0 ${W} ${height}`} width="100%" height={height} aria-hidden className="block overflow-visible">
        <line x1={0} x2={W} y1={zero} y2={zero} stroke="var(--chart-axis)" strokeWidth={2} />
        {points.map((p, i) => {
          const now = i === points.length - 1, v = p.value ?? 0;
          const y0 = Math.min(y(v), zero), h = Math.max(Math.abs(y(v) - zero), 2);
          return (
            <g key={p.label}>
              <title>{`${p.label}: ${p.value === null ? "—" : signed(p.value)}`}</title>
              {/* Wide invisible hit area so the hover value is easy to reach. */}
              <rect x={i * 100 + 4} y={0} width={92} height={height} fill="transparent" />
              <rect x={i * 100 + 30} y={y0} width={40} height={h} rx={4} fill={now ? "var(--chart-bar-now)" : "var(--chart-bar)"} />
              {p.value !== null && <text x={i * 100 + 50} y={v >= 0 ? y0 - 6 : y0 + h + 14} textAnchor="middle" fontSize={now ? 14 : 12} fontWeight={now ? 700 : 400} fill={now ? "var(--fg)" : "var(--fg-2)"}>{signed(p.value)}</text>}
              <text x={i * 100 + 50} y={height - 2} textAnchor="middle" fontSize={12} fill={now ? "var(--fg)" : "var(--fg-muted)"} fontWeight={now ? 700 : 400}>{p.label}</text>
            </g>
          );
        })}
      </svg>
      <table className="sr-only">
        <caption>{label}</caption>
        <thead><tr><th>{t("chart.week")}</th><th>{t("chart.value")}</th></tr></thead>
        <tbody>{points.map((p) => <tr key={p.label}><td>{p.label}</td><td>{p.value === null ? "—" : signed(p.value)}</td></tr>)}</tbody>
      </table>
    </figure>
  );
}

export type DonutSlice = { key: string; label: string; value: number; tone: Tone; route?: string };

/** Donut of a whole split into parts (e.g. key results by status), total in the middle, legend with counts. Legend entries with a route are links. */
export function HealthDonut({ label, total, slices, size = 140 }: { label: string; total: string; slices: DonutSlice[]; size?: number }) {
  const { slug } = useApp();
  // A route may end in #anchor (e.g. the list it filters); the anchor stays out of the query.
  const link = (route: string) => { const [r, hash] = route.split("#"); return href(slug, r ?? "", null) + (hash ? `#${hash}` : ""); };
  const sum = slices.reduce((s, x) => s + x.value, 0);
  const r = 15.9155, C = 100; // circumference 100 → dash lengths in percent
  const gap = sum && slices.filter((x) => x.value).length > 1 ? 1.2 : 0;
  let off = 25;
  return (
    <figure className="m-0 flex items-center gap-6" data-chart="health-donut">
      <div className="relative shrink-0" style={{ width: size, height: size }}>
        <svg viewBox="0 0 42 42" width={size} height={size} aria-hidden>
          <circle cx={21} cy={21} r={r} fill="none" stroke="var(--track)" strokeWidth={5} />
          {sum > 0 && slices.filter((x) => x.value).map((x) => {
            const len = (x.value / sum) * C;
            const el = <circle key={x.key} cx={21} cy={21} r={r} fill="none" stroke={dot(x.tone)} strokeWidth={5} strokeDasharray={`${Math.max(len - gap, 0.1)} ${C - Math.max(len - gap, 0.1)}`} strokeDashoffset={off}><title>{`${x.label}: ${x.value}`}</title></circle>;
            off -= len;
            return el;
          })}
        </svg>
        <div className="absolute inset-0 grid place-items-center text-center"><div><div className="text-xl font-bold leading-tight text-fg">{sum}</div><div className="text-xs text-fg-muted">{total}</div></div></div>
      </div>
      <figcaption className="sr-only">{label}</figcaption>
      <ul className="m-0 flex list-none flex-col gap-2 p-0 text-sm">
        {slices.map((x) => {
          const body = <><i aria-hidden className="h-3 w-3 rounded-full" style={{ background: dot(x.tone) }} /><span className="flex-1 text-fg-2">{x.label}</span><b className="text-fg">{x.value}</b></>;
          return (
            <li key={x.key}>
              {x.route ? <Link prefetch={false} href={link(x.route)} className="flex min-w-40 items-center gap-2 rounded-control px-2 py-1 hover:bg-soft">{body}</Link>
                : <span className="flex min-w-40 items-center gap-2 px-2 py-1">{body}</span>}
            </li>
          );
        })}
      </ul>
    </figure>
  );
}

/** A score from −100 to 100 as a ring: the arc is its size, the colour its tone, the number in the middle. */
export function ConfidenceRing({ value, tone, size = "md", label }: { value: number | null; tone: Tone; size?: "sm" | "md" | "lg"; label: string }) {
  const px = { sm: 44, md: 56, lg: 80 }[size];
  const r = 15.9155, len = value === null ? 0 : Math.max(Math.abs(value), 2);
  return (
    <span role="img" aria-label={`${label}: ${value === null ? "—" : signedNum(value)}`} className="relative inline-grid shrink-0 place-items-center" style={{ width: px, height: px }} data-chart="confidence-ring">
      <svg viewBox="0 0 42 42" width={px} height={px} aria-hidden className="absolute inset-0">
        <circle cx={21} cy={21} r={r} fill="none" stroke="var(--track)" strokeWidth={4} />
        {len > 0 && <circle cx={21} cy={21} r={r} fill="none" stroke={dot(tone)} strokeWidth={4} strokeLinecap="round" strokeDasharray={`${len} ${100 - len}`} strokeDashoffset={25} />}
      </svg>
      <span aria-hidden className={size === "sm" ? "text-xs font-bold text-fg" : size === "md" ? "text-sm font-bold text-fg" : "text-lg font-bold text-fg"}>{value === null ? "—" : signedNum(value)}</span>
    </span>
  );
}

export type TrendPoint = { n: number; label: string; actual: number | null; ideal: number; actualText: string | null; idealText: string };

/**
 * A key result's value by week of the period (solid line, accent) against the ideal path from start to target (dashed, grey).
 * The latest value is labelled; every point has a hover title; a hidden table carries the numbers for screen readers.
 */
export function TrendLine({ label, points, markers = [], height = 160, onPoint, pointLabel }: { label: string; points: TrendPoint[]; markers?: { n: number; label: string }[]; height?: number;
  /** F11: points become buttons (click or Enter), e.g. to comment on that week. */ onPoint?: (p: TrendPoint) => void; pointLabel?: (p: TrendPoint) => string }) {
  const t = useT();
  const vals = points.flatMap((p) => (p.actual === null ? [p.ideal] : [p.ideal, p.actual]));
  const lo = Math.min(...vals), hi = Math.max(...vals), span = hi - lo || 1;
  const W = 520, padX = 8, padTop = 24, padBottom = 24, plotH = height - padTop - padBottom;
  const x = (n: number) => padX + ((n - 1) / Math.max(1, points.length - 1)) * (W - padX * 2);
  const y = (v: number) => padTop + ((hi - v) / span) * plotH;
  const actual = points.filter((p) => p.actual !== null);
  const last = actual[actual.length - 1];
  const ideal = points.map((p) => `${x(p.n)},${y(p.ideal)}`).join(" ");
  const line = actual.map((p) => `${x(p.n)},${y(p.actual!)}`).join(" ");
  const ticks = [points[0], last, points[points.length - 1]].filter((p, i, a): p is TrendPoint => !!p && a.findIndex((q) => q?.n === p.n) === i);
  return (
    <figure className="m-0 flex flex-col gap-2" data-chart="trend-line">
      <svg viewBox={`0 0 ${W} ${height}`} width="100%" height={height} aria-hidden={onPoint ? undefined : true} role={onPoint ? "group" : undefined} aria-label={onPoint ? label : undefined} className="block overflow-visible">
        <line x1={padX} x2={W - padX} y1={height - padBottom} y2={height - padBottom} stroke="var(--chart-axis)" strokeWidth={1} />
        {markers.map((m, i) => (
          <g key={i} data-trend-marker>
            <title>{m.label}</title>
            <line x1={x(m.n)} x2={x(m.n)} y1={padTop - 8} y2={height - padBottom} stroke="var(--fg-muted)" strokeWidth={1.5} strokeDasharray="2 3" />
            <circle cx={x(m.n)} cy={padTop - 8} r={4} fill="var(--fg-muted)" />
          </g>
        ))}
        <polyline points={ideal} fill="none" stroke="var(--chart-ideal)" strokeWidth={2} strokeDasharray="6 5" />
        {line && <polyline points={line} fill="none" stroke="var(--accent)" strokeWidth={2} strokeLinejoin="round" />}
        {actual.map((p) => (
          <g key={p.n} {...(onPoint ? { role: "button", tabIndex: 0, "aria-label": `${p.label}: ${p.actualText}. ${pointLabel?.(p) ?? ""}`, "data-trend-point": p.n, className: "cursor-pointer outline-none [&:focus-visible>circle:first-of-type]:stroke-accent",
            onClick: () => onPoint(p), onKeyDown: (e: React.KeyboardEvent) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onPoint(p); } } } : {})}>
            <title>{`${p.label}: ${p.actualText} (${t("okr.trendIdeal")} ${p.idealText})${onPoint && pointLabel ? ` · ${pointLabel(p)}` : ""}`}</title>
            <circle cx={x(p.n)} cy={y(p.actual!)} r={12} fill="transparent" strokeWidth={2} />
            <circle cx={x(p.n)} cy={y(p.actual!)} r={p === last ? 5 : 3.5} fill="var(--accent)" stroke="var(--surface)" strokeWidth={2} />
          </g>
        ))}
        {last && <text x={x(last.n)} y={y(last.actual!) - 10} textAnchor="middle" fontSize={13} fontWeight={700} fill="var(--fg)">{last.actualText}</text>}
        {ticks.map((p) => <text key={p.n} x={x(p.n)} y={height - 4} textAnchor={p.n === 1 ? "start" : p.n === points.length ? "end" : "middle"} fontSize={12} fill={p === last ? "var(--fg)" : "var(--fg-muted)"} fontWeight={p === last ? 700 : 400}>{p.label}</text>)}
      </svg>
      <figcaption className="flex gap-4 text-xs text-fg-muted">
        <span className="flex items-center gap-2"><svg width="20" height="8" aria-hidden><line x1="0" x2="20" y1="4" y2="4" stroke="var(--accent)" strokeWidth="2" /></svg>{t("okr.trendActual")}</span>
        <span className="flex items-center gap-2"><svg width="20" height="8" aria-hidden><line x1="0" x2="20" y1="4" y2="4" stroke="var(--chart-ideal)" strokeWidth="2" strokeDasharray="6 5" /></svg>{t("okr.trendIdeal")}</span>
      </figcaption>
      <table className="sr-only">
        <caption>{label}</caption>
        <thead><tr><th>{t("chart.week")}</th><th>{t("okr.trendActual")}</th><th>{t("okr.trendIdeal")}</th></tr></thead>
        <tbody>{points.map((p) => <tr key={p.n}><td>{p.label}</td><td>{p.actualText ?? "—"}</td><td>{p.idealText}</td></tr>)}</tbody>
      </table>
      {markers.length > 0 && <ul className="sr-only">{markers.map((m, i) => <li key={i}>{m.label}</li>)}</ul>}
    </figure>
  );
}

/** Teams by week, each cell a share (0–100) coloured good / watch / poor (80+, 50+, below); a real table, so screen readers read it as one. */
export function HeatMap({ label, cols, rows }: { label: string; cols: string[]; rows: { id: string; label: string; cells: (number | null)[] }[] }) {
  const tone = (v: number | null) => (v === null ? "ns" : v >= 80 ? "on" : v >= 50 ? "risk" : "off");
  return (
    <table className="w-full border-separate border-spacing-1 text-xs" data-chart="heat-map">
      <caption className="sr-only">{label}</caption>
      <thead><tr><th scope="col" className="sr-only">{label}</th>{cols.map((c) => <th key={c} scope="col" className="px-1 py-1 text-center font-semibold text-fg-muted">{c}</th>)}</tr></thead>
      <tbody>{rows.map((r) => (
        <tr key={r.id}>
          <th scope="row" className="whitespace-nowrap pr-3 text-left text-sm font-normal text-fg">{r.label}</th>
          {r.cells.map((v, i) => <td key={i} data-heat={tone(v)} className="h-8 min-w-12 rounded-control text-center font-semibold" style={{ background: `var(--st-${tone(v)}-bg)`, color: `var(--st-${tone(v)}-tx)` }}>{v === null ? "—" : `${v}%`}</td>)}
        </tr>
      ))}</tbody>
    </table>
  );
}

/**
 * Confidence accuracy: each key result's confidence at mid-cycle (0–10, across) against its final score (0.0–1.0, up).
 * Dots on the dashed diagonal were predicted well; above it the team was too cautious, below too hopeful. A hidden table carries the numbers.
 */
export function AccuracyScatter({ label, points, height = 240 }: { label: string; points: { id: string; label: string; confidence: number; score: number }[]; height?: number }) {
  const t = useT();
  const W = 520, pad = 32, top = 12;
  const x = (c: number) => pad + (c / 10) * (W - pad - 12);
  const y = (s: number) => top + (1 - s) * (height - top - pad);
  return (
    <figure className="m-0 flex flex-col gap-2" data-chart="accuracy">
      <svg viewBox={`0 0 ${W} ${height}`} width="100%" height={height} aria-hidden className="block overflow-visible">
        <line x1={x(0)} x2={x(10)} y1={y(0)} y2={y(0)} stroke="var(--chart-axis)" strokeWidth={1} />
        <line x1={x(0)} x2={x(0)} y1={y(0)} y2={y(1)} stroke="var(--chart-axis)" strokeWidth={1} />
        <line x1={x(0)} x2={x(10)} y1={y(0)} y2={y(1)} stroke="var(--chart-ideal)" strokeWidth={2} strokeDasharray="6 5" />
        {[0, 5, 10].map((c) => <text key={c} x={x(c)} y={height - 12} textAnchor="middle" fontSize={12} fill="var(--fg-muted)">{c}</text>)}
        {[0, 0.5, 1].map((s) => <text key={s} x={pad - 8} y={y(s) + 4} textAnchor="end" fontSize={12} fill="var(--fg-muted)">{s.toFixed(1)}</text>)}
        {points.map((p) => (
          <g key={p.id} data-accuracy-point>
            <title>{t("retro.point", { kr: p.label, c: p.confidence, s: p.score.toFixed(1) })}</title>
            <circle cx={x(p.confidence)} cy={y(p.score)} r={10} fill="transparent" />
            <circle cx={x(p.confidence)} cy={y(p.score)} r={5} fill="var(--accent)" fillOpacity={0.7} stroke="var(--surface)" strokeWidth={1.5} />
          </g>
        ))}
      </svg>
      <figcaption className="flex flex-col gap-1 text-xs text-fg-muted"><span>{t("retro.axisX")} · {t("retro.axisY")}</span><span>{t("retro.legend")}</span></figcaption>
      <table className="sr-only">
        <caption>{label}</caption>
        <thead><tr><th>{t("okr.col.kr")}</th><th>{t("retro.axisX")}</th><th>{t("retro.axisY")}</th></tr></thead>
        <tbody>{points.map((p) => <tr key={p.id}><td>{p.label}</td><td>{p.confidence}</td><td>{p.score.toFixed(1)}</td></tr>)}</tbody>
      </table>
    </figure>
  );
}

/** Confidence spread by week (AC22): a band from the lowest to the highest share confidence (0–10), never an average. */
export function SpreadBand({ label, points, height = 120 }: { label: string; points: { label: string; low: number; high: number }[]; height?: number }) {
  const t = useT();
  const W = 520, padX = 8, padTop = 8, padBottom = 24, plotH = height - padTop - padBottom;
  const x = (i: number) => padX + (points.length === 1 ? (W - padX * 2) / 2 : (i / (points.length - 1)) * (W - padX * 2));
  const y = (v: number) => padTop + ((10 - v) / 10) * plotH;
  const top = points.map((p, i) => `${x(i)},${y(p.high)}`), bottom = points.map((p, i) => `${x(i)},${y(p.low)}`).reverse();
  return (
    <figure className="m-0 flex flex-col gap-2" data-chart="spread-band">
      <svg viewBox={`0 0 ${W} ${height}`} width="100%" height={height} aria-hidden className="block overflow-visible">
        <line x1={padX} x2={W - padX} y1={height - padBottom} y2={height - padBottom} stroke="var(--chart-axis)" strokeWidth={1} />
        <polygon points={[...top, ...bottom].join(" ")} fill="var(--accent)" fillOpacity={0.15} stroke="var(--accent)" strokeWidth={1.5} />
        {points.map((p, i) => <g key={p.label}><title>{t("share.spread", { low: p.low, high: p.high })}</title>
          <line x1={x(i)} x2={x(i)} y1={y(p.high)} y2={y(p.low)} stroke="var(--accent)" strokeWidth={2} /></g>)}
        {points.map((p, i) => (i === 0 || i === points.length - 1) && <text key={p.label} x={x(i)} y={height - 4} textAnchor={i === 0 ? "start" : "end"} fontSize={12} fill="var(--fg-muted)">{p.label}</text>)}
      </svg>
      <table className="sr-only">
        <caption>{label}</caption>
        <thead><tr><th>{t("chart.week")}</th><th>{t("share.low")}</th><th>{t("share.high")}</th></tr></thead>
        <tbody>{points.map((p) => <tr key={p.label}><td>{p.label}</td><td>{p.low}</td><td>{p.high}</td></tr>)}</tbody>
      </table>
    </figure>
  );
}

/**
 * P8 (spec v17): confidence by week as a row of blocks, each as tall as its confidence (1–10) and coloured by band
 * (8–10 on track, 5–7 at risk, 1–4 off track). A hidden table carries the numbers for screen readers.
 */
export function ConfidenceBars({ label, points }: { label: string; points: { label: string; value: number | null }[] }) {
  const t = useT();
  const tone = (v: number): Tone => (v >= 8 ? "on" : v >= 5 ? "risk" : "off");
  const H = 64, W = 48 * points.length;
  return (
    <figure className="m-0" data-chart="confidence-bars">
      <svg viewBox={`0 0 ${W} ${H}`} width={W} height={H} aria-hidden className="block">
        {points.map((p, i) => {
          const v = p.value ?? 0, h = Math.max(4, (v / 10) * H);
          return <g key={`${p.label}-${i}`}><title>{`${p.label}: ${p.value ?? "—"}`}</title>
            {p.value !== null && <rect x={i * 48 + 4} y={H - h} width={40} height={h} rx={4} fill={dot(tone(v))} />}</g>;
        })}
      </svg>
      <table className="sr-only">
        <caption>{label}</caption>
        <thead><tr><th>{t("chart.week")}</th><th>{t("chart.value")}</th></tr></thead>
        <tbody>{points.map((p, i) => <tr key={`${p.label}-${i}`}><td>{p.label}</td><td>{p.value ?? "—"}</td></tr>)}</tbody>
      </table>
    </figure>
  );
}
