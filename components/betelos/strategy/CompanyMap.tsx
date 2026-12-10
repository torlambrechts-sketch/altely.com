"use client";
import { useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useApp, useT } from "../Strings";
import { useWrite } from "../useWrite";
import { useItem } from "../drawer/useItem";
import { ContentBox } from "../ContentBox";
import { ViewSwitch } from "../ViewSwitch";
import { Button } from "../Button";
import { Modal } from "../Modal";
import { Field, Select } from "../Field";
import { ProgressBar } from "../ProgressBar";
import { MapCanvas, type MapNode } from "../MapCanvas";
import { href } from "../nav";
import { setPref } from "@/lib/db/actions";
import { linkSupports } from "@/lib/db/okrEditActions";
import { mapLayout, gapCount, type MapLayers } from "@/lib/domain/map";
import type { KrRow, ObjectiveRow, P } from "../home/types";

type Team = { id: string; title: string; unitId: string; unitName: string; owner: P | null; progress: number; supportsKrId: string | null };
export type CompanyMapData = { company: { name: string; period: string }; pillars: { id: string; title: string }[]; teams: Team[]; linkable: Team[]; supported: string[] };
type Layers = MapLayers & { lines: boolean };
const LAYER_KEYS = ["krs", "teams", "lines", "gapsOnly"] as const;
const DEFAULT: Layers = { krs: false, teams: true, lines: true, gapsOnly: false };

/** Strategy › Company OKRs: Rows | Map. The choice is kept per person and in the link (?view=map). */
export function CompanyViews({ rows, map, objectives, krs }: { rows: React.ReactNode; map: CompanyMapData; objectives: ObjectiveRow[]; krs: KrRow[] }) {
  const t = useT();
  const { slug, prefs } = useApp();
  const sp = useSearchParams();
  const [view, setView] = useState(() => sp.get("view") ?? (prefs["view:strategy.company"] as string | undefined) ?? "rows");
  const pick = (v: string) => {
    setView(v); void setPref(slug, "view:strategy.company", v);
    const u = new URL(window.location.href); if (v === "rows") u.searchParams.delete("view"); else u.searchParams.set("view", v);
    window.history.replaceState(window.history.state, "", u.href);
  };
  return <>
    <div className="flex justify-end"><ViewSwitch label={t("map.views")} value={view} onChange={pick} options={[{ value: "rows", label: t("map.rows") }, { value: "map", label: t("map.map") }]} /></div>
    {view === "map" ? <CompanyMap map={map} objectives={objectives} krs={krs} /> : rows}
  </>;
}

