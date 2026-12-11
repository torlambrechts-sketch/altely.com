"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { ExportImageButton, STATUS_LEGEND } from "./ExportImage";
import { cn } from "./cn";
import { useT } from "./Strings";
import { Button } from "./Button";
import { Select } from "./Field";
import { zoomAt, fitView } from "@/lib/domain/map";

export type MapNode = { id: string; kind?: string; x: number; y: number; w: number; h: number; parent: string | null; label: string; dashed?: boolean; render: React.ReactNode };
type View = { scale: number; x: number; y: number };
const LEVELS = [25, 50, 75, 100, 150, 200];

/**
 * The one map (MapCanvas): pointer and hand tools (or hold Space), Ctrl/⌘ + scroll zooms around the cursor (25–200%), plain scroll pans,
 * zoom menu and Fit, a minimap, lines from each card to its parent, and drag and drop onto valid targets only (others stay dimmed).
 * Keyboard: focus a card, Enter opens it; M starts a move, arrows choose a target, Enter drops, Escape cancels.
 */
export function MapCanvas({ label, nodes, lines = true, canDrag, canDrop, onDrop, onOpen, toolbar }: {
  label: string; nodes: MapNode[]; lines?: boolean;
  canDrag: (id: string) => boolean; canDrop: (src: string, tgt: string) => boolean; onDrop: (src: string, tgt: string) => void; onOpen: (id: string) => void;
  /** Layers and other controls, shown left of the tools. */ toolbar?: React.ReactNode;
}) {
  const t = useT();
  const box = useRef<HTMLDivElement>(null);
  const [view, setView] = useState<View>({ scale: 1, x: 0, y: 0 });
  const [tool, setTool] = useState<"pointer" | "hand">("pointer");
  const [space, setSpace] = useState(false);
  const [drag, setDrag] = useState<{ src: string; x: number; y: number; moved: boolean; over: string | null } | null>(null);
  const [pan, setPan] = useState<{ x: number; y: number; vx: number; vy: number } | null>(null);
  const [move, setMove] = useState<{ src: string; i: number } | null>(null);
  const hand = tool === "hand" || space;
  const byId = useMemo(() => new Map(nodes.map((n) => [n.id, n])), [nodes]);
  const fit = () => { const el = box.current; if (el) setView(fitView(nodes, el.clientWidth, el.clientHeight)); };
  // Fit when the set of cards changes (layers, filters).
  const shape = nodes.map((n) => n.id).join(",");
  useEffect(fit, [shape]); // eslint-disable-line react-hooks/exhaustive-deps
  // Ctrl/⌘ + wheel zooms around the cursor; wheel alone pans. Needs a non-passive listener to stop the page from scrolling.
  useEffect(() => {
    const el = box.current; if (!el) return;
    const on = (e: WheelEvent) => {
      e.preventDefault();
      const r = el.getBoundingClientRect();
      if (e.ctrlKey || e.metaKey) setView((v) => zoomAt(v, Math.exp(-e.deltaY * 0.002), e.clientX - r.left, e.clientY - r.top));
      else setView((v) => ({ ...v, x: v.x - e.deltaX, y: v.y - e.deltaY }));
    };
    el.addEventListener("wheel", on, { passive: false });
    return () => el.removeEventListener("wheel", on);
  }, []);
  const over = useRef(false);
  useEffect(() => {
    const typing = (e: KeyboardEvent) => !!(e.target as HTMLElement).closest("input,textarea,select,[contenteditable]");
    // AC35: Space pans while the pointer is over the map or focus is in it.
    const down = (e: KeyboardEvent) => { if (e.code === "Space" && !typing(e) && (over.current || box.current?.contains(document.activeElement))) { e.preventDefault(); setSpace(true); } };
    const up = (e: KeyboardEvent) => { if (e.code === "Space") setSpace(false); };
    window.addEventListener("keydown", down); window.addEventListener("keyup", up);
    return () => { window.removeEventListener("keydown", down); window.removeEventListener("keyup", up); };
  }, []);

  const toCanvas = (cx: number, cy: number) => { const r = box.current!.getBoundingClientRect(); return { x: (cx - r.left - view.x) / view.scale, y: (cy - r.top - view.y) / view.scale }; };
  const hit = (cx: number, cy: number, skip: string) => { const p = toCanvas(cx, cy); return nodes.find((n) => n.id !== skip && p.x >= n.x && p.x <= n.x + n.w && p.y >= n.y && p.y <= n.y + n.h)?.id ?? null; };
  const targets = (src: string) => nodes.filter((n) => n.id !== src && canDrop(src, n.id)).map((n) => n.id);
  const moveTargets = move ? targets(move.src) : [];
  const active = drag?.moved ? drag.src : move?.src ?? null;

  const onDown = (e: React.PointerEvent) => {
    // Controls inside a card (e.g. "Assign a team") keep their own click.
    if (!hand && (e.target as HTMLElement).closest("[data-map-card] button, [data-map-card] a")) return;
    const card = (e.target as HTMLElement).closest<HTMLElement>("[data-map-card]")?.dataset.mapCard ?? null;
    if (hand || !card) { (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); setPan({ x: e.clientX, y: e.clientY, vx: view.x, vy: view.y }); return; }
    if (card) { (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); setDrag({ src: card, x: e.clientX, y: e.clientY, moved: false, over: null }); }
  };
  const onMoveP = (e: React.PointerEvent) => {
    if (pan) setView((v) => ({ ...v, x: pan.vx + e.clientX - pan.x, y: pan.vy + e.clientY - pan.y }));
    else if (drag) {
      const moved = drag.moved || Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 4;
      setDrag({ ...drag, moved: moved && canDrag(drag.src), over: moved ? hit(e.clientX, e.clientY, drag.src) : null });
    }
  };
  const onUp = () => {
    if (drag) {
      if (!drag.moved) onOpen(drag.src);
      else if (drag.over && canDrop(drag.src, drag.over)) onDrop(drag.src, drag.over);
    }
    setDrag(null); setPan(null);
  };
  const onKey = (e: React.KeyboardEvent, id: string) => {
    if (move) {
      const n = moveTargets.length;
      if (e.key === "ArrowRight" || e.key === "ArrowDown") { e.preventDefault(); setMove({ ...move, i: (move.i + 1) % Math.max(n, 1) }); }
      else if (e.key === "ArrowLeft" || e.key === "ArrowUp") { e.preventDefault(); setMove({ ...move, i: (move.i - 1 + n) % Math.max(n, 1) }); }
      else if (e.key === "Enter") { e.preventDefault(); const tg = moveTargets[move.i]; setMove(null); if (tg) onDrop(move.src, tg); }
      else if (e.key === "Escape") { e.preventDefault(); setMove(null); }
      return;
    }
    if (e.key === "Enter") { e.preventDefault(); onOpen(id); }
    else if ((e.key === "m" || e.key === "M") && canDrag(id)) { e.preventDefault(); setMove({ src: id, i: 0 }); }
  };
  const pct = Math.round(view.scale * 100);
  const bounds = useMemo(() => ({ w: Math.max(1, ...nodes.map((n) => n.x + n.w)), h: Math.max(1, ...nodes.map((n) => n.y + n.h)) }), [nodes]);
  const live = move ? t("map.moving", { card: byId.get(move.src)?.label ?? "", target: byId.get(moveTargets[move.i] ?? "")?.label ?? t("map.noTarget"), n: moveTargets.length ? move.i + 1 : 0, of: moveTargets.length }) : "";
  return (
    <div className="flex flex-col gap-3" data-map>
      <div className="flex flex-wrap items-center gap-2">
        {toolbar}
        <span className="flex-1" />
        <Button variant={tool === "pointer" ? "primary" : "outline"} aria-pressed={tool === "pointer"} onClick={() => setTool("pointer")}>{t("map.pointer")}</Button>
        <Button variant={tool === "hand" ? "primary" : "outline"} aria-pressed={tool === "hand"} onClick={() => setTool("hand")}>{t("map.hand")}</Button>
        <Button variant="ghost" aria-label={t("map.zoomOut")} onClick={() => setView((v) => zoomAt(v, 0.8, (box.current?.clientWidth ?? 0) / 2, (box.current?.clientHeight ?? 0) / 2))}>−</Button>
        <Select width="sm" aria-label={t("map.zoom")} value={String(pct)} onChange={(v) => setView((cur) => zoomAt(cur, Number(v) / 100 / cur.scale, (box.current?.clientWidth ?? 0) / 2, (box.current?.clientHeight ?? 0) / 2))}
          options={[...new Set([...LEVELS, pct])].sort((a, b) => a - b).map((n) => ({ value: String(n), label: `${n}%` }))} />
        <Button variant="ghost" aria-label={t("map.zoomIn")} onClick={() => setView((v) => zoomAt(v, 1.25, (box.current?.clientWidth ?? 0) / 2, (box.current?.clientHeight ?? 0) / 2))}>+</Button>
        <Button onClick={fit}>{t("map.fit")}</Button>
        <ExportImageButton target={() => box.current?.querySelector<HTMLElement>("[data-map-content]") ?? null} visible={() => box.current} legend={STATUS_LEGEND(t)} filename={label} />
      </div>
      <div ref={box} role="application" aria-label={label} aria-roledescription={t("map.role")} data-zoom={pct}
        className={cn("relative h-(--size-map) touch-none overflow-hidden rounded-box border border-line bg-page select-none", hand ? (pan ? "cursor-grabbing" : "cursor-grab") : "cursor-default")}
        onPointerDown={onDown} onPointerMove={onMoveP} onPointerUp={onUp} onPointerCancel={onUp} onPointerEnter={() => { over.current = true; }} onPointerLeave={() => { over.current = false; }}>
        <div data-map-content className="absolute top-0 left-0 origin-top-left" style={{ width: bounds.w, height: bounds.h, transform: `translate(${view.x}px, ${view.y}px) scale(${view.scale})` }}>
          {lines && <svg aria-hidden className="absolute top-0 left-0 overflow-visible" width={bounds.w} height={bounds.h}>
            {nodes.filter((n) => n.parent && byId.has(n.parent)).map((n) => { const p = byId.get(n.parent!)!; const x1 = p.x + p.w / 2, y1 = p.y + p.h, x2 = n.x + n.w / 2, y2 = n.y; const m = (y1 + y2) / 2;
              return <path key={n.id} d={`M${x1},${y1} C${x1},${m} ${x2},${m} ${x2},${y2}`} fill="none" stroke="var(--line)" strokeWidth={2} />; })}
          </svg>}
          {nodes.map((n) => {
            const valid = active ? n.id !== active && canDrop(active, n.id) : false;
            const chosen = (drag?.moved && drag.over === n.id && valid) || (move && moveTargets[move.i] === n.id);
            return (
              <div key={n.id} data-map-card={n.id} data-kind={n.kind} role="button" tabIndex={0} data-valid={active ? valid : undefined}
                onKeyDown={(e) => onKey(e, n.id)}
                className={cn("absolute flex flex-col overflow-hidden rounded-box border bg-surface p-3 text-left shadow-box outline-none focus-visible:ring-2 focus-visible:ring-accent",
                  n.dashed ? "border-dashed border-line-input" : "border-line",
                  active && n.id !== active && !valid && "opacity-40", chosen && "ring-2 ring-accent", n.id === active && "ring-2 ring-fg")}
                style={{ left: n.x, top: n.y, width: n.w, height: n.h }}>
                {n.render}
              </div>
            );
          })}
        </div>
        <Minimap nodes={nodes} bounds={bounds} view={view} box={box} onCenter={(cx, cy) => { const el = box.current!; setView((v) => ({ ...v, x: el.clientWidth / 2 - cx * v.scale, y: el.clientHeight / 2 - cy * v.scale })); }} label={t("map.minimap")} />
        <p aria-live="polite" className="sr-only" data-map-live>{live}</p>
      </div>
    </div>
  );
}

