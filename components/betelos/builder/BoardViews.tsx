"use client";
import { useState } from "react";
import { useT } from "../Strings";
import { KanbanBoard } from "../KanbanBoard";
import { Select, TextInput, Field } from "../Field";
import { Button } from "../Button";
import { cn } from "../cn";
import { Editable, OwnerPick, Person, TypeChip, Pill, DeleteX, AddButton, NumCell, useOps, useNewName, kids, type D, type Kind } from "./kit";
import { fmtValue } from "@/lib/domain/format";
import { PLAN_STAGES } from "@/lib/domain/enums";

/** SB07 · Strategy on a page: the ambition, then one column per pillar with its objectives, key results and initiatives as notes; drag an objective to another pillar. */
export function CanvasView({ d }: { d: D }) {
  const t = useT();
  const ops = useOps();
  const nn = useNewName();
  const K = kids(d);
  const [allKrs, setAllKrs] = useState(false);
  const [over, setOver] = useState<string | null>(null);
  return (
    <div data-testid="sb-canvas" className="flex flex-col gap-4 pt-3">
      <section className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-6 rounded-box bg-navy p-5 text-white">
        <span className="flex flex-col gap-1"><span className="text-[11px] font-bold uppercase tracking-[.08em] text-on-navy-2">{t("sb.ambition")}</span>
          <Editable multiline rows={2} value={d.vision} label={t("sb.ambition")} disabled={!d.canEdit} className="text-[18px] font-semibold text-white focus:text-ink" onSave={(v) => ops.vision(v)} /></span>
        <span className="flex gap-6">{[["pillars", d.pillars.length], ["objectives", d.objectives.length], ["krs", d.krs.length], ["initiatives", d.initiatives.length]].map(([k, n]) => <span key={k} className="flex flex-col"><b className="text-[24px]">{n}</b><span className="text-[12.5px] text-on-navy-2">{t(`sb.count.${k}`)}</span></span>)}</span>
      </section>
      <label className="flex items-center gap-2 self-end text-[13.5px]"><input type="checkbox" checked={allKrs} onChange={(e) => setAllKrs(e.target.checked)} />{t("sb.allKrs")}</label>
      <div className="grid gap-3" style={{ gridTemplateColumns: `repeat(${Math.max(1, d.pillars.length)}, minmax(0,1fr))` }}>
        {d.pillars.map((p) => {
          const os = K.objs(p.id);
          return (
            <section key={p.id} data-pillar-col={p.name} aria-label={p.name} className={cn("flex flex-col gap-2 rounded-box border border-bd p-3", over === p.id && "bg-[var(--sel)]")}
              onDragOver={d.canEdit ? (e) => { e.preventDefault(); setOver(p.id); } : undefined} onDragLeave={() => setOver(null)}
              onDrop={d.canEdit ? (e) => { setOver(null); const id = e.dataTransfer.getData("text/objective"); if (id && !os.some((o) => o.id === id)) ops.set("objective", id, { pillarId: p.id }); } : undefined}>
              <Editable value={p.name} label={t("sb.nameOf", { name: p.name })} disabled={!d.canEdit} className="text-[15px] font-bold" onSave={(v) => ops.set("pillar", p.id, { name: v })} />
              <Pill s={p.status} pct={p.progress} />
              <span className="kicker mt-1">{t("sb.focus")}</span>
              <Editable multiline value={p.description || "—"} label={t("sb.focusOf", { name: p.name })} disabled={!d.canEdit} className="text-[13px] text-t2" onSave={(v) => ops.set("pillar", p.id, { description: v === "—" ? "" : v })} />
              <span className="kicker mt-1">{t("sb.cols.objective")}</span>
              {os.map((o) => (
                <div key={o.id} draggable={d.canEdit} onDragStart={(e) => e.dataTransfer.setData("text/objective", o.id)} data-note={o.name} className={cn("group flex items-start gap-1 rounded-btn border-l-4 bg-white p-2 text-[13px] shadow-box", d.canEdit && "cursor-grab")} style={{ borderLeftColor: "var(--chip-objective-tx)" }}>
                  <Editable multiline value={o.name} label={t("sb.nameOf", { name: o.name })} disabled={!d.canEdit} className="flex-1 text-[13px]" onSave={(v) => ops.set("objective", o.id, { name: v })} />
                  <OwnerPick d={d} value={o.ownerId} size={20} label={t("sb.ownerOf", { name: o.name })} onSave={(v) => ops.set("objective", o.id, { ownerId: v })} />
                  {d.canEdit && <DeleteX k="objective" id={o.id} name={o.name} />}
                </div>))}
              <span className="kicker mt-1">{t("sb.cols.key_result")}</span>
              {os.flatMap((o) => K.krs(o.id).slice(0, allKrs ? undefined : 2)).map((k) => (
                <span key={k.id} className="group flex items-center gap-1 text-[13px]"><Editable value={k.name} label={t("sb.nameOf", { name: k.name })} disabled={!d.canEdit} className="flex-1" onSave={(v) => ops.set("key_result", k.id, { name: v })} />
                  <NumCell value={k.target} label={t("sb.targetOf", { name: k.name })} disabled={!d.canEdit} onSave={(v) => ops.set("key_result", k.id, { target: v })} /><span className="text-t2">{k.unitLabel}</span></span>))}
              <span className="kicker mt-1">{t("sb.cols.initiative")}</span>
              {os.flatMap((o) => K.inis(o.id)).map((i) => (
                <span key={i.id} className="group flex items-center gap-1 rounded-btn bg-soft px-2 py-1 text-[13px]"><Editable value={i.name} label={t("sb.nameOf", { name: i.name })} disabled={!d.canEdit} className="flex-1" onSave={(v) => ops.set("initiative", i.id, { name: v })} /><Person d={d} id={i.ownerId} size={18} /></span>))}
              {d.canEdit && <AddButton className="mt-auto" label={t("sb.addToPillar")} onClick={() => ops.add("objective", { name: nn("objective"), pillarId: p.id })} />}
            </section>
          );
        })}
      </div>
      <section className="flex flex-col gap-2 rounded-box border border-bd p-4"><span className="kicker">{t("sb.kpisWatch")}</span>
        <div className="grid grid-cols-4 gap-3">{d.kpis.slice(0, 8).map((k) => <span key={k.id} className="flex flex-col text-[13px]"><span className="text-t2">{k.name}</span><b className="text-[16px]">{fmtValue(k.value, k.unitLabel)}</b></span>)}</div>
      </section>
    </div>
  );
}

