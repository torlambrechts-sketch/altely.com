"use client";
import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { ContentBox } from "../ContentBox";
import { SectionTabs } from "../SectionTabs";
import { DataTable } from "../DataTable";
import { ListEditor, type EditRow } from "../ListEditor";
import { Button } from "../Button";
import { Modal } from "../Modal";
import { Field, Select, TextInput } from "../Field";
import { StrategyChip, type ChipKind } from "../StrategyChip";
import { PersonAvatar } from "../PersonAvatar";
import { TypeChip } from "../TypeChip";
import { Icon } from "../Icon";
import { useApp, useT } from "../Strings";
import { useWrite } from "../useWrite";
import { HistoryView, type HistoryItem, type VersionSnap } from "./HistoryView";
import { saveDeptSection, saveCharter, linkObjective, addDeptObjective, strategyLifecycle } from "@/lib/db/deptActions";
import type { Check } from "@/lib/domain/department";
import type { LifecycleAction } from "@/lib/domain/department";

type Item = { id: string; section: string; key: string; text: string; value: string; pillarId: string | null };
export type DeptVM = {
  unit: { id: string; name: string; leadId: string | null };
  status: "none" | "draft" | "sent" | "approved"; version: number; approver: string; startedBy: string;
  charter: string; items: Item[]; companyItems: Item[];
  pillars: { id: string; name: string }[];
  objectives: { id: string; name: string; pillarId: string | null; supportsId: string | null; runTheBusiness: boolean; ownerId: string | null; kr: string | null }[];
  companyObjectives: { id: string; name: string; pillarId: string | null }[];
  guardrails: { id: string; name: string; company: string | null; ours: string; verdict: "stricter" | "same" | "new" | "looser" }[];
  checks: Check[];
  departments: { id: string; name: string; lead: string; status: string; version: number | null }[];
  people: Record<string, { name: string; initials: string; color: string }>;
  history: HistoryItem[]; versions: VersionSnap[]; names: Record<string, string>;
};

const TABS = ["overview", "our_part", "wtp", "htw", "guardrails", "history"] as const;
type Tab = (typeof TABS)[number];
const FIX: Record<Check["key"], Tab> = { parts: "our_part", linked: "our_part", guardrails: "guardrails", charter: "overview" };

