"use client";
import { filterOptions, filtersFromQuery, FILTER_STATUSES } from "@/lib/domain/okrFilters";
import { useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useApp, useT } from "../Strings";
import { useWrite } from "../useWrite";
import { useItem } from "../drawer/useItem";
import { ContentBox } from "../ContentBox";
import { FilterBar } from "../FilterBar";
import { Button } from "../Button";
import { Modal } from "../Modal";
import { Field, Select } from "../Field";
import { ProgressBar } from "../ProgressBar";
import { MapCanvas, type MapNode } from "../MapCanvas";
import { href } from "../nav";
import { setPref } from "@/lib/db/actions";
import { linkSupports } from "@/lib/db/okrEditActions";
import { mapLayout, teamsLayout, gapCount, KR_LINE, type MapLayers } from "@/lib/domain/map";
import { mapTone, lastChange } from "@/lib/domain/companyViews";
import { objectiveTone } from "@/lib/domain/timeline";
import { ViewSwitch } from "../ViewSwitch";
import { Sparkline } from "../overview/Charts";
import { PersonAvatar } from "../PersonAvatar";
import { usePresence } from "../Presence";
import { Discussion } from "../home/Discussion";
import type { KrRow, ObjectiveRow, P, ThreadRow } from "../home/types";

type Team = { id: string; title: string; unitId: string; unitName: string; owner: P | null; progress: number; supportsKrId: string | null };
type Weekly = { progress: number[]; confidence: (number | null)[] };
type Unit = { id: string; name: string; objectives: number; krs: number; shared: number; status: { on: number; risk: number; off: number; none: number }; weekly: Weekly };
export type CompanyMapData = { company: { name: string; period: string }; pillars: { id: string; title: string }[]; teams: Team[]; linkable: Team[]; supported: string[];
  /** F22 (AC101): progress and confidence by week for the company and each objective, the teams for the Teams switch, and the cycle (for notes and viewers). */
  weekly?: Record<string, Weekly>; units?: Unit[]; periodId?: string | null };
type Look = { mode: "objectives" | "teams"; depth: 3 | 4; colour: "status" | "confidence" };
const LOOK: Look = { mode: "objectives", depth: 3, colour: "status" };
/** Rich cards (F22) need more height than the plain ones. */
const RICH_H = 208;
type Layers = MapLayers & { lines: boolean };
const LAYER_KEYS = ["krs", "teams", "lines", "gapsOnly"] as const;
const DEFAULT: Layers = { krs: false, teams: true, lines: true, gapsOnly: false };