/** SB08 · X-matrix: four lists around the plan, and the grids that say what drives what: pillar ↔ objective, objective ↔ initiative, initiative ↔ key result, and who owns each initiative. Click a cell to link. */
export function XMatrixView({ d }: { d: D }) {
  const t = useT();
  const ops = useOps();
  const owners = d.people.filter((p) => d.initiatives.some((i) => i.ownerId === p.id) || d.objectives.some((o) => o.ownerId === p.id)).slice(0, 8);
  const Grid = ({ title, rows, cols, on, click, mark = "●" }: { title: string; rows: { id: string; name: string }[]; cols: { id: string; name: string }[]; on: (r: string, c: string) => boolean; click: (r: string, c: string) => void; mark?: string }) => (
    <section aria-label={title} className="overflow-x-auto rounded-box border border-bd p-3">
      <span className="kicker">{title}</span>
      <table className="mt-2 border-collapse text-[12.5px]">
        <thead><tr><th />{cols.map((c) => <th key={c.id} className="h-[150px] w-7 align-bottom font-normal"><span className="inline-block max-h-[150px] overflow-hidden text-left text-t2 [writing-mode:vertical-rl] rotate-180">{c.name}</span></th>)}</tr></thead>
        <tbody>{rows.map((r) => {
          const orphan = !cols.some((c) => on(r.id, c.id));
          return (
            <tr key={r.id}><th scope="row" className={cn("max-w-[220px] truncate pr-2 text-left font-normal", orphan && "text-[var(--st-risk-tx)]")} title={r.name}>{r.name}</th>
              {cols.map((c) => { const x = on(r.id, c.id); return (
                <td key={c.id} className="border border-bd-2 p-0">
                  <button type="button" disabled={!d.canEdit} aria-pressed={x} aria-label={t("sb.linkCell", { a: r.name, b: c.name })} onClick={() => click(r.id, c.id)} className={cn("grid h-7 w-7 place-items-center text-[13px] hover:bg-soft", x ? "font-bold text-navy" : "text-transparent")}>{mark}</button>
                </td>); })}
            </tr>);
        })}</tbody>
      </table>
    </section>
  );
  const named = <T extends { id: string; name: string }>(xs: T[]) => xs.map((x) => ({ id: x.id, name: x.name }));
  return (
    <div data-testid="sb-xmatrix" className="grid grid-cols-2 gap-4 pt-3">
      <Grid title={t("sb.x.pillarObj")} rows={named(d.objectives)} cols={named(d.pillars)} on={(o, p) => d.objectives.find((x) => x.id === o)?.pillarId === p} click={(o, p) => ops.set("objective", o, { pillarId: p })} />
      <Grid title={t("sb.x.objIni")} rows={named(d.initiatives)} cols={named(d.objectives)} on={(i, o) => d.initiatives.find((x) => x.id === i)?.objectiveId === o} click={(i, o) => ops.set("initiative", i, { objectiveId: o })} />
      <Grid title={t("sb.x.iniKr")} rows={named(d.initiatives)} cols={named(d.krs)} on={(i, k) => d.initiatives.find((x) => x.id === i)?.keyResultId === k} click={(i, k) => ops.set("initiative", i, { keyResultId: d.initiatives.find((x) => x.id === i)?.keyResultId === k ? null : k })} />
      <Grid title={t("sb.x.owners")} rows={named(d.initiatives)} cols={owners.map((p) => ({ id: p.id, name: p.name }))} mark="A" on={(i, p) => d.initiatives.find((x) => x.id === i)?.ownerId === p} click={(i, p) => ops.set("initiative", i, { ownerId: p })} />
      <p className="col-span-2 m-0 text-[12.5px] text-t2">{t("sb.xHint")}</p>
    </div>
  );
}