export function DeptFoundationView({ d, canEdit, isApprover }: { d: DeptVM; canEdit: boolean; isApprover: boolean }) {
  const t = useT();
  const { slug } = useApp();
  const { run } = useWrite();
  const router = useRouter();
  const path = usePathname();
  const params = useSearchParams();
  const tab: Tab = (TABS as readonly string[]).includes(params.get("tab") ?? "") ? (params.get("tab") as Tab) : "overview";
  const setTab = (v: string) => { const q = new URLSearchParams(params); q.set("tab", v); router.replace(`${path}?${q}`); };
  const [editing, setEditing] = useState(false);
  const [rows, setRows] = useState<EditRow[]>([]);
  const [charter, setCharter] = useState(d.charter);
  const [addObj, setAddObj] = useState<Record<string, string> | null>(null);
  const [act, setAct] = useState<LifecycleAction | null>(null);
  const [note, setNote] = useState("");
  const failing = d.checks.filter((c) => !c.ok);
  const sec = (s: string) => d.items.filter((i) => i.section === s);
  const csec = (s: string) => d.companyItems.filter((i) => i.section === s);
  const person = (id: string | null) => (id ? d.people[id] : undefined);
  const companyOpts = d.companyObjectives.map((o) => ({ value: o.id, label: o.name }));

  const edit = () => {
    if (tab === "our_part") setRows(d.pillars.map((p) => { const x = sec("our_part").find((i) => i.pillarId === p.id); return { id: x?.id, key: p.name, text: x?.text ?? "", value: p.id }; }));
    if (tab === "wtp" || tab === "htw") { const ours = sec(tab); setRows([...csec(tab).map((c) => { const o = ours.find((x) => x.key === c.key); return { id: o?.id, key: c.key, text: o?.text ?? "", value: "" }; }), ...ours.filter((o) => !csec(tab).some((c) => c.key === o.key)).map((o) => ({ id: o.id, key: o.key, text: o.text, value: "" }))]); }
    if (tab === "guardrails") setRows(sec("guardrail").map((g) => ({ id: g.id, key: g.key, text: "", value: g.value })));
    setCharter(d.charter);
    setEditing(true);
  };
  const save = async () => {
    let r;
    if (tab === "overview") r = await run(() => saveCharter(slug, d.unit.id, charter));
    if (tab === "our_part") r = await run(() => saveDeptSection(slug, d.unit.id, "our_part", rows.map((x) => ({ id: x.id, key: x.key, text: x.text, value: "", pillarId: x.value }))));
    if (tab === "wtp" || tab === "htw") r = await run(() => saveDeptSection(slug, d.unit.id, tab, rows.filter((x) => x.text.trim()).map((x) => ({ id: x.id, key: x.key, text: x.text, value: "" }))));
    if (tab === "guardrails") r = await run(() => saveDeptSection(slug, d.unit.id, "guardrail", rows.map((x) => ({ id: x.id, key: x.key, text: "", value: x.value }))));
    if (r && !r.ok) { setError(r.message); return; }
    setError(""); setEditing(false);
  };
  const [error, setError] = useState("");
  const statusChip = (s: string) => <StrategyChip kind={(s || "none") as ChipKind} label={t(`strategy.${s || "none"}`)} />;

  const editable = canEdit && tab !== "history" && d.status !== "sent";
  const objCard = (o: DeptVM["objectives"][number]) => (
    <li key={o.id} data-objective={o.name} className="flex flex-col gap-1.5 border-t border-bd-2 py-2.5">
      <span className="flex items-center gap-2"><TypeChip type="objective" label={t("plan.type.objective")} /><b className="font-semibold">{o.name}</b></span>
      {o.kr && <span className="text-[13.5px] text-t2">{t("plan.type.key_result")}: {o.kr}</span>}
      <span className="flex flex-wrap items-center gap-2 text-[13.5px]">
        {person(o.ownerId) && <span className="flex items-center gap-1.5"><PersonAvatar initials={person(o.ownerId)!.initials} color={person(o.ownerId)!.color} size={20} />{person(o.ownerId)!.name}</span>}
        {o.runTheBusiness ? null : o.supportsId ? <span className="text-t2">{t("dept.supports")} <b className="font-semibold text-ink">{d.companyObjectives.find((c) => c.id === o.supportsId)?.name}</b></span>
          : <>
              <StrategyChip kind="not_linked" label={t("plan.notLinked")} />
              {canEdit && <Select aria-label={`${t("dept.linkTo")} ${o.name}`} className="h-8 w-[260px] text-[14px]" placeholder={t("dept.linkTo")} value="" options={[...companyOpts, { value: "rtb", label: t("plan.rtb") }]} onChange={(v) => v && run(() => linkObjective(slug, o.id, v))} />}
            </>}
      </span>
    </li>
  );

  return (
    <>
      <div data-testid="approval-strip" className="mb-4 flex flex-wrap items-center gap-3 rounded-box border border-bd bg-white px-4 py-3 shadow-box">
        {statusChip(d.status)}
        <span className="text-[14.5px] text-t2">{t("dept.strip", { v: d.version, by: d.startedBy, approver: d.approver })}</span>
        {d.status === "draft" && <span className={`text-[14.5px] font-semibold ${failing.length ? "text-[var(--st-off-tx)]" : "text-[var(--st-on-tx)]"}`}>{failing.length ? t("dept.checksToFix", { n: failing.length }) : t("dept.checksOk")}</span>}
        <span className="ml-auto flex gap-2">
          {canEdit && d.status === "draft" && <Button variant="primary" disabled={failing.length > 0} onClick={() => run(() => strategyLifecycle(slug, d.unit.id, "send"))}>{t("dept.send")}</Button>}
          {canEdit && d.status === "sent" && <Button onClick={() => run(() => strategyLifecycle(slug, d.unit.id, "withdraw"))}>{t("dept.withdraw")}</Button>}
          {isApprover && d.status === "sent" && <><Button onClick={() => { setNote(""); setAct("return"); }}>{t("dept.return")}</Button><Button variant="primary" onClick={() => run(() => strategyLifecycle(slug, d.unit.id, "approve"))}>{t("dept.approve")}</Button></>}
          {canEdit && d.status === "none" && <Button variant="primary" onClick={() => run(() => strategyLifecycle(slug, d.unit.id, "propose"))}>{t("dept.start")}</Button>}
          {canEdit && d.status === "approved" && <Button onClick={() => run(() => strategyLifecycle(slug, d.unit.id, "propose"))}>{t("dept.propose")}</Button>}
        </span>
      </div>


      <ContentBox boxKey="dept-foundation" title={t("fnd.box")}
        actions={editable && tab !== "overview" || (editable && tab === "overview") ? (editing
          ? <><Button onClick={() => setEditing(false)}>{t("common.cancel")}</Button><Button variant="primary" onClick={save}>{t("common.save")}</Button></>
          : <><Button onClick={edit}>{t(tab === "overview" ? "dept.editCharter" : "common.edit")}</Button>
              {tab === "our_part" && <Button variant="primary" onClick={() => setAddObj({ name: "", pillarId: d.pillars[0]?.id ?? "", supportsId: "", krName: "", start: "0", target: "100" })}>{t("dept.addObjective")}</Button>}</>) : undefined}
        bar={<div className="py-2"><SectionTabs label={t("fnd.tabs")} tabs={TABS.map((x) => ({ value: x, label: t(`dept.tab.${x}`) }))} value={tab} onChange={setTab} disabled={editing} /></div>}>
        <div className="pt-3">
          {error && <p role="alert" className="m-0 mb-3 rounded-btn px-3 py-2 text-[14.5px]" style={{ background: "var(--st-off-bg)", color: "var(--st-off-tx)" }}>{error}</p>}

          {tab === "overview" && (editing
            ? <Field label={t("dept.charter")}><TextInput value={charter} onChange={(e) => setCharter(e.target.value)} /></Field>
            : <div className="flex flex-col gap-6">
                <div className="grid grid-cols-4 gap-3">
                  {([["our_part", `${sec("our_part").filter((p) => p.text).length} / ${d.pillars.length}`], ["wtp", sec("wtp").length], ["htw", sec("htw").length], ["guardrails", d.guardrails.length]] as const).map(([k, n]) => (
                    <button key={k} onClick={() => setTab(k)} className="flex flex-col items-start gap-1 rounded-box border border-bd p-4 text-left hover:border-navy">
                      <span className="kicker">{t(`dept.tab.${k}`)}</span><b className="text-[26px] text-ink">{n}</b>
                    </button>
                  ))}
                </div>
                <div className="grid grid-cols-2 gap-8">
                  <div>
                    <h3 className="kicker mb-2">{t("dept.steps")}</h3>
                    <ol className="m-0 flex list-none gap-2 p-0">
                      {(["drafted", "checked", "sent", "approved"] as const).map((s, i) => {
                        const reached = [true, !failing.length, d.status === "sent" || d.status === "approved", d.status === "approved"][i];
                        return <li key={s} className={`flex-1 rounded-btn border px-3 py-2 text-center text-[14px] font-semibold ${reached ? "border-navy bg-sel text-navy" : "border-bd text-mut"}`}>{t(`dept.step.${s}`)}</li>;
                      })}
                    </ol>
                    <h3 className="kicker mb-2 mt-5">{t("dept.checks")}</h3>
                    <ul className="m-0 flex list-none flex-col gap-1.5 p-0">
                      {d.checks.map((c) => (
                        <li key={c.key} data-check={c.key} className="flex items-center gap-2 text-[14.5px]">
                          <span className="grid h-5 w-5 place-items-center rounded-full text-[12px] font-bold text-white" style={{ background: c.ok ? "var(--st-on-dot)" : "var(--st-off-dot)" }}>{c.ok ? "✓" : "!"}</span>
                          <span className="flex-1">{t(`dept.check.${c.key}`)}{!c.ok && c.missing > 0 ? ` · ${c.missing}` : ""}</span>
                          {!c.ok && canEdit && <Button variant="ghost" onClick={() => setTab(FIX[c.key])}>{t("dept.fix")}</Button>}
                        </li>
                      ))}
                    </ul>
                  </div>
                  <div>
                    <h3 className="kicker mb-2">{t("dept.allDepartments")}</h3>
                    <ul className="m-0 flex list-none flex-col p-0">
                      {d.departments.map((x) => (
                        <li key={x.id} className="border-t border-bd-2">
                          <Link href={`?unit=${x.id}`} className={`flex items-center justify-between gap-2 px-1 py-2 text-[14.5px] hover:bg-soft ${x.id === d.unit.id ? "font-semibold text-navy" : "text-ink"}`}>
                            <span>{x.name} <span className="text-mut">· {x.lead}</span></span>
                            <span className="flex items-center gap-2">{x.version ? <span className="text-[13px] text-mut">v{x.version}</span> : null}{statusChip(x.status)}</span>
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              </div>)}

          {tab === "our_part" && (editing
            ? <div className="flex flex-col gap-3">{rows.map((r, i) => <Field key={r.value} label={r.key}><TextInput aria-label={`${t("dept.tab.our_part")} ${r.key}`} value={r.text} onChange={(e) => setRows(rows.map((x, j) => (j === i ? { ...x, text: e.target.value } : x)))} /></Field>)}</div>
            : <div className="grid grid-cols-2 gap-3">
                {d.pillars.map((p) => {
                  const part = sec("our_part").find((i) => i.pillarId === p.id);
                  const objs = d.objectives.filter((o) => !o.runTheBusiness && (o.pillarId === p.id));
                  return (
                    <section key={p.id} className="rounded-box border border-bd p-4">
                      <TypeChip type="pillar" label={p.name} />
                      <p className={`m-0 mt-2 text-[15px] ${part?.text ? "text-ink" : "text-[var(--st-off-tx)]"}`}>{part?.text || t("dept.noPart")}</p>
                      <ul className="m-0 mt-2 list-none p-0">{objs.map(objCard)}</ul>
                    </section>
                  );
                })}
                <section className="rounded-box border border-dashed border-ibd p-4">
                  <TypeChip type="ambition" label={t("plan.rtb")} />
                  <ul className="m-0 mt-2 list-none p-0">{d.objectives.filter((o) => o.runTheBusiness).map(objCard)}</ul>
                </section>
              </div>)}

          {(tab === "wtp" || tab === "htw") && (editing
            ? <div className="flex flex-col gap-3">{rows.map((r, i) => <Field key={r.key + i} label={r.key}><TextInput aria-label={`${t("dept.ours")} ${r.key}`} value={r.text} onChange={(e) => setRows(rows.map((x, j) => (j === i ? { ...x, text: e.target.value } : x)))} /></Field>)}</div>
            : <DataTable label={t(`dept.tab.${tab}`)} rowKey={(r) => r.key}
                rows={[...new Set([...csec(tab).map((c) => c.key), ...sec(tab).map((o) => o.key)])].map((k) => ({ key: k, company: csec(tab).find((c) => c.key === k)?.text ?? "", ours: sec(tab).find((o) => o.key === k)?.text ?? "" }))}
                columns={[
                  { key: "k", header: t("fnd.col.choice"), cell: (r) => <b className="font-semibold">{r.key}</b> },
                  { key: "c", header: t("dept.company"), cell: (r) => <span className="text-mut">{r.company || "—"} <Icon name="lock" size={12} className="inline" /></span> },
                  { key: "o", header: t("dept.ours"), cell: (r) => r.ours || <span className="text-mut">—</span> },
                ]} />)}

          {tab === "guardrails" && (editing
            ? <ListEditor label={t("dept.tab.guardrails")} rows={rows} onChange={setRows} fields={[{ name: "key", label: t("fnd.col.name"), width: "2fr" }, { name: "value", label: t("dept.ours"), width: "200px" }]} />
            : <DataTable label={t("dept.tab.guardrails")} rowKey={(g) => g.id} rows={d.guardrails} columns={[
                { key: "n", header: t("fnd.col.name"), cell: (g) => <b className="font-semibold">{g.name}</b> },
                { key: "c", header: t("dept.company"), cell: (g) => <span className="text-mut">{g.company ?? "—"}</span> },
                { key: "o", header: t("dept.ours"), cell: (g) => g.ours },
                { key: "v", header: "", cell: (g) => <StrategyChip kind={g.verdict} label={t(`strategy.${g.verdict}`)} /> },
              ]} />)}

          {tab === "history" && <HistoryView events={d.history} versions={d.versions} names={d.names} />}
        </div>
      </ContentBox>

      {addObj && (
        <Modal open onOpenChange={(o) => !o && setAddObj(null)} title={t("dept.addObjectiveTitle")}
          actions={<><Button onClick={() => setAddObj(null)}>{t("common.cancel")}</Button><Button variant="primary" onClick={async () => {
            const r = await run(() => addDeptObjective(slug, d.unit.id, { name: addObj.name ?? "", krName: addObj.krName, start: addObj.start, target: addObj.target, pillarId: addObj.pillarId || null, supportsId: addObj.supportsId || null, ownerId: null }));
            if (r.ok) setAddObj(null);
          }}>{t("common.save")}</Button></>}>
          <Field label={t("plan.f.name")}><TextInput autoFocus value={addObj.name} onChange={(e) => setAddObj({ ...addObj, name: e.target.value })} /></Field>
          <div className="grid grid-cols-2 gap-4">
            <Field label={t("plan.f.pillar")}><Select options={d.pillars.map((p) => ({ value: p.id, label: p.name }))} placeholder={t("plan.rtb")} value={addObj.pillarId!} onChange={(v) => setAddObj({ ...addObj, pillarId: v, supportsId: "" })} /></Field>
            <Field label={t("dept.supports")}><Select options={d.companyObjectives.filter((o) => !addObj.pillarId || o.pillarId === addObj.pillarId).map((o) => ({ value: o.id, label: o.name }))} placeholder={t("plan.notLinked")} value={addObj.supportsId!} onChange={(v) => setAddObj({ ...addObj, supportsId: v })} /></Field>
            <Field label={t("plan.type.key_result")}><TextInput value={addObj.krName} onChange={(e) => setAddObj({ ...addObj, krName: e.target.value })} /></Field>
            <div className="grid grid-cols-2 gap-2">
              <Field label={t("dept.start")}><TextInput type="number" value={addObj.start} onChange={(e) => setAddObj({ ...addObj, start: e.target.value })} /></Field>
              <Field label={t("plan.f.target")}><TextInput type="number" value={addObj.target} onChange={(e) => setAddObj({ ...addObj, target: e.target.value })} /></Field>
            </div>
          </div>
        </Modal>
      )}
      {act === "return" && (
        <Modal open onOpenChange={(o) => !o && setAct(null)} title={t("dept.returnTitle")}
          actions={<><Button onClick={() => setAct(null)}>{t("common.cancel")}</Button><Button variant="primary" onClick={() => { setAct(null); run(() => strategyLifecycle(slug, d.unit.id, "return", note)); }}>{t("dept.return")}</Button></>}>
          <Field label={t("dept.comments")}><TextInput autoFocus value={note} onChange={(e) => setNote(e.target.value)} /></Field>
        </Modal>
      )}
    </>
  );
}

/** Department overview: the charter, with what is inherited from the company foundation (locked). */
export function DeptCharter({ d }: { d: DeptVM }) {
  const t = useT();
  const csec = (s: string) => d.companyItems.filter((i) => i.section === s);
  return (
    <div data-testid="dept-charter">
        <div className="grid grid-cols-[1.5fr_1fr] gap-10">
        <p className="m-0 text-[24px] font-bold leading-snug">{d.charter || t("dept.noCharter")}</p>
        <dl className="m-0 flex flex-col gap-2 text-[14px] text-on-navy-2">
          {(["vision", "value", "horizon"] as const).map((k) => {
            const v = k === "vision" ? d.companyItems.find((i) => i.section === "vision")?.text : k === "value" ? csec("value").map((x) => x.key).join(" · ") : csec("horizon").map((x) => x.key).join(" → ");
            return v ? <div key={k}><dt className="inline font-bold text-white">{t(`dept.inherited.${k}`)} <Icon name="lock" size={12} className="inline" /></dt> <dd className="m-0 inline">{v}</dd></div> : null;
          })}
        </dl>
      </div>
    </div>
  );
}
