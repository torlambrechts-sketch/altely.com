// Geometry for the circular framework charts (Wheel, Rhythm wheel). Angles in radians, 0 = 3 o'clock, clockwise (SVG).

export const polar = (cx: number, cy: number, r: number, a: number) => ({ x: cx + r * Math.cos(a), y: cy + r * Math.sin(a) });
const f = (n: number) => +n.toFixed(1);

/** A ring segment from r0 to r1 between angles a0 and a1 (a1 − a0 < π). */
export function sectorPath(cx: number, cy: number, r0: number, r1: number, a0: number, a1: number) {
  const p0 = polar(cx, cy, r1, a0), p1 = polar(cx, cy, r1, a1), p2 = polar(cx, cy, r0, a1), p3 = polar(cx, cy, r0, a0);
  return `M${f(p0.x)},${f(p0.y)} A${r1},${r1} 0 0 1 ${f(p1.x)},${f(p1.y)} L${f(p2.x)},${f(p2.y)} A${r0},${r0} 0 0 0 ${f(p3.x)},${f(p3.y)} Z`;
}

/** Slice i of n, starting with the first slice centred at 12 o'clock. A small gap can be cut on both sides. */
export function slice(i: number, n: number, gap = 0) {
  const w = (2 * Math.PI) / n, a0 = -Math.PI / 2 - w / 2 + i * w;
  return { a0: a0 + gap, a1: a0 + w - gap, mid: a0 + w / 2 };
}

/** The arc a label is written along. On the lower half the arc runs right to left, so the text is never upside down. */
export function arcTextPath(cx: number, cy: number, r: number, a0: number, a1: number) {
  const bottom = Math.sin((a0 + a1) / 2) > 0.08;
  const s = polar(cx, cy, r, bottom ? a1 : a0), e = polar(cx, cy, r, bottom ? a0 : a1);
  return { d: `M${f(s.x)},${f(s.y)} A${r},${r} 0 0 ${bottom ? 0 : 1} ${f(e.x)},${f(e.y)}`, bottom };
}

/** Rough text width for Source Sans 3 (average glyph ≈ 0.56 em). */
export const textWidth = (text: string, size: number, spacing = 0) => text.length * size * (0.56 + spacing / 10);

/** Fit a label on an arc: one line, or two balanced lines, then shrink down to minSize. Returns the radius offset of each line. */
export function fitArc(text: string, r: number, a0: number, a1: number, size: number, opts: { maxLines?: 1 | 2; minSize?: number; spacing?: number; lineHeight?: number } = {}) {
  const { maxLines = 2, minSize = 9, spacing = 0, lineHeight = 1.1 } = opts;
  const room = r * (a1 - a0) * 0.86;
  let lines = [text];
  if (maxLines > 1 && textWidth(text, size, spacing) > room && text.includes(" ")) {
    const w = text.split(" ");
    let best = 1;
    for (let i = 1; i < w.length; i++) if (Math.abs(w.slice(0, i).join(" ").length - w.slice(i).join(" ").length) < Math.abs(w.slice(0, best).join(" ").length - w.slice(best).join(" ").length)) best = i;
    lines = [w.slice(0, best).join(" "), w.slice(best).join(" ")];
  }
  let s = size;
  while (Math.max(...lines.map((l) => textWidth(l, s, spacing))) > room && s > minSize) s -= 0.5;
  return { size: s, lines: lines.map((t, i) => ({ text: t, offset: (i - (lines.length - 1) / 2) * s * lineHeight })) };
}