type Card = { k: Kind; id: string; name: string; ownerId: string | null; stage: string; pillarId: string | null; status: D["objectives"][number]["status"]; missing: string[] };
/** SB09 · Planning board: one lane per pillar, items move Idea → Draft → In review → Approved → Live; cards say what is still missing. */
export function BoardView({ d }: { d: D }) {
  const t = useT();
  const ops = useOps();
  const nn = useNewName();
  const [pillar, setPillar] = useState("");
  const pOf = (objId: string) => d.objectives.find((o) => o.id === objId)?.pillarId ?? null;
  const cards: Card[] = [
    ...d.objectives.map((o) => ({ k: "objective" as const, id: o.id, name: o.name, ownerId: o.ownerId, stage: o.stage, pillarId: o.pillarId, status: o.status, missing: [!o.ownerId && "owner", !o.due && "due"].filter(Boolean) as string[] })),
    ...d.krs.map((k) => ({ k: "key_result" as const, id: k.id, name: k.name, ownerId: k.ownerId, stage: k.stage, pillarId: pOf(k.objectiveId), status: k.status, missing: [!k.ownerId && "owner", k.target === k.baseline && "target"].filter(Boolean) as string[] })),
    ...d.initiatives.map((i) => ({ k: "initiative" as const, id: i.id, name: i.name, ownerId: i.ownerId, stage: i.stage, pillarId: pOf(i.objectiveId), status: i.status, missing: [!i.ownerId && "owner", !i.due && "due"].filter(Boolean) as string[] })),
  ];
  const columns = PLAN_STAGES.map((s) => ({ value: s, label: t(`sb.stage.${s}`) }));
  return (
    <div data-testid="sb-board" className="flex flex-col gap-4 pt-3">
      <span className="flex items-center gap-2 self-start text-[13.5px]">{t("plan.type.pillar")}
        <Select aria-label={t("plan.type.pillar")} className="h-9" value={pillar} placeholder={t("ostr.all")} options={d.pillars.map((p) => ({ value: p.id, label: p.name }))} onChange={setPillar} /></span>
      {d.pillars.filter((p) => !pillar || p.id === pillar).map((p) => {
        const mine = cards.filter((c) => c.pillarId === p.id);
        return (
          <section key={p.id} aria-label={p.name} data-lane={p.name} className="flex flex-col gap-1">
            <div className="flex items-center gap-3"><b className="text-[15px]">{p.name}</b><span className="text-[13px] text-t2">{t("sb.items", { n: mine.length })}</span>
              {d.canEdit && <AddButton className="ml-auto" label={t("sb.addIdea")} onClick={() => ops.add("objective", { name: nn("objective"), pillarId: p.id, stage: "idea" })} />}</div>
            <KanbanBoard label={t("sb.laneOf", { name: p.name })} columns={columns} cards={mine} column={(c) => c.stage} cardKey={(c) => c.id} itemKey={(c) => `${c.k}:${c.id}`}
              onMove={d.canEdit ? (c, to) => ops.set(c.k, c.id, { stage: to === "live" ? null : to }) : undefined}
              renderCard={(c) => (
                <div data-card={c.name} className="flex flex-col gap-1 text-[13px]">
                  <span className="flex items-center gap-1.5"><TypeChip k={c.k} />{c.missing.map((m) => <span key={m} className="rounded px-1 text-[11px] font-semibold" style={{ background: "var(--st-risk-bg)", color: "var(--st-risk-tx)" }}>{t(`sb.needs.${m}`)}</span>)}<span className="ml-auto"><Person d={d} id={c.ownerId} size={18} /></span></span>
                  <b className="font-semibold">{c.name}</b>
                  <Pill s={c.status} />
                </div>
              )} />
          </section>
        );
      })}
    </div>
  );
}

