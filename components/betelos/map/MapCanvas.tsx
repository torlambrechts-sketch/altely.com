"use client";
import { useCallback, useEffect, useLayoutEffect, useRef, useState, useTransition } from "react";
import { Icon } from "../Icon";
import { PersonAvatar } from "../PersonAvatar";
import { ProgressBar } from "../ProgressBar";
import { useApp, useT } from "../Strings";
import { setPref } from "@/lib/db/actions";
import { cn } from "../cn";
import type { Status } from "@/lib/domain/enums";

type View = { z: number; tx: number; ty: number };
const MIN = 0.3, MAX = 2;
const clamp = (z: number) => Math.min(MAX, Math.max(MIN, Math.round(z * 100) / 100));
const tk = (s: Status) => ({ on_track: "on", at_risk: "risk", off_track: "off", completed: "done", not_started: "ns" } as const)[s];

/** A remembered per-person value for a map (expanded levels and the like), in user_prefs `map:<key>:<name>`. */
export function useMapPref<T>(mapKey: string, name: string, initial: T): [T, (v: T) => void] {
  const { prefs, slug } = useApp();
  const k = `map:${mapKey}:${name}`;
  const [v, setV] = useState<T>((prefs[k] as T | undefined) ?? initial);
  const [, start] = useTransition();
  return [v, (next: T) => { setV(next); start(() => setPref(slug, k, next)); }];
}

/**
 * The one map canvas (prototype mShell): dotted background, toolbar (zoom out · % · zoom in | fit · 100 % · expand/collapse all | full screen),
 * pan by dragging, Ctrl + wheel / pinch zoom, keyboard (+ / − zoom, 0 fits), fit on first open, zoom and position remembered per person.
 * Children are positioned in canvas coordinates inside a `width` × `height` area.
 */