export function CompanyMap({ map, objectives: all, krs, switcher, q: outerQ, notes }: { map: CompanyMapData; objectives: ObjectiveRow[]; krs: KrRow[]; /** The page view switch: with it, the map gets the same search and status filter as the table, in the address (AC31). */ switcher?: React.ReactNode; /** A search owned by the page toolbar (Strategy › Alignment, AC41). */ q?: string;
  /** F22 (AC101): notes on this cycle's company map; with them, the map shows the rich cards, Depth, Colour, Objectives · Teams and viewers. */ notes?: ThreadRow[] }) {
  const t = useT();
  const { slug, prefs } = useApp();
  const { open } = useItem();
  const router = useRouter();
  const sp = useSearchParams();
  // Layers: from the link first (?layers=krs,lines), then the person's saved choice (AC36).
  const [layers, setLayers] = useState<Layers>(() => {
    const l = sp.get("layers");
    if (l !== null) { const on = new Set(l.split(",")); return Object.fromEntries(LAYER_KEYS.map((k) => [k, on.has(k)])) as Layers; }
    return { ...DEFAULT, ...((prefs["map:layers"] as Partial<Layers> | undefined) ?? {}) };
  });
  // Written to the address only when the person changes a layer, so opening the map changes nothing but the view (AC41).
  const toggle = (k: (typeof LAYER_KEYS)[number]) => {
    const next = { ...layers, [k]: !layers[k] }; setLayers(next); void setPref(slug, "map:layers", next);
    const u = new URL(window.location.href); u.searchParams.set("layers", LAYER_KEYS.filter((x) => next[x]).join(","));
    window.history.replaceState(window.history.state, "", u.href);
  };
  const [link, setLink] = useState<{ objectiveId: string; unitId: string | null } | null>(null);
  // F22 (AC101): Objectives · Teams, Depth and Colour; from the link first, then the person's saved choice. They change the map in place.
  const rich = notes !== undefined;
  const [look, setLookState] = useState<Look>(() => {
    const saved = { ...LOOK, ...((prefs["map:look"] as Partial<Look> | undefined) ?? {}) };
    const m = sp.get("mapview"), d = sp.get("depth"), c = sp.get("colour");
    return { mode: m === "teams" || m === "objectives" ? m : saved.mode, depth: d === "4" ? 4 : d === "3" ? 3 : saved.depth, colour: c === "confidence" || c === "status" ? c : saved.colour };
  });
  const setLook = (next: Look) => {
    setLookState(next); void setPref(slug, "map:look", next);
    const u = new URL(window.location.href); u.searchParams.set("mapview", next.mode); u.searchParams.set("depth", String(next.depth)); u.searchParams.set("colour", next.colour);
    window.history.replaceState(window.history.state, "", u.href);
  };
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const toggleExpand = (id: string) => setExpanded((e) => { const n = new Set(e); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const here = usePresence(rich && map.periodId ? `map:${map.periodId}` : null);
  const [showNotes, setShowNotes] = useState(false);

  const krById = useMemo(() => new Map(krs.map((k) => [k.id, k])), [krs]);
  // AC31: the same search (?q=) and Status, Owner and Team filters (?f.*) as the table, so switching views keeps them.
  const [ownQ, setQ] = useState(sp.get("q") ?? "");
  const q = outerQ ?? ownQ;
  const [f, setF] = useState<Record<string, string>>(() => filtersFromQuery((k) => sp.get(k)));
  const opts = useMemo(() => filterOptions([...all, ...krs]), [all, krs]);
  useEffect(() => {
    if (!switcher) return;
    const u = new URL(window.location.href);
    if (q) u.searchParams.set("q", q); else u.searchParams.delete("q");
    for (const k of ["status", "owner", "team"]) { if (f[k]) u.searchParams.set(`f.${k}`, f[k]!); else u.searchParams.delete(`f.${k}`); }
    if (u.href !== window.location.href) window.history.replaceState(window.history.state, "", u.href);
  }, [q, f, switcher]);
  const objectives = useMemo(() => all.filter((o) => {
    const ks = o.krIds.map((id) => krById.get(id)).filter((k): k is KrRow => !!k);
    const text = `${o.title} ${o.unitName ?? ""} ${ks.map((k) => k.title).join(" ")}`.toLowerCase();
    return (!q || text.includes(q.toLowerCase())) && (!f.status || ks.some((k) => (k.status ?? "none") === f.status))
      && (!f.owner || o.owner?.id === f.owner || ks.some((k) => k.owner?.id === f.owner)) && (!f.team || o.unitId === f.team || ks.some((k) => k.unitId === f.team));
  }), [all, q, f, krById]);
  const teamsOf = (o: ObjectiveRow) => map.teams.filter((x) => x.supportsKrId && o.krIds.includes(x.supportsKrId));
  const supported = new Set(map.supported);
  const supportedAll = new Set(all.flatMap((o) => o.krIds));
  const gaps = gapCount(objectives, supported);
  const placed = rich && look.mode === "teams" ? teamsLayout(map.units ?? [], RICH_H)
    : mapLayout(map.pillars, objectives.map((o) => ({ id: o.id, pillarId: o.pillarId ?? null, krIds: o.krIds, teams: teamsOf(o).map((x) => x.id) })),
      rich ? { ...layers, depth: look.depth, h: RICH_H, expanded } : layers);
  const toneOf = (statusTone: "on" | "risk" | "off" | "done" | "ns", w?: Weekly) => mapTone(look.colour, statusTone, w?.confidence.filter((v): v is number => v != null).at(-1) ?? null);
  const card = (o: { id: string; title: React.ReactNode; tone: "on" | "risk" | "off" | "done" | "ns"; w?: Weekly; counts: string; krIds?: string[]; extra?: React.ReactNode }) => {
    const p = o.w?.progress.at(-1) ?? 0, c = o.w?.confidence.filter((v): v is number => v != null).at(-1) ?? null;
    const dp = lastChange(o.w?.progress ?? []), dc = lastChange(o.w?.confidence ?? []);
    const sign = (n: number | null, unit = "") => (n == null ? "" : `${n > 0 ? "+" : n < 0 ? "−" : "±"}${Math.abs(n)}${unit}`);
    return <>
      <span aria-hidden className="absolute top-0 bottom-0 left-0 w-1" style={{ background: `var(--st-${o.tone}-dot)` }} data-status-bar={o.tone} />
      <b className="line-clamp-2 text-sm text-fg">{o.title}</b>
      <span className="mt-2 flex flex-col text-xs text-fg-muted" data-card-progress>{t("map.krProgress")}
        <span className="flex items-center gap-2"><b className="text-sm text-fg">{p}%</b><span className="flex-1">{sign(dp, "%")}</span><Sparkline values={o.w?.progress ?? []} /></span></span>
      <span className="flex flex-col text-xs text-fg-muted" data-card-confidence>{t("map.confidence")}
        <span className="flex items-center gap-2"><b className="text-sm text-fg">{c ?? "—"}</b><span className="flex-1">{sign(dc)}</span><Sparkline values={o.w?.confidence ?? []} /></span></span>
      {o.extra}
      <span className="mt-auto flex items-center gap-2 text-xs text-fg-muted"><span className="flex-1 truncate">{o.counts}</span>
        {o.krIds && o.krIds.length > 0 && <Button variant="ghost" aria-expanded={expanded.has(o.id)} onClick={() => toggleExpand(o.id)}>{t(expanded.has(o.id) ? "map.collapse" : "map.expand")}</Button>}</span>
      {o.krIds && expanded.has(o.id) && <ul className="m-0 flex list-none flex-col p-0" data-card-krs>{o.krIds.map((id) => { const k = krById.get(id); return k ? <li key={id} className="flex items-center gap-2 text-xs text-fg-2" style={{ height: KR_LINE }}><span className="flex-1 truncate">{k.title}</span><b className="text-fg">{k.progress}%</b>{k.owner && <PersonAvatar initials={k.owner.initials} color={k.owner.color} size={20} />}</li> : null; })}</ul>}
    </>;
  };
  const objById = new Map(objectives.map((o) => [o.id, o]));
  const teamById = new Map(map.teams.map((x) => [x.id, x]));
  const nodes: MapNode[] = placed.map((n) => {
    if (n.kind === "company" && rich) return { ...n, label: map.company.name, render: card({ id: "company", title: map.company.name, tone: toneOf(objectiveTone(krs.filter((k) => supportedAll.has(k.id)).map((k) => k.status)), map.weekly?.company), w: map.weekly?.company, counts: t("map.companyCounts2", { o: objectives.length, k: gaps.all, p: map.company.period }) }) };
    if (n.kind === "unit") { const u = (map.units ?? []).find((x) => `unit:${x.id}` === n.id)!; const st = u.status.off ? "off" : u.status.risk ? "risk" : u.status.on ? "on" : "ns";
      return { ...n, label: u.name, render: card({ id: n.id, title: u.name, tone: toneOf(st, u.weekly), w: u.weekly, counts: t("map.unitCounts", { o: u.objectives, k: u.krs, s: u.shared }) }) }; }
    if (n.kind === "company") return { ...n, label: map.company.name, render: <><b className="truncate text-sm text-fg">{map.company.name}</b><span className="text-xs text-fg-muted">{map.company.period}</span><span className="mt-auto text-xs text-fg-2">{t("map.companyCounts", { o: objectives.length, k: gaps.all, p: map.pillars.length })}</span></> };
    if (n.kind === "pillar") { const title = map.pillars.find((p) => p.id === n.id)?.title ?? t("company.noPillar"); return { ...n, label: title, render: <><span className="text-xs font-semibold text-fg-muted">{t("map.priority")}</span><b className="text-sm text-fg">{title}</b></> }; }
    if (n.kind === "objective" && rich) {
      const o = objById.get(n.id)!; const withTeam = o.krIds.filter((k) => supported.has(k)).length;
      return { ...n, label: o.title, render: card({ id: o.id, title: o.title, tone: toneOf(objectiveTone(o.krIds.map((id) => krById.get(id)?.status ?? null)), map.weekly?.[o.id]), w: map.weekly?.[o.id], krIds: o.krIds,
        counts: t("map.objCounts", { k: o.krIds.length, n: teamsOf(o).length }),
        extra: <span className={withTeam ? "text-xs text-fg-2" : "text-xs font-semibold text-danger-fg"} data-team-count={withTeam}>{t("map.withTeam", { n: withTeam, of: o.krIds.length })}</span> }) };
    }
    if (n.kind === "objective") {
      const o = objById.get(n.id)!; const withTeam = o.krIds.filter((k) => supported.has(k)).length;
      return { ...n, label: o.title, render: <><b className="line-clamp-2 text-sm text-fg">{o.title}</b>
        <ProgressBar value={o.progress ?? 0} status="on_track" width={200} label={t("okr.progressOf", { n: o.progress ?? 0 })} />
        <span className={withTeam ? "mt-auto text-xs text-fg-2" : "mt-auto text-xs font-semibold text-danger-fg"} data-team-count={withTeam}>{t("map.withTeam", { n: withTeam, of: o.krIds.length })}</span></> };
    }
    if (n.kind === "kr") { const k = krById.get(n.id.slice(3)); return { ...n, label: k?.title ?? "", render: <><span className="truncate text-xs text-fg">{k?.title}</span><span className="text-xs font-bold" style={{ color: `var(--st-${k?.tone ?? "ns"}-tx)` }}>{k?.valueShort ?? k?.valueText}</span></> }; }
    if (n.kind === "gap") { const oid = n.id.slice(4); return { ...n, dashed: true, label: t("map.noTeam"), render: <><b className="text-sm text-fg-2">{t("map.noTeam")}</b><span className="mt-auto"><Button variant="ghost" onClick={() => setLink({ objectiveId: oid, unitId: null })}>{t("map.assign")}</Button></span></> }; }
    const team = teamById.get(n.id.split(":")[2]!)!;
    if (rich) { const w = map.weekly?.[team.id]; return { ...n, label: t("map.teamLabel", { team: team.unitName, title: team.title }), render: card({ id: n.id, title: team.unitName, tone: toneOf(team.progress >= 70 ? "on" : team.progress >= 40 ? "risk" : "off", w), w, counts: team.title }) }; }
    return { ...n, label: t("map.teamLabel", { team: team.unitName, title: team.title }), render: <><b className="truncate text-sm text-fg">{team.unitName}</b><span className="truncate text-xs text-fg-2">{team.title}</span>
      <span className="mt-auto"><ProgressBar value={team.progress} status="on_track" width={200} label={t("okr.progressOf", { n: team.progress })} /></span></> };
  });
  const objectiveOf = (id: string) => (id.startsWith("gap:") ? id.slice(4) : objById.has(id) ? id : null);
  const canDrag = (id: string) => id.startsWith("team:");
  const lookBar = rich && <>
    <ViewSwitch radio label={t("map.mode")} value={look.mode} onChange={(v) => setLook({ ...look, mode: v as Look["mode"] })} options={[{ value: "objectives", label: t("map.mode.objectives") }, { value: "teams", label: t("map.mode.teams") }]} />
    {look.mode === "objectives" && <Select width="sm" aria-label={t("map.depth")} value={String(look.depth)} onChange={(v) => setLook({ ...look, depth: v === "4" ? 4 : 3 })} options={[{ value: "3", label: t("map.depthN", { n: 3 }) }, { value: "4", label: t("map.depthN", { n: 4 }) }]} />}
    <Select width="sm" aria-label={t("map.colour")} value={look.colour} onChange={(v) => setLook({ ...look, colour: v as Look["colour"] })} options={[{ value: "status", label: t("map.colour.status") }, { value: "confidence", label: t("map.colour.confidence") }]} />
  </>;
  const canDrop = (src: string, tgt: string) => { const to = objectiveOf(tgt); return canDrag(src) && !!to && src.split(":")[1] !== to; };
  const bar = switcher && <div data-page-toolbar><FilterBar filterSetId="execution.outline" placeholder={t("outline.search")} q={q} onQ={setQ}
    filters={[{ key: "status", label: t("outline.status"), options: FILTER_STATUSES.map((s) => ({ value: s, label: t(`okr.status.${s}`) })) },
      { key: "owner", label: t("outline.owner"), options: opts.owners }, { key: "team", label: t("kanban.team"), options: opts.teams }]}
    values={f} onValues={setF} count={t("common.showing", { n: objectives.length })} action={switcher} /></div>;
  return (<>
    {bar}
    <ContentBox boxKey="strategy.map" title={t("map.title")} sub={rich ? t("map.subRich", { o: objectives.length, n: (map.units ?? []).length }) : t("map.sub")}>
      <div className="flex flex-col gap-3 p-4">
        {rich && <div className="flex flex-wrap items-center gap-3 text-sm text-fg-2" data-map-people>
          {lookBar}<span className="flex-1" />
          <span className="flex -space-x-2">{here.people.slice(0, 5).map((p) => <PersonAvatar key={p.id} initials={p.initials} color={p.color} size={24} />)}</span>
          <span data-viewers={here.people.length + 1}>{t("map.viewing", { n: here.people.length + 1 })}</span><span aria-hidden>·</span>
          <Button variant="ghost" aria-expanded={showNotes} onClick={() => setShowNotes((v) => !v)}>{t(notes!.length === 1 ? "map.notes1" : "map.notesN", { n: notes!.length })}</Button>
        </div>}
        {gaps.none > 0 && <p role="status" className="m-0 rounded-control bg-danger-bg px-4 py-2 text-sm text-danger-fg" data-gap-banner>{t("map.gaps", { n: gaps.none, of: gaps.all })}</p>}
        <MapCanvas label={t("map.title")} nodes={nodes} lines={layers.lines} canDrag={canDrag} canDrop={canDrop}
          onDrop={(src, tgt) => setLink({ objectiveId: objectiveOf(tgt)!, unitId: teamById.get(src.split(":")[2]!)?.unitId ?? null })}
          onOpen={(id) => {
            if (objById.has(id)) open(`obj:${id}`);
            else if (id.startsWith("kr:")) open(id);
            else if (id.startsWith("unit:")) router.push(href(slug, `home?tab=team&team=${id.slice(5)}`, null));
            else if (id.startsWith("team:")) { const team = teamById.get(id.split(":")[2]!); if (team) router.push(href(slug, `home?tab=team&team=${team.unitId}`, null)); }
          }}
          toolbar={<><fieldset className="m-0 flex flex-wrap items-center gap-3 border-0 p-0 text-sm text-fg-2" data-layers>
            <legend className="sr-only">{t("map.layers")}</legend>
            <span className="font-semibold text-fg">{t("map.layers")}</span>
            {LAYER_KEYS.map((k) => <label key={k} className="flex items-center gap-2"><input type="checkbox" checked={layers[k]} onChange={() => toggle(k)} />{t(`map.layer.${k}`)}</label>)}
          </fieldset></>} />
        {rich && showNotes && map.periodId && <section aria-label={t("map.notes")} className="rounded-box border border-line bg-surface p-4" data-map-notes><Discussion on="map" entityId={map.periodId} threads={notes!} /></section>}
      </div>
      {link && <LinkForm objective={objById.get(link.objectiveId)!} unitId={link.unitId} teams={map.linkable} krById={krById} onClose={() => setLink(null)} />}
    </ContentBox>
  </>);
}

/** Link a team to a company objective (AC33): choose the team objective and the company key result it moves. */
function LinkForm({ objective, unitId, teams, krById, onClose }: { objective: ObjectiveRow; unitId: string | null; teams: Team[]; krById: Map<string, KrRow>; onClose: () => void }) {
  const t = useT();
  const { slug } = useApp();
  const { run } = useWrite();
  const mine = teams.filter((x) => !unitId || x.unitId === unitId);
  const [team, setTeam] = useState(mine[0]?.id ?? "");
  const [kr, setKr] = useState(objective.krIds[0] ?? "");
  const [error, setError] = useState<string | null>(null);
  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!team || !kr) { setError(t("map.err.pick")); return; }
    const r = await run(() => linkSupports(slug, team, kr));
    if (r.ok) onClose(); else setError(r.message);
  };
  return (
    <Modal open onOpenChange={(o) => !o && onClose()} title={t("map.linkTitle", { title: objective.title })}>
      <form onSubmit={save} className="flex flex-col gap-4" data-link-form>
        {mine.length ? <>
          <Field label={t("map.teamObjective")}><Select value={team} onChange={setTeam} options={mine.map((x) => ({ value: x.id, label: `${x.unitName} · ${x.title}` }))} /></Field>
          <Field label={t("map.companyKr")}><Select value={kr} onChange={setKr} options={objective.krIds.map((id) => ({ value: id, label: krById.get(id)?.title ?? id }))} /></Field>
        </> : <p className="m-0 text-sm text-fg-2">{t("map.noTeamObjectives")}</p>}
        {error && <p role="alert" className="m-0 text-sm text-danger-fg">{error}</p>}
        <div className="flex justify-end gap-2"><Button type="button" onClick={onClose}>{t("common.cancel")}</Button>{mine.length > 0 && <Button type="submit" variant="primary">{t("map.link")}</Button>}</div>
      </form>
    </Modal>
  );
}
