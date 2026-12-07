"use client";
import { useId } from "react";
import { arcTextPath, fitArc, polar } from "@/lib/domain/radial";

/** A label bent along an arc (Wheel, Rhythm wheel). Upright on both halves; wraps to two lines and shrinks to fit. */
export function ArcText({ cx, cy, r, a0, a1, text, size, fill, weight = 600, spacing = 0, maxLines = 2 }: {
  cx: number; cy: number; r: number; a0: number; a1: number; text: string; size: number; fill: string; weight?: number; spacing?: number; maxLines?: 1 | 2;
}) {
  const id = useId().replace(/:/g, "");
  const fit = fitArc(text, r, a0, a1, size, { maxLines, spacing });
  return (
    <>
      {fit.lines.map((l, i) => {
        const bottom = arcTextPath(cx, cy, r, a0, a1).bottom;
        const p = arcTextPath(cx, cy, bottom ? r + l.offset : r - l.offset, a0, a1);
        return (
          <g key={i}>
            <path id={`${id}-${i}`} d={p.d} fill="none" />
            <text fontSize={fit.size} fontWeight={weight} fill={fill} dominantBaseline="middle" letterSpacing={spacing}>
              <textPath href={`#${id}-${i}`} startOffset="50%" textAnchor="middle">{l.text}</textPath>
            </text>
          </g>
        );
      })}
    </>
  );
}

/** A rounded label on a chart (framework names around a wheel). */
export function Pill({ x, y, text, fill, color, stroke, anchor = "middle" }: { x: number; y: number; text: string; fill: string; color: string; stroke?: string; anchor?: "start" | "middle" | "end" }) {
  const w = 7.6 * text.length + 26;
  const left = anchor === "middle" ? x - w / 2 : anchor === "start" ? x : x - w;
  return (
    <g>
      <rect x={left} y={y - 14} width={w} height={28} rx={14} fill={fill} stroke={stroke} strokeWidth={stroke ? 2 : 0} />
      <text x={left + w / 2} y={y + 1} fontSize={13.5} fontWeight={700} fill={color} textAnchor="middle" dominantBaseline="middle">{text}</text>
    </g>
  );
}

/** Centred lines of text (labels under markers). */
export function Lines({ x, y, lines, size, fill, weight = 600 }: { x: number; y: number; lines: string[]; size: number; fill: string; weight?: number }) {
  const y0 = y - ((lines.length - 1) * size * 1.15) / 2;
  return <>{lines.map((l, i) => <text key={i} x={x} y={y0 + i * size * 1.15} fontSize={size} fontWeight={weight} fill={fill} textAnchor="middle" dominantBaseline="middle">{l}</text>)}</>;
}

export { polar };

/** Split a label into two balanced lines when longer than n characters. */
export function wrap(s: string, n = 14): string[] {
  const w = s.split(" ");
  if (s.length <= n || w.length === 1) return [s];
  let best = 1;
  for (let i = 1; i < w.length; i++) if (Math.abs(w.slice(0, i).join(" ").length - w.slice(i).join(" ").length) < Math.abs(w.slice(0, best).join(" ").length - w.slice(best).join(" ").length)) best = i;
  return [w.slice(0, best).join(" "), w.slice(best).join(" ")];
}