export function MapCanvas({ mapKey, width, height, label, onExpandAll, onCollapseAll, footer, bar, initialZoom, children }: {
  mapKey: string; width: number; height: number; label: string; onExpandAll?: () => void; onCollapseAll?: () => void; footer?: React.ReactNode;
  /** The map's filter line (MapBar), shown in its own box above the canvas. */
  bar?: React.ReactNode;
  /** First-open zoom from the top left instead of fitting the whole map (wide maps such as Contributions). */
  initialZoom?: number; children: React.ReactNode;
}) {
  const t = useT();
  const { prefs, slug } = useApp();
  const vp = useRef<HTMLDivElement>(null);
  const saved = prefs[`map:${mapKey}:view`] as View | undefined;
  const [view, setView] = useState<View | null>(saved ?? null);
  const [full, setFull] = useState(false);
  const drag = useRef<{ x: number; y: number; tx: number; ty: number } | null>(null);
  const [, start] = useTransition();
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const remember = useCallback((v: View) => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => start(() => setPref(slug, `map:${mapKey}:view`, v)), 400);
  }, [slug, mapKey]);
  const apply = useCallback((v: View) => { setView(v); remember(v); }, [remember]);
  const fit = useCallback(() => {
    const el = vp.current; if (!el) return;
    const z = clamp(Math.min((el.clientWidth - 40) / width, (el.clientHeight - 40) / height, 1.25));
    apply({ z, tx: (el.clientWidth - width * z) / 2, ty: Math.max(20, (el.clientHeight - height * z) / 2) });
  }, [width, height, apply]);
  useLayoutEffect(() => { if (!view) { if (initialZoom) setView({ z: initialZoom, tx: 20, ty: 20 }); else fit(); } }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (full) fit(); }, [full]); // eslint-disable-line react-hooks/exhaustive-deps

  const zoomTo = useCallback((z: number, cx?: number, cy?: number) => {
    const el = vp.current; if (!el || !view) return;
    const nz = clamp(z);
    const x = cx ?? el.clientWidth / 2, y = cy ?? el.clientHeight / 2;
    apply({ z: nz, tx: x - ((x - view.tx) * nz) / view.z, ty: y - ((y - view.ty) * nz) / view.z });
  }, [view, apply]);
  const step = (d: number) => view && zoomTo(Math.round(view.z * 10 + d) / 10);

  // Ctrl + wheel and trackpad pinch zoom at the pointer.
  useEffect(() => {
    const el = vp.current; if (!el) return;
    const onWheel = (e: WheelEvent) => {
      if (!e.ctrlKey && !e.metaKey) return;
      e.preventDefault();
      const r = el.getBoundingClientRect();
      if (view) zoomTo(view.z * (e.deltaY < 0 ? 1.1 : 1 / 1.1), e.clientX - r.left, e.clientY - r.top);
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [view, zoomTo]);
  useEffect(() => {
    if (!full) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setFull(false); };
    window.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => { window.removeEventListener("keydown", onKey); document.body.style.overflow = ""; };
  }, [full]);

  const tb = "grid h-8 w-8 place-items-center rounded-btn text-ink hover:bg-soft outline-none focus-visible:ring-2 focus-visible:ring-navy";
  return (
    <>
    {bar && <MapBarBox>{bar}</MapBarBox>}
    <section data-map={mapKey} aria-label={label} className={cn("relative overflow-hidden border border-bd bg-white", full ? "fixed inset-0 z-[70] rounded-none" : "mb-5 rounded-box")}>
      <div ref={vp} tabIndex={0} role="application" aria-roledescription={t("map.canvas")} aria-label={label}
        onKeyDown={(e) => { if (e.target !== e.currentTarget) return; if (e.key === "+" || e.key === "=") step(1); else if (e.key === "-") step(-1); else if (e.key === "0") fit(); }}
        onPointerDown={(e) => { if ((e.target as HTMLElement).closest("button,a,[data-map-node]") || !view) return; drag.current = { x: e.clientX, y: e.clientY, tx: view.tx, ty: view.ty }; (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); }}
        onPointerMove={(e) => { const d = drag.current; if (!d || !view) return; setView({ ...view, tx: d.tx + e.clientX - d.x, ty: d.ty + e.clientY - d.y }); }}
        onPointerUp={() => { if (drag.current && view) remember(view); drag.current = null; }}
        className="relative cursor-grab overflow-hidden outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-navy active:cursor-grabbing"
        style={{ height: full ? "100vh" : "72vh", backgroundImage: "radial-gradient(var(--map-dot) 1px, transparent 1px)", backgroundSize: "20px 20px" }}>
        <div className="absolute left-0 top-0 origin-top-left" style={{ width, height, transform: view ? `translate(${view.tx}px, ${view.ty}px) scale(${view.z})` : undefined, visibility: view ? "visible" : "hidden" }}>{children}</div>
      </div>
      <div role="toolbar" aria-label={t("map.controls")} className="absolute right-4 top-4 flex items-center gap-1 rounded-box border border-bd bg-white px-2 py-1.5 shadow-pop">
        <button type="button" className={tb} onClick={() => step(-1)} aria-label={t("map.zoomOut")} title={t("map.zoomOut")}><Icon name="minus" size={17} /></button>
        <span className="w-12 text-center text-[13.5px] font-semibold text-ink" data-testid="map-zoom" aria-live="polite">{view ? Math.round(view.z * 100) : 100}%</span>
        <button type="button" className={tb} onClick={() => step(1)} aria-label={t("map.zoomIn")} title={t("map.zoomIn")}><Icon name="plus" size={17} /></button>
        <i aria-hidden className="mx-1 h-5 w-px bg-bd" />
        <button type="button" className={tb} onClick={fit} aria-label={t("map.fit")} title={t("map.fit")}><Icon name="maximize" size={16} /></button>
        <button type="button" className={tb} onClick={() => view && apply({ z: 1, tx: 20, ty: 20 })} aria-label={t("map.actual")} title={t("map.actual")}><Icon name="square-dot" size={16} /></button>
        {onExpandAll && <button type="button" className={tb} onClick={onExpandAll} aria-label={t("map.expandAll")} title={t("map.expandAll")}><Icon name="chevrons-down" size={17} /></button>}
        {onCollapseAll && <button type="button" className={tb} onClick={onCollapseAll} aria-label={t("map.collapseAll")} title={t("map.collapseAll")}><Icon name="chevrons-up" size={17} /></button>}
        <i aria-hidden className="mx-1 h-5 w-px bg-bd" />
        <button type="button" className={tb} onClick={() => setFull(!full)} aria-pressed={full} aria-label={t(full ? "map.exitFull" : "map.full")} title={t(full ? "map.exitFull" : "map.full")}><Icon name={full ? "minimize" : "expand"} size={16} /></button>
      </div>
      {footer && <div className="absolute bottom-4 left-4 rounded-box border border-bd bg-white px-3 py-2 text-[13px] shadow-box">{footer}</div>}
    </section>
    </>
  );
}