const STEPS = ["ambition", "pillars", "objectives", "key_results", "initiatives", "tasks", "review"] as const;
/** SB10 · Guided builder: one step at a time with checks and a live preview. */
export function GuidedView({ d, checks }: { d: D; checks: React.ReactNode }) {
  const t = useT();
  const ops = useOps();
  const nn = useNewName();
  const K = kids(d);
  const [step, setStep] = useState<(typeof STEPS)[number]>("ambition");
  const [oi, setOi] = useState(0);
  const o = d.objectives[Math.min(oi, d.objectives.length - 1)];
  const [kr, setKr] = useState({ name: "", unit: "", baseline: "", target: "", ownerId: "" });
  const krChecks = [
    ["number", !!kr.unit.trim()], ["baseline", kr.baseline !== ""], ["target", kr.target !== "" && kr.target !== kr.baseline], ["owner", !!kr.ownerId], ["outcome", !!kr.name && !/^(launch|run|hold|do|write|start|ship)\b/i.test(kr.name.trim())],
  ] as const;
  const counts: Record<(typeof STEPS)[number], string> = {
    ambition: t("sb.g.c.ambition"), pillars: t("sb.g.c.n", { n: d.pillars.length }), objectives: t("sb.g.c.n", { n: d.objectives.length }), key_results: t("sb.g.c.left", { n: d.objectives.filter((x) => K.krs(x.id).length < 2).length }),
    initiatives: t("sb.g.c.n", { n: d.initiatives.length }), tasks: t("sb.g.c.n", { n: d.tasks.length }), review: t("sb.g.c.score", { n: d.score }),
  };
  const idx = STEPS.indexOf(step);
  const List = ({ k, items, parent }: { k: Kind; items: { id: string; name: string; ownerId: string | null }[]; parent: Record<string, unknown> }) => (
    <div className="flex flex-col gap-1.5">
      {items.map((x) => <span key={x.id} className="group flex items-center gap-2 rounded-btn border border-bd px-2 py-1"><TypeChip k={k} /><Editable value={x.name} label={t("sb.nameOf", { name: x.name })} disabled={!d.canEdit} className="flex-1" onSave={(v) => ops.set(k, x.id, { name: v })} /><OwnerPick d={d} value={x.ownerId} label={t("sb.ownerOf", { name: x.name })} onSave={(v) => ops.set(k, x.id, { ownerId: v })} />{d.canEdit && <DeleteX k={k} id={x.id} name={x.name} />}</span>)}
      {d.canEdit && <AddButton label={t(`sb.chipLong.${k}`)} onClick={() => ops.add(k, { name: nn(k), ...parent })} />}
    </div>
  );
  return (
    <div data-testid="sb-guided" className="grid grid-cols-[220px_minmax(0,1fr)_300px] gap-5 pt-3">
      <ol className="m-0 flex list-none flex-col gap-1 p-0" aria-label={t("sb.g.steps")}>
        {STEPS.map((s, n) => (
          <li key={s}><button type="button" aria-current={s === step ? "step" : undefined} onClick={() => setStep(s)} className={cn("flex w-full items-center gap-2 rounded-btn px-2 py-2 text-left text-[13.5px]", s === step ? "bg-[var(--sel)] font-semibold text-navy" : "hover:bg-soft")}>
            <span className={cn("grid h-6 w-6 shrink-0 place-items-center rounded-full text-[12px] font-bold", n < idx ? "bg-navy text-white" : "border border-ibd text-navy")}>{n < idx ? "✓" : n + 1}</span>
            <span className="flex flex-col"><span>{t(`sb.g.${s}`)}</span><span className="text-[12px] font-normal text-t2">{counts[s]}</span></span></button></li>))}
      </ol>
      <section aria-label={t(`sb.g.${step}`)} className="flex flex-col gap-3 rounded-box border border-bd p-5">
        <h3 className="m-0 text-[18px]">{t(`sb.g.${step}`)}</h3>
        <p className="m-0 text-[14px] text-t2">{t(`sb.g.${step}.q`)}</p>
        {step === "ambition" && <Editable multiline rows={2} value={d.vision} label={t("sb.ambition")} disabled={!d.canEdit} className="rounded-btn border-bd text-[16px] font-semibold" onSave={(v) => ops.vision(v)} />}
        {step === "pillars" && <List k="pillar" items={d.pillars} parent={{ description: "" }} />}
        {step === "objectives" && d.pillars.map((p) => <div key={p.id} className="flex flex-col gap-1.5"><b className="text-[14px]">{p.name}</b><List k="objective" items={K.objs(p.id)} parent={{ pillarId: p.id }} /></div>)}
        {step === "key_results" && o && (
          <div className="flex flex-col gap-3">
            <span className="flex items-center gap-2"><TypeChip k="objective" /><span className="kicker">{t("sb.g.objOf", { n: oi + 1, of: d.objectives.length })}</span></span>
            <b className="text-[16px]">{o.name}</b>
            {K.krs(o.id).map((k) => <span key={k.id} className="group flex items-center gap-2 rounded-btn border border-bd px-2 py-1 text-[13.5px]"><TypeChip k="key_result" /><Editable value={k.name} label={t("sb.nameOf", { name: k.name })} disabled={!d.canEdit} className="flex-1" onSave={(v) => ops.set("key_result", k.id, { name: v })} /><span className="text-t2">{fmtValue(k.baseline, k.unitLabel)} →</span><NumCell value={k.target} label={t("sb.targetOf", { name: k.name })} disabled={!d.canEdit} onSave={(v) => ops.set("key_result", k.id, { target: v })} /><Person d={d} id={k.ownerId} />{d.canEdit && <DeleteX k="key_result" id={k.id} name={k.name} />}</span>)}
            {d.canEdit && (
              <div className="flex flex-col gap-2 rounded-box border border-dashed border-ibd p-3" data-testid="new-kr">
                <span className="flex items-center justify-between"><b className="text-[14px]">{t("sb.g.newKr")}</b><span className="text-[12.5px] text-t2">{t("sb.g.checksPass", { n: krChecks.filter((c) => c[1]).length, of: krChecks.length })}</span></span>
                <Field label={t("sb.g.krName")}><TextInput value={kr.name} onChange={(e) => setKr({ ...kr, name: e.target.value })} /></Field>
                <div className="grid grid-cols-4 gap-2">
                  <Field label={t("sb.col.unit")}><TextInput value={kr.unit} onChange={(e) => setKr({ ...kr, unit: e.target.value })} /></Field>
                  <Field label={t("sb.col.baseline")}><TextInput type="number" value={kr.baseline} onChange={(e) => setKr({ ...kr, baseline: e.target.value })} /></Field>
                  <Field label={t("sb.col.target")}><TextInput type="number" value={kr.target} onChange={(e) => setKr({ ...kr, target: e.target.value })} /></Field>
                  <Field label={t("sb.col.owner")}><Select value={kr.ownerId} placeholder="—" options={d.people.map((p) => ({ value: p.id, label: p.name }))} onChange={(v) => setKr({ ...kr, ownerId: v })} /></Field>
                </div>
                <ul className="m-0 flex list-none flex-col gap-0.5 p-0 text-[13px]">{krChecks.map(([k, ok]) => <li key={k} data-krcheck={k} data-ok={ok} className={ok ? "text-[var(--st-on-tx)]" : "text-t2"}>{ok ? "✓" : "○"} {t(`sb.g.chk.${k}`)}</li>)}</ul>
                <Button variant="primary" className="self-start" onClick={async () => { const r = await ops.add("key_result", { name: kr.name, unitLabel: kr.unit, baseline: Number(kr.baseline || 0), current: Number(kr.baseline || 0), target: Number(kr.target || 0), ownerId: kr.ownerId || null, objectiveId: o.id, status: "not_started" }); if (r.ok) setKr({ name: "", unit: "", baseline: "", target: "", ownerId: "" }); }}>{t("sb.g.addKr")}</Button>
              </div>
            )}
            <span className="flex gap-2"><Button disabled={oi === 0} onClick={() => setOi(oi - 1)}>{t("sb.g.back")}</Button><Button variant="primary" disabled={oi >= d.objectives.length - 1} onClick={() => setOi(oi + 1)}>{t("sb.g.nextObj")}</Button></span>
          </div>
        )}
        {step === "initiatives" && d.objectives.map((x) => <div key={x.id} className="flex flex-col gap-1.5"><b className="text-[14px]">{x.name}</b><List k="initiative" items={K.inis(x.id)} parent={{ objectiveId: x.id }} /></div>)}
        {step === "tasks" && d.initiatives.map((x) => <div key={x.id} className="flex flex-col gap-1.5"><b className="text-[14px]">{x.name}</b><List k="task" items={K.tasks(x.id)} parent={{ initiativeId: x.id }} /></div>)}
        {step === "review" && checks}
        <span className="mt-auto flex justify-between border-t border-bd pt-3">
          <Button disabled={idx === 0} onClick={() => setStep(STEPS[idx - 1]!)}>{t("sb.g.back")}</Button>
          {idx < STEPS.length - 1 && <Button variant="primary" onClick={() => setStep(STEPS[idx + 1]!)}>{t("sb.g.next")}</Button>}
        </span>
      </section>
      <aside aria-label={t("sb.g.preview")} className="flex flex-col gap-2 self-start rounded-box bg-soft p-4">
        <span className="kicker">{t("sb.g.preview")}</span>
        {d.pillars.map((p) => <div key={p.id} className="flex flex-col gap-0.5"><b className="text-[13.5px]">{p.name}</b>{K.objs(p.id).map((x) => <span key={x.id} className="flex justify-between gap-2 text-[12.5px] text-t2"><span className="truncate">{x.name}</span><span className={K.krs(x.id).length < 2 ? "text-[var(--st-risk-tx)]" : ""}>{t("sb.g.krN", { n: K.krs(x.id).length })}</span></span>)}</div>)}
        <span className="mt-2 flex items-baseline justify-between border-t border-bd pt-2"><span className="kicker">{t("sb.g.quality")}</span><b className="text-[18px]">{d.score} / 100</b></span>
        {d.checks.filter((c) => !c.ok).map((c) => <span key={c.key} className="text-[12.5px] text-[var(--st-risk-tx)]">! {t(`builder.${c.key}.tip`, { n: c.failing, total: c.total })}</span>)}
      </aside>
    </div>
  );
}
