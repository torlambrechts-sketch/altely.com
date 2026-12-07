"use client";
import { ViewSwitch } from "../ViewSwitch";
import { useEffect, useMemo, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { ContentBox } from "../ContentBox";
import { FilterBar, type FilterValues } from "../FilterBar";
import { Timeline, type TimelineRow } from "../Timeline";
import { DataTable } from "../DataTable";
import { KanbanBoard } from "../KanbanBoard";
import { OutlineTree, type OutlineNode } from "../OutlineTree";
import { StatusPill } from "../StatusPill";
import { ProgressBar } from "../ProgressBar";
import { TypeChip } from "../TypeChip";
import { PersonAvatar } from "../PersonAvatar";
import { IconButton } from "../IconButton";
import { ConfirmDelete } from "../Modal";
import { Button } from "../Button";
import { useApp, useT } from "../Strings";
import { useWrite } from "../useWrite";
import { PlanBadge } from "./PlanBadge";
import { PlanItemModal, type ItemTarget } from "./PlanItemModal";
import { HeatmapView, type HeatRows } from "../heat/HeatMap";
import { useItem } from "../drawer/useItem";
import type { HeatmapVM } from "@/lib/db/heatmap";
import { DeletePillarModal } from "./DeletePillarModal";
import { PlanMap, DragToAdd } from "./PlanMap";
import { saveTask } from "@/lib/db/peopleActions";
import { taskTone } from "@/lib/domain/progress";
import type { TaskStatus } from "@/lib/domain/enums";
import { deletePlanItem, updatePlanItem } from "@/lib/db/strategyActions";
import { STATUSES, type Status } from "@/lib/domain/enums";
import type { PlanVM, PlanTable, PlanObjective, PlanKr } from "./types";

const VIEWS = ["outline", "list", "kanban", "timeline", "columns", "map", "heatmap"] as const;
type View = (typeof VIEWS)[number];

export function PlanView({ plan, canEdit, canPublish, heat, ambition }: { plan: PlanVM; canEdit: boolean; canPublish: boolean; heat?: HeatmapVM; ambition?: { text: string; ownerId: string | null; progress: number } | null }) {
  const t = useT();
  const { slug } = useApp();
  const { run } = useWrite();
  const router = useRouter();
  const path = usePathname();
  const params = useSearchParams();
  const view = (VIEWS as readonly string[]).includes(params.get("view") ?? "") ? (params.get("view") as View) : "outline";
  const setView = (v: string) => { const q = new URLSearchParams(params); q.set("view", v); router.replace(`${path}?${q}`); };
  const [q, setQ] = useState("");
  // The pillar filter can also be set from the overview box (?pillar=).
  const urlPillar = params.get("pillar") ?? "";
  const [f, setF] = useState<FilterValues>({ krs: "1", ...(urlPillar ? { pillar: urlPillar } : {}) });
  useEffect(() => setF((x) => ({ ...x, pillar: urlPillar })), [urlPillar]);
  // ?new=objective (from "+ New objective" on the Map pages) opens the new-objective form.
  const [edit, setEdit] = useState<ItemTarget | null>(() => (params.get("new") === "objective" && canEdit ? { table: "objectives", values: { name: "", ownerId: "", pillarId: plan.pillars[0]?.id ?? "", due: "" } } : null));
  const [del, setDel] = useState<{ table: PlanTable; id: string; name: string } | null>(null);
  const [hq, setHq] = useState("");
  const { open: openItem } = useItem();
  const [hf, setHf] = useState<FilterValues>({ rows: "both" });
  const openUnit = (id: string) => { const q2 = new URLSearchParams(params); q2.set("unit", id); router.replace(`${path}?${q2}`); };

  const P = plan.progress;
  const person = (id: string | null) => (id ? plan.people[id] : undefined);
  const owner = (id: string | null) => { const p = person(id); return p ? <span className="flex items-center gap-2"><PersonAvatar initials={p.initials} color={p.color} size={22} />{p.name}</span> : "—"; };
  const pct = (n: number, s: Status) => <span className="flex items-center gap-3"><ProgressBar value={n} status={s} width={120} /><b className="w-10 text-right text-navy">{n} %</b></span>;
  const peopleOpts = Object.entries(plan.people).map(([value, p]) => ({ value, label: p.name }));
  const pillarOpts = plan.pillars.map((p) => ({ value: p.id, label: p.name }));
  const fmt = (k: PlanKr, n: number) => `${n}${k.unitLabel === "%" ? " %" : k.unitLabel ? ` ${k.unitLabel}` : ""}`;

  // Filtering happens on objectives (an objective shows when it or one of its children matches).
  const visible = useMemo(() => {
    const s = q.toLowerCase();
    const set = new Set<string>();
    for (const o of plan.objectives) {
      const krs = plan.keyResults.filter((k) => k.objectiveId === o.id);
      const inis = plan.initiatives.filter((i) => i.objectiveId === o.id);
      const text = [o.name, ...krs.map((k) => k.name), ...inis.map((i) => i.name)].join(" ").toLowerCase();
      const owners = [o.ownerId, ...krs.map((k) => k.ownerId), ...inis.map((i) => i.ownerId)];
      if (s && !text.includes(s)) continue;
      if (f.pillar && o.pillarId !== f.pillar) continue;
      if (f.owner && !owners.includes(f.owner)) continue;
      if (f.status && P.obj[o.id]?.status !== f.status) continue;
      set.add(o.id);
    }
    return set;
  }, [plan, q, f, P]);
  const filtering = !!q || Object.entries(f).some(([k, v]) => v && k !== "krs" && k !== "tasks");

  const addLabel = (a: ItemTarget) => `${t(`plan.add.${a.table === "keyResults" ? "key_result" : a.table === "initiatives" ? "initiative" : "objective"}`)} · ${a.parentName ?? ""}`;
  const actions = (table: PlanTable, id: string, name: string, add?: ItemTarget, add2?: ItemTarget) => canEdit ? <>
    {add && <IconButton icon="plus" label={addLabel(add)} onClick={() => setEdit(add)} />}
    {add2 && <IconButton icon="list-plus" label={addLabel(add2)} onClick={() => setEdit(add2)} />}
    <IconButton icon="pencil" label={`${t("common.edit")} ${name}`} onClick={() => setEdit(target(table, id))} />
    <IconButton icon="trash" danger label={`${t("common.delete")} ${name}`} onClick={() => setDel({ table, id, name })} />
  </> : undefined;

  function target(table: PlanTable, id: string): ItemTarget {
    const s = (x: unknown) => (x === null || x === undefined ? "" : String(x));
    if (table === "pillars") { const p = plan.pillars.find((x) => x.id === id)!; return { table, id, values: { name: p.name, description: p.description, ownerId: s(p.ownerId) } }; }
    if (table === "objectives") { const o = plan.objectives.find((x) => x.id === id)!; return { table, id, values: { name: o.name, ownerId: s(o.ownerId), pillarId: s(o.pillarId), due: s(o.due) } }; }
    if (table === "keyResults") { const k = plan.keyResults.find((x) => x.id === id)!; return { table, id, values: { name: k.name, ownerId: s(k.ownerId), baseline: s(k.baseline), current: s(k.current), target: s(k.target), unitLabel: k.unitLabel, status: k.status } }; }
    const i = plan.initiatives.find((x) => x.id === id)!; return { table, id, values: { name: i.name, ownerId: s(i.ownerId), status: i.status, progress: s(i.progress), start: s(i.start), due: s(i.due), overrideReason: s(i.overrideReason) } };
  }

  // ---- Outline nodes: pillar → company objective (+ department objectives nested) → key results → initiatives
  const nodes: OutlineNode[] = [];
  const objNode = (o: PlanObjective, parentId: string, depth: number) => {
    const depts = plan.objectives.filter((d) => d.supportsId === o.id && visible.has(d.id));
    const st = P.obj[o.id]!;
    nodes.push({ id: o.id, itemKey: `objective:${o.id}`, parentId, depth, label: <>
      <TypeChip type="objective" label={t("plan.type.objective")} />
      <span className="font-semibold text-ink">{o.name}</span>
      {o.unitId && <span className="text-[13px] text-mut">· {plan.units[o.unitId]}</span>}
      {!o.unitId && depts.length > 0 && <span className="text-[13px] text-mut">{t("plan.plusDept", { n: depts.length })}</span>}
      {o.unitId && !o.supportsId && !o.runTheBusiness && <StatusPill status="not_started" label={t("plan.notLinked")} />}
      <StatusPill status={st.status} dot label={t(`status.${st.status}`)} />
    </>, cells: [owner(o.ownerId), pct(st.progress, st.status)],
    actions: actions("objectives", o.id, o.name,
      { table: "keyResults", parentName: o.name, values: { name: "", ownerId: o.ownerId ?? "", status: "not_started", baseline: "0", current: "0", target: "100", unitLabel: "" }, parent: { objectiveId: o.id } },
      { table: "initiatives", parentName: o.name, values: { name: "", ownerId: o.ownerId ?? "", status: "not_started", progress: "0" }, parent: { objectiveId: o.id } }) });
    for (const k of f.krs === "1" ? plan.keyResults.filter((k) => k.objectiveId === o.id) : []) {
      nodes.push({ id: k.id, itemKey: `key_result:${k.id}`, parentId: o.id, depth: depth + 1, label: <>
        <TypeChip type="key_result" label={t("plan.type.key_result")} />
        <span className="text-ink">{k.name} <span className="text-mut">· {fmt(k, k.current)} / {fmt(k, k.target)}</span></span>
      </>, cells: [owner(k.ownerId), pct(P.kr[k.id] ?? 0, k.status)], actions: actions("keyResults", k.id, k.name) });
    }
    for (const i of plan.initiatives.filter((i) => i.objectiveId === o.id)) {
      const tone = P.ini[i.id]!;
      nodes.push({ id: i.id, itemKey: `initiative:${i.id}`, parentId: o.id, depth: depth + 1, label: <>
        <TypeChip type="initiative" label={t("plan.type.initiative")} />
        <span className="text-ink">{i.name}</span>
        <StatusPill status={tone} dot label={t(`iniStatus.${i.status}`)} />
        {i.overrideReason && <span className="rounded bg-soft px-1.5 py-0.5 text-[12px] text-t2" title={i.overrideReason}>{t("plan.override")}</span>}
      </>, cells: [owner(i.ownerId), pct(i.progress, tone)], actions: actions("initiatives", i.id, i.name) });
      for (const x of f.tasks === "1" ? plan.tasks.filter((x) => x.initiativeId === i.id) : []) {
        const tt = taskTone(x.status as TaskStatus);
        nodes.push({ id: x.id, itemKey: `task:${x.id}`, parentId: i.id, depth: depth + 2, label: <><span className="rounded-md bg-soft px-2 py-0.5 text-[11.5px] font-extrabold uppercase tracking-[.1em] text-t2">{t("plan.type.task")}</span><span className="text-ink">{x.name}</span><StatusPill status={tt} dot label={t(`taskStatus.${x.status}`)} /></>, cells: [owner(x.ownerId), x.due ?? ""] });
      }
    }
    for (const d of depts) objNode(d, o.id, depth + 1);
  };
  if (ambition && !filtering) nodes.push({ id: "ambition", parentId: null, depth: 0, itemKey: undefined, label: <><TypeChip type="ambition" label={t("plan.type.ambition")} /><span className="truncate font-semibold text-ink">{ambition.text}</span></>, cells: [owner(ambition.ownerId), pct(ambition.progress, "on_track")] });
  for (const p of plan.pillars) {
    const st = P.pillar[p.id]!;
    const objs = plan.objectives.filter((o) => o.pillarId === p.id && visible.has(o.id) && (!o.unitId || (!o.supportsId && !o.runTheBusiness)) && !o.runTheBusiness);
    if (filtering && !objs.length) continue;
    nodes.push({ id: p.id, itemKey: `pillar:${p.id}`, parentId: null, depth: 0, label: <><TypeChip type="pillar" label={t("plan.type.pillar")} /><span className="font-semibold text-ink">{p.name}</span></>,
      cells: [owner(p.ownerId), pct(st.progress, st.status)],
      actions: canPublish ? actions("pillars", p.id, p.name, { table: "objectives", parentName: p.name, values: { name: "", ownerId: "", pillarId: p.id, due: "" } }) : undefined });
    for (const o of objs) objNode(o, p.id, 1);
  }
  const rtb = plan.objectives.filter((o) => o.runTheBusiness && visible.has(o.id));
  if (rtb.length) {
    nodes.push({ id: "rtb", parentId: null, depth: 0, label: <><TypeChip type="ambition" label={t("plan.rtb")} /></>, cells: ["", ""] });
    for (const o of rtb) objNode(o, "rtb", 1);
  }

  // Map › "drag to add": a pillar, an objective under a pillar, an initiative under an objective, a task under an initiative.
  const addOnMap = (kind: "pillar" | "objective" | "initiative" | "task", parentKey: string | null) => {
    const pid = parentKey?.split(":")[1] ?? "";
    if (kind === "pillar") return setEdit({ table: "pillars", values: { name: "", description: "", ownerId: "" } });
    if (kind === "objective") return setEdit({ table: "objectives", parentName: plan.pillars.find((p) => p.id === pid)?.name, values: { name: "", ownerId: "", pillarId: pid, due: "" } });
    if (kind === "initiative") { const o = plan.objectives.find((x) => x.id === pid); return setEdit({ table: "initiatives", parentName: o?.name, values: { name: "", ownerId: o?.ownerId ?? "", status: "not_started", progress: "0" }, parent: { objectiveId: pid } }); }
    void run(async () => { const r = await saveTask(slug, null, { name: t("plan.map.newTask"), initiativeId: pid, ownerId: plan.initiatives.find((i) => i.id === pid)?.ownerId ?? null, workspaceId: null, sprintId: null, priority: null, due: null }); if (r.ok) router.refresh(); return r; });
  };
  const objRows = plan.objectives.filter((o) => visible.has(o.id));
  // ---- Timeline rows: pillar → objective → initiatives (bars from start to due).
  const tlRows: TimelineRow[] = [];
  for (const p of plan.pillars) {
    const objs = plan.objectives.filter((o) => o.pillarId === p.id && visible.has(o.id));
    if (!objs.length) continue;
    tlRows.push({ id: p.id, itemKey: `pillar:${p.id}`, depth: 0, group: true, label: <><TypeChip type="pillar" label={t("plan.type.pillar")} /><b className="truncate font-semibold">{p.name}</b></> });
    for (const o of objs) {
      tlRows.push({ id: o.id, itemKey: `objective:${o.id}`, depth: 1, label: <><TypeChip type="objective" label={t("plan.type.objective")} /><span className="truncate">{o.name}</span></>, due: o.due, status: P.obj[o.id]!.status });
      for (const i of plan.initiatives.filter((i) => i.objectiveId === o.id)) {
        const p2 = person(i.ownerId);
        tlRows.push({ id: i.id, itemKey: `initiative:${i.id}`, depth: 2, label: <><TypeChip type="initiative" label={t("plan.type.initiative")} /><span className="truncate">{i.name}</span></>, start: i.start, due: i.due, progress: i.progress, status: P.ini[i.id], note: `${i.progress} %${p2 ? ` · ${p2.name}` : ""}` });
      }
    }
  }

  const count = view === "kanban" ? plan.keyResults.filter((k) => visible.has(k.objectiveId)).length : view === "list" || view === "columns" ? objRows.length : view === "timeline" ? tlRows.length : nodes.length;

  return (
    <>
      <ContentBox boxKey="plan" title={t("plan.box")} sub={t(`plan.view.${view}`)}
        actions={<><PlanBadge version={plan.version} canPublish={canPublish} /><ViewSwitch label={t("plan.views")} options={VIEWS.map((v) => ({ value: v, label: t(`plan.view.${v}`) }))} value={view} onChange={setView} /></>}
        bar={view === "heatmap" ? <FilterBar filterSetId="plan-heatmap" placeholder={t("heat.search")} q={hq} onQ={setHq} values={hf} onValues={setHf}
          inline={[
            { key: "rows", label: t("heat.rows"), options: (["both", "ini", "tasks", "kpi"] as const).map((r) => ({ value: r, label: t(`heat.rows.${r}`) })) },
            { key: "objective", label: t("heat.objective"), all: t("heat.allObjectives"), options: (heat?.objectives ?? []).map((o) => ({ value: o.id, label: o.name })) },
            { key: "pillar", label: t("plan.f.pillar"), all: t("heat.allPillars"), options: pillarOpts },
          ]} /> : <FilterBar filterSetId="plan" placeholder={t("plan.search")} q={q} onQ={setQ}
          inline={[{ key: "owner", label: t("plan.f.owner"), all: t("ck.everyone"), options: peopleOpts }]}
          filters={[
            { key: "pillar", label: t("plan.f.pillar"), options: pillarOpts },
            { key: "status", label: t("plan.f.status"), options: STATUSES.map((s) => ({ value: s, label: t(`status.${s}`) })) },
          ]}
          toggles={[{ key: "krs", label: t("plan.krsSwitch") }, { key: "tasks", label: t("plan.tasksSwitch") }]}
          values={f} onValues={setF} count={t("plan.items", { n: count })}
          action={canEdit ? <Button variant="primary" onClick={() => setEdit({ table: "objectives", values: { name: "", ownerId: "", pillarId: plan.pillars[0]?.id ?? "", due: "" } })}>{t("plan.newObjective")}</Button> : undefined} />}>
        {view === "heatmap" && heat && <HeatmapView vm={heat} rows={(hf.rows || "both") as HeatRows} objective={hf.objective ?? ""} pillar={hf.pillar ?? ""} q={hq} onUnit={openUnit}
          onOpen={(kind, id) => openItem(`${kind}:${id}`)} />}
        {view === "outline" && <OutlineTree label={t("plan.box")} nodes={nodes} headers={[t("plan.col.item"), t("plan.col.owner"), t("plan.col.progress")]}
          branches={{ label: t("plan.branches"), expand: t("plan.expandAll"), collapse: t("plan.collapsePillars") }} />}
        {view === "map" && <>
          {canEdit && <DragToAdd onPillar={() => addOnMap("pillar", null)} />}
          <PlanMap plan={plan} visible={visible} showKrs={f.krs === "1"} showTasks={f.tasks === "1"} canEdit={canEdit} onAdd={addOnMap} />
        </>}
        {view === "list" && (
          <DataTable label={t("plan.box")} rows={objRows} rowKey={(o) => o.id} itemKey={(o) => `objective:${o.id}`}
            groupPill={(o) => <TypeChip type="pillar" label={o.runTheBusiness ? t("plan.rtb") : plan.pillars.find((p) => p.id === o.pillarId)?.name ?? "—"} />}
            columns={[
              { key: "name", header: t("plan.col.objective"), sort: (o) => o.name, cell: (o) => <span className="font-semibold">{o.name}{o.unitId && <span className="font-normal text-mut"> · {plan.units[o.unitId]}</span>}</span> },
              { key: "owner", header: t("plan.col.owner"), sort: (o) => person(o.ownerId)?.name ?? "", cell: (o) => owner(o.ownerId) },
              { key: "krs", header: t("plan.col.krs"), align: "right", sort: (o) => plan.keyResults.filter((k) => k.objectiveId === o.id).length, cell: (o) => plan.keyResults.filter((k) => k.objectiveId === o.id).length },
              { key: "status", header: t("plan.col.status"), sort: (o) => P.obj[o.id]!.status, cell: (o) => <StatusPill status={P.obj[o.id]!.status} dot label={t(`status.${P.obj[o.id]!.status}`)} /> },
              { key: "progress", header: t("plan.col.progress"), sort: (o) => P.obj[o.id]!.progress, cell: (o) => pct(P.obj[o.id]!.progress, P.obj[o.id]!.status) },
              ...(canEdit ? [{ key: "x", header: "", width: "80px", cell: (o: PlanObjective) => <span className="flex">{actions("objectives", o.id, o.name)}</span> }] : []),
            ]} />
        )}
        {view === "timeline" && <Timeline label={t("plan.view.timeline")} rows={tlRows} />}
        {view === "columns" && (
          <KanbanBoard label={t("plan.view.columns")} cards={objRows.filter((o) => o.pillarId)} cardKey={(o) => o.id} itemKey={(o) => `objective:${o.id}`} column={(o) => o.pillarId ?? ""}
            columns={plan.pillars.map((p) => ({ value: p.id, label: p.name }))}
            renderCard={(o) => (
              <div data-card={o.name} className="flex flex-col gap-1.5">
                <TypeChip type="objective" label={t("plan.type.objective")} />
                <b className="text-[14.5px] font-semibold">{o.name}{o.unitId && <span className="font-normal text-mut"> · {plan.units[o.unitId]}</span>}</b>
                <ul className="m-0 list-none p-0 text-[13px] text-t2">{plan.keyResults.filter((k) => k.objectiveId === o.id).map((k) => <li key={k.id}>· {k.name}</li>)}</ul>
                <span className="flex items-center justify-between text-[13px]">{owner(o.ownerId)}<StatusPill status={P.obj[o.id]!.status} dot label={`${P.obj[o.id]!.progress} %`} /></span>
              </div>
            )} />
        )}
        {view === "kanban" && (
          <KanbanBoard label={t("plan.box")} cards={plan.keyResults.filter((k) => visible.has(k.objectiveId))} cardKey={(k) => k.id} itemKey={(k) => `key_result:${k.id}`} column={(k) => k.status}
            columns={STATUSES.map((s) => ({ value: s, label: t(`status.${s}`), tone: { on_track: "on", at_risk: "risk", off_track: "off", completed: "done", not_started: "ns" }[s] }))}
            onMove={canEdit ? (k, to) => run(() => updatePlanItem(slug, "keyResults", k.id, { status: to })) : undefined}
            renderCard={(k) => (
              <div className="flex flex-col gap-2">
                <TypeChip type="key_result" label={t("plan.type.key_result")} />
                <b className="text-[14.5px] font-semibold text-ink">{k.name}</b>
                <span className="text-[13px] text-mut">{plan.objectives.find((o) => o.id === k.objectiveId)?.name}</span>
                <span className="flex items-center justify-between text-[13px]">{owner(k.ownerId)}<b className="text-navy">{P.kr[k.id]} %</b></span>
              </div>
            )} />
        )}
      </ContentBox>
      {edit && <PlanItemModal target={edit} onClose={() => setEdit(null)} people={peopleOpts} pillars={pillarOpts} />}
      {del?.table === "pillars" && (
        <DeletePillarModal pillar={del} onClose={() => setDel(null)} objectiveCount={plan.objectives.filter((o) => o.pillarId === del.id).length}
          others={pillarOpts.filter((p) => p.value !== del.id)} />
      )}
      {del && del.table !== "pillars" && (
        <ConfirmDelete open onOpenChange={(o) => !o && setDel(null)} title={t("plan.deleteTitle", { name: del.name })}
          body={t(del.table === "objectives" ? "plan.deleteObjectiveBody" : "plan.deleteBody", { name: del.name })}
          onConfirm={() => run(() => deletePlanItem(slug, del.table, del.id))} />
      )}
    </>
  );
}