/** The shared map card: optional score badge, name, unit/type line, chips, owner and people, optional progress and status (prototype mCard / vMPlans card). */
export function MapNode({ x, y, w, h, status, title, sub, kicker, kickerRight, score, chips, ownerId, people, progress, onOpen, onToggle, open, toggleLabel, toggleText, dim, highlight, label, body, onDropKind, dropHint, dataKey }: {
  x: number; y: number; w: number; h?: number; status: Status; title: string; sub?: string; kicker?: string; score?: number | null; chips?: { text: string; tone?: Status }[];
  ownerId?: string | null; people?: { id: string; name: string; initials: string; color: string }[]; progress?: number; onOpen?: () => void; onToggle?: () => void; open?: boolean; toggleLabel?: string; dim?: boolean; highlight?: boolean; label: string;
  /** Extra content inside the card (e.g. key results with mini bars). */
  body?: React.ReactNode;
  /** Shown at the right of the kicker line (e.g. the status). */
  kickerRight?: React.ReactNode;
  /** Text on the expand/collapse button instead of +/– (e.g. the number of items below). */
  toggleText?: string;
  /** The item key (type:id), for tests and the drawer. */
  dataKey?: string;
  /** Drop target for "drag to add" chips: called with the dragged kind. */
  onDropKind?: (kind: string) => void; dropHint?: string;
}) {
  const k = tk(status);
  const owner = people?.find((p) => p.id === ownerId);
  const others = (people ?? []).filter((p) => p.id !== ownerId);
  return (
    <div data-map-node={title} data-item-key={dataKey} data-dim={dim || undefined} className={cn("absolute", dim && "opacity-40")} style={{ left: x, top: y, width: w, height: h }} title={dropHint}
      onDragOver={onDropKind ? (e) => { if (e.dataTransfer.types.includes("text/x-betelos-kind")) e.preventDefault(); } : undefined}
      onDrop={onDropKind ? (e) => { const k = e.dataTransfer.getData("text/x-betelos-kind"); if (k) { e.preventDefault(); onDropKind(k); } } : undefined}>
      <button type="button" onClick={onOpen}
        className={cn("flex h-full w-full flex-col gap-2 rounded-box border border-bd border-l-4 bg-white px-3.5 py-3 text-left shadow-box hover:shadow-pop outline-none focus-visible:ring-2 focus-visible:ring-navy", highlight && "ring-2 ring-navy")}
        style={{ borderLeftColor: `var(--st-${k}-dot)` }}>
        <span className="flex items-start gap-3">
          {score !== undefined && <span className="grid h-10 min-w-12 place-items-center rounded-btn px-1.5 text-[17px] font-bold" style={{ background: `var(--st-${k}-bg)`, color: `var(--st-${k}-tx)` }}>{score ?? "–"}<small className="text-[10px] font-semibold">/10</small></span>}
          <span className="min-w-0 flex-1">
            {(kicker || kickerRight) && <span className="flex items-center justify-between gap-2"><span className="truncate text-[11.5px] font-bold uppercase tracking-[.08em] text-mut">{kicker}</span>{kickerRight}</span>}
            <b className="block truncate text-[14.5px] text-ink">{title}</b>
            {sub && <span className="block truncate text-[12.5px] text-mut">{sub}</span>}
          </span>
        </span>
        {chips && chips.length > 0 && <span className="flex flex-wrap gap-1.5">{chips.map((c) => <span key={c.text} className="rounded-md px-2 py-0.5 text-[11.5px] font-semibold" style={c.tone ? { background: `var(--st-${tk(c.tone)}-bg)`, color: `var(--st-${tk(c.tone)}-tx)` } : { background: "var(--soft)", color: "var(--t2)" }}>{c.text}</span>)}</span>}
        <span className="sr-only">{label}</span>
        {body}
        {progress !== undefined && <ProgressBar value={progress} status={status} width={w - 40} label={title} />}
        {(owner || others.length > 0) && (
          <span className="mt-auto flex items-center justify-between gap-2 text-[13px] text-ink">
            {owner ? <span className="flex min-w-0 items-center gap-1.5"><PersonAvatar initials={owner.initials} color={owner.color} size={20} /><span className="truncate">{owner.name}</span></span> : <span />}
            {others.length > 0 && <span className="flex items-center"><span className="flex -space-x-1.5">{others.slice(0, 4).map((p) => <PersonAvatar key={p.id} initials={p.initials} color={p.color} size={20} className="ring-2 ring-white" />)}</span>{others.length > 4 && <span className="ml-1 text-[12px] text-mut">+{others.length - 4}</span>}</span>}
          </span>
        )}
      </button>
      {onToggle && <button type="button" onClick={onToggle} aria-expanded={open} aria-label={toggleText ? `${toggleText} · ${toggleLabel}` : toggleLabel} className={cn("absolute top-1/2 grid h-6 -translate-y-1/2 place-items-center rounded-full font-bold leading-none outline-none focus-visible:ring-2 focus-visible:ring-navy focus-visible:ring-offset-2", toggleText ? "-right-9 min-w-8 border border-bd bg-white px-2 text-[11.5px] text-t2" : "-right-3 w-6 bg-navy text-[14px] text-white")}><span aria-hidden>{toggleText ?? (open ? "–" : "+")}</span></button>}
    </div>
  );
}