function Minimap({ nodes, bounds, view, box, onCenter, label }: { nodes: MapNode[]; bounds: { w: number; h: number }; view: View; box: React.RefObject<HTMLDivElement | null>; onCenter: (x: number, y: number) => void; label: string }) {
  const W = 200, H = 120, k = Math.min(W / bounds.w, H / bounds.h);
  const el = box.current;
  const vp = el ? { x: -view.x / view.scale * k, y: -view.y / view.scale * k, w: el.clientWidth / view.scale * k, h: el.clientHeight / view.scale * k } : null;
  return (
    <svg aria-label={label} role="img" data-no-export className="absolute right-3 bottom-3 h-30 w-(--size-minimap) rounded-control border border-line bg-surface shadow-box" viewBox={`0 0 ${W} ${H}`}
      onPointerDown={(e) => { e.stopPropagation(); const r = e.currentTarget.getBoundingClientRect(); onCenter((e.clientX - r.left) / k, (e.clientY - r.top) / k); }}>
      {nodes.map((n) => <rect key={n.id} x={n.x * k} y={n.y * k} width={n.w * k} height={n.h * k} fill="var(--line)" />)}
      {vp && <rect x={vp.x} y={vp.y} width={vp.w} height={vp.h} fill="none" stroke="var(--accent)" strokeWidth={1.5} />}
    </svg>
  );
}