export function CompanyMap({ map, objectives, krs }: { map: CompanyMapData; objectives: ObjectiveRow[]; krs: KrRow[] }) {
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
  useEffect(() => {
    const u = new URL(window.location.href); u.searchParams.set("layers", LAYER_KEYS.filter((k) => layers[k]).join(","));
    window.history.replaceState(window.history.state, "", u.href);
  }, [layers]);
  const toggle = (k: (typeof LAYER_KEYS)[number]) => { const next = { ...layers, [k]: !layers[k] }; setLayers(next); void setPref(slug, "map:layers", next); };
  const [link, setLink] = useState<{ objectiveId: string; unitId: string | null } | null>(null);

  const krById = useMemo(() => new Map(krs.map((k) => [k.id, k])), [krs]);
  const teamsOf = (o: ObjectiveRow) => map.teams.filter((x) => x.supportsKrId && o.krIds.includes(x.supportsKrId));
  const supported = new Set(map.supported);
  const gaps = gapCount(objectives, supported);
  const placed = mapLayout(map.pillars, objectives.map((o) => ({ id: o.id, pillarId: o.pillarId ?? null, krIds: o.krIds, teams: teamsOf(o).map((x) => x.id) })), layers);
  const objById = new Map(objectives.map((o) => [o.id, o]));
  const teamById = new Map(map.teams.map((x) => [x.id, x]));
  const nodes: MapNode[] = placed.map((n) => {
    if (n.kind === "company") return { ...n, label: map.company.name, render: <><b className="truncate text-sm text-fg">{map.company.name}</b><span className="text-xs text-fg-muted">{map.company.period}</span><span className="mt-auto text-xs text-fg-2">{t("map.companyCounts", { o: objectives.length, k: gaps.all, p: map.pillars.length })}</span></> };
    if (n.kind === "pillar") { const title = map.pillars.find((p) => p.id === n.id)?.title ?? t("company.noPillar"); return { ...n, label: title, render: <><span className="text-xs font-semibold text-fg-muted">{t("map.priority")}</span><b className="text-sm text-fg">{title}</b></> }; }
    if (n.kind === "objective") {
      const o = objById.get(n.id)!; const withTeam = o.krIds.filter((k) => supported.has(k)).length;
      return { ...n, label: o.title, render: <><b className="line-clamp-2 text-sm text-fg">{o.title}</b>
        <ProgressBar value={o.progress ?? 0} status="on_track" width={200} label={t("okr.progressOf", { n: o.progress ?? 0 })} />
        <span className={withTeam ? "mt-auto text-xs text-fg-2" : "mt-auto text-xs font-semibold text-danger-fg"} data-team-count={withTeam}>{t("map.withTeam", { n: withTeam, of: o.krIds.length })}</span></> };
    }
    if (n.kind === "kr") { const k = krById.get(n.id.slice(3)); return { ...n, label: k?.title ?? "", render: <><span className="truncate text-xs text-fg">{k?.title}</span><span className="text-xs font-bold" style={{ color: `var(--st-${k?.tone ?? "ns"}-tx)` }}>{k?.valueShort ?? k?.valueText}</span></> }; }
    if (n.kind === "gap") { const oid = n.id.slice(4); return { ...n, dashed: true, label: t("map.noTeam"), render: <><b className="text-sm text-fg-2">{t("map.noTeam")}</b><span className="mt-auto"><Button variant="ghost" onClick={() => setLink({ objectiveId: oid, unitId: null })}>{t("map.assign")}</Button></span></> }; }
    const team = teamById.get(n.id.split(":")[2]!)!;
    return { ...n, label: t("map.teamLabel", { team: team.unitName, title: team.title }), render: <><b className="truncate text-sm text-fg">{team.unitName}</b><span className="truncate text-xs text-fg-2">{team.title}</span>
      <span className="mt-auto"><ProgressBar value={team.progress} status="on_track" width={200} label={t("okr.progressOf", { n: team.progress })} /></span></> };
  });
  const objectiveOf = (id: string) => (id.startsWith("gap:") ? id.slice(4) : objById.has(id) ? id : null);
  const canDrag = (id: string) => id.startsWith("team:");
  const canDrop = (src: string, tgt: string) => { const to = objectiveOf(tgt); return canDrag(src) && !!to && src.split(":")[1] !== to; };
  return (
    <ContentBox boxKey="strategy.map" title={t("map.title")} sub={t("map.sub")}>
      <div className="flex flex-col gap-3 p-4">
        {gaps.none > 0 && <p role="status" className="m-0 rounded-control bg-danger-bg px-4 py-2 text-sm text-danger-fg" data-gap-banner>{t("map.gaps", { n: gaps.none, of: gaps.all })}</p>}
        <MapCanvas label={t("map.title")} nodes={nodes} lines={layers.lines} canDrag={canDrag} canDrop={canDrop}
          onDrop={(src, tgt) => setLink({ objectiveId: objectiveOf(tgt)!, unitId: teamById.get(src.split(":")[2]!)?.unitId ?? null })}
          onOpen={(id) => {
            if (objById.has(id)) open(`obj:${id}`);
            else if (id.startsWith("kr:")) open(id);
            else if (id.startsWith("team:")) { const team = teamById.get(id.split(":")[2]!); if (team) router.push(href(slug, `home?tab=team&team=${team.unitId}`, null)); }
          }}
          toolbar={<fieldset className="m-0 flex flex-wrap items-center gap-3 border-0 p-0 text-sm text-fg-2" data-layers>
            <legend className="sr-only">{t("map.layers")}</legend>
            <span className="font-semibold text-fg">{t("map.layers")}</span>
            {LAYER_KEYS.map((k) => <label key={k} className="flex items-center gap-2"><input type="checkbox" checked={layers[k]} onChange={() => toggle(k)} />{t(`map.layer.${k}`)}</label>)}
          </fieldset>} />
      </div>
      {link && <LinkForm objective={objById.get(link.objectiveId)!} unitId={link.unitId} teams={map.linkable} krById={krById} onClose={() => setLink(null)} />}
    </ContentBox>
  );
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