export type MapEdge = { id: string; x1: number; y1: number; x2: number; y2: number; label?: string; tone?: "neutral" | "off" | "risk" | "hot"; dashed?: boolean; elbow?: boolean;
  /** Top-to-bottom connector (leaves downwards, then across, then down). */
  vertical?: boolean; dim?: boolean };

/** Connectors under the cards: curves (or elbows for trees) with optional label chips. */
export function MapEdges({ edges, width, height }: { edges: MapEdge[]; width: number; height: number }) {
  return (
    <svg aria-hidden className="pointer-events-none absolute left-0 top-0" width={width} height={height}>
      {edges.map((e) => {
        const color = e.tone === "off" ? "var(--st-off-dot)" : e.tone === "risk" ? "var(--st-risk-dot)" : e.tone === "hot" ? "var(--navy)" : "var(--map-line)";
        const mx = (e.x1 + e.x2) / 2, my = (e.y1 + e.y2) / 2;
        const d = e.vertical
          ? (e.elbow ? `M${e.x1} ${e.y1} V${my} H${e.x2} V${e.y2}` : `M${e.x1} ${e.y1} C${e.x1} ${my} ${e.x2} ${my} ${e.x2} ${e.y2}`)
          : e.elbow ? `M${e.x1} ${e.y1} H${mx} V${e.y2} H${e.x2}` : `M${e.x1} ${e.y1} C${mx} ${e.y1} ${mx} ${e.y2} ${e.x2} ${e.y2}`;
        return (
          <g key={e.id} opacity={e.dim ? 0.35 : 1}>
            <path d={d} fill="none" stroke={color} strokeWidth={2} strokeDasharray={e.dashed ? "6 5" : undefined} strokeLinejoin="round" />
            {e.label && <g transform={`translate(${mx} ${my})`}><rect x={-e.label.length * 3.6 - 8} y={-11} width={e.label.length * 7.2 + 16} height={22} rx={11} fill="var(--white)" stroke={color} /><text textAnchor="middle" y={4} fontSize={11.5} fontWeight={700} fill={color}>{e.label}</text></g>}
          </g>
        );
      })}
    </svg>
  );
}

/** A count pill on a branch of the map (prototype mPill): "4 measures"; clicking folds or unfolds the branch. */
export function MapPill({ x, y, text, open, onToggle, label }: { x: number; y: number; text: string; open: boolean; onToggle: () => void; label: string }) {
  return (
    <button type="button" onClick={onToggle} aria-expanded={open} title={label} data-map-pill={text}
      className="absolute -translate-x-1/2 -translate-y-1/2 whitespace-nowrap rounded-full border border-navy bg-white px-2.5 py-0.5 text-[12px] font-semibold text-navy hover:bg-sel outline-none focus-visible:ring-2 focus-visible:ring-navy"
      style={{ left: x, top: y }}>{text}</button>
  );
}

/** The white box around a map's filter line (prototype fbar on the Map pages). */
export function MapBarBox({ children }: { children: React.ReactNode }) {
  return <div className="mb-6 rounded-box border border-bd bg-white px-3.5 py-0.5 shadow-box">{children}</div>;
}
