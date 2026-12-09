"use client";
import Link from "next/link";
import { useApp, useT } from "../Strings";
import { href } from "../nav";
import type { Tone } from "@/lib/domain/okr";

const dot = (tone: Tone) => `var(--st-${tone}-dot)`;
const signed = (v: number) => `${v > 0 ? "+" : v < 0 ? "−" : ""}${Math.abs(v)}`;

/**
 * Weekly bars around a zero line (e.g. net confidence, −100 to 100). The last bar is the current week, highlighted and labelled.
 * Each bar shows its value on hover; a hidden table carries the same numbers for screen readers.
 */
export function WeekBars({ label, points, height = 160 }: { label: string; points: { label: string; value: number | null }[]; height?: number }) {
  const t = useT();
  const vals = points.map((p) => p.value ?? 0);
  const top = Math.max(50, Math.ceil(Math.max(...vals, 0) / 25) * 25);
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
              {x.route ? <Link prefetch={false} href={link(x.route)} className="flex min-w-40 items-center gap-2 rounded-control px-2 py-1 hover:bg-soft focus-visible:outline-2 focus-visible:outline-accent">{body}</Link>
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
    <span role="img" aria-label={`${label}: ${value === null ? "—" : signed(value)}`} className="relative inline-grid shrink-0 place-items-center" style={{ width: px, height: px }} data-chart="confidence-ring">
      <svg viewBox="0 0 42 42" width={px} height={px} aria-hidden className="absolute inset-0">
        <circle cx={21} cy={21} r={r} fill="none" stroke="var(--track)" strokeWidth={4} />
        {len > 0 && <circle cx={21} cy={21} r={r} fill="none" stroke={dot(tone)} strokeWidth={4} strokeLinecap="round" strokeDasharray={`${len} ${100 - len}`} strokeDashoffset={25} />}
      </svg>
      <span aria-hidden className={size === "sm" ? "text-xs font-bold text-fg" : size === "md" ? "text-sm font-bold text-fg" : "text-lg font-bold text-fg"}>{value === null ? "—" : signed(value)}</span>
    </span>
  );
}
