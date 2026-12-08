"use client";
import { useState } from "react";
import { Button } from "../Button";
import { Modal } from "../Modal";
import { Field, Select, TextInput } from "../Field";
import { PersonAvatar } from "../PersonAvatar";
import { useApp, useT } from "../Strings";
import { useWrite } from "../useWrite";
import { addDeptObjective, linkObjective, strategyLifecycle } from "@/lib/db/deptActions";
import { pillarOf } from "@/lib/domain/orgStrategy";
import type { OrgStrategyVM } from "@/lib/db/orgStrategy";

export type Unit = OrgStrategyVM["units"][number];
export type Obj = OrgStrategyVM["companyObjectives"][number];
export type Vm = OrgStrategyVM;

const STATE_TONE = { published: "on", in_review: "risk", draft: "ns", not_started: "off" } as const;
/** Published · In review · Draft · Not started pill for a unit strategy. */
export function StatePill({ state }: { state: Unit["state"] }) {
  const t = useT();
  const k = STATE_TONE[state];
  return <span data-state={state} className="inline-flex whitespace-nowrap rounded-full px-2 py-0.5 text-[12px] font-semibold" style={{ background: `var(--st-${k}-bg)`, color: `var(--st-${k}-tx)` }}>{t(`ostr.state.${state}`)}</span>;
}
export function Avatar({ vm, id, size = 22 }: { vm: Vm; id: string | null; size?: number }) {
  const p = id ? vm.people[id] : null;
  return p ? <PersonAvatar initials={p.initials} color={p.color} size={size} /> : null;
}
/** Every objective of the org (company and units), for following support links. */
export const allObjectives = (vm: Vm) => [...vm.companyObjectives, ...vm.units.flatMap((u) => u.objectives)];
export const objName = (vm: Vm, id: string | null) => (id ? allObjectives(vm).find((o) => o.id === id)?.name ?? "" : "");
/** Can I edit this unit's strategy (its lead or an admin)? */
export const canEdit = (vm: Vm, unitId: string) => vm.isAdmin || vm.leadOf.includes(unitId);
/** Unit type line: Department · Team · Country (DE). */
export function typeLabel(t: ReturnType<typeof useT>, u: Unit) {
  return `${t(`ostr.type.${u.type}`)}${u.country ? ` · ${u.country}` : ""}`;
}
/** What a unit's objective can support: company objectives, its parent unit's objectives, or Run the business. */
export function supportOptions(vm: Vm, u: Unit, t: ReturnType<typeof useT>) {
  const parent = vm.units.find((x) => x.id === u.parentId);
  return [
    ...vm.companyObjectives.map((o) => ({ value: o.id, label: o.name })),
    ...(parent ? parent.objectives.filter((o) => !o.runTheBusiness).map((o) => ({ value: o.id, label: `${parent.name} · ${o.name}` })) : []),
    { value: "rtb", label: t("ostr.rtb") },
  ];
}

/** "Supports …" select on one of our objectives (linkObjective), read-only text when not allowed. */
export function SupportsSelect({ vm, u, o }: { vm: Vm; u: Unit; o: Obj }) {
  const t = useT();
  const { slug } = useApp();
  const { run } = useWrite();
  const opts = supportOptions(vm, u, t);
  if (!canEdit(vm, u.id)) return <span className="text-[13px] text-t2">{o.runTheBusiness ? t("ostr.rtb") : objName(vm, o.supportsId) || t("ostr.notLinked")}</span>;
  return <Select aria-label={t("ostr.supportsFor", { name: o.name })} className="h-8 max-w-[300px] text-[13px]" options={opts} placeholder={t("ostr.notLinked")} value={o.runTheBusiness ? "rtb" : o.supportsId ?? ""} onChange={(v) => v && run(() => linkObjective(slug, o.id, v))} />;
}

/** Add an objective to a unit's strategy: name, what it supports, a first key result (addDeptObjective). */
export function AddObjectiveModal({ vm, u, supports, onClose }: { vm: Vm; u: Unit; supports?: string; onClose: () => void }) {
  const t = useT();
  const { slug } = useApp();
  const { run } = useWrite();
  const [v, setV] = useState({ name: "", supports: supports ?? "", krName: "", start: "0", target: "100" });
  const all = allObjectives(vm);
  const save = async () => {
    const sup = v.supports && v.supports !== "rtb" ? v.supports : null;
    const target = sup ? all.find((o) => o.id === sup) : null;
    const r = await run(() => addDeptObjective(slug, u.id, { name: v.name, supportsId: sup, pillarId: target ? pillarOf(target, all) : null, krName: v.krName, start: Number(v.start), target: Number(v.target), ownerId: u.leadId }));
    if (r.ok) onClose();
  };
  return (
    <Modal open onOpenChange={(o) => !o && onClose()} title={t("ostr.addTitle", { unit: u.name })} actions={<><Button onClick={onClose}>{t("common.cancel")}</Button><Button variant="primary" onClick={save}>{t("common.save")}</Button></>}>
      <Field label={t("ostr.objective")}><TextInput autoFocus value={v.name} onChange={(e) => setV({ ...v, name: e.target.value })} /></Field>
      <Field label={t("ostr.supports")}><Select options={supportOptions(vm, u, t)} placeholder={t("ostr.notLinked")} value={v.supports} onChange={(x) => setV({ ...v, supports: x })} /></Field>
      <div className="grid grid-cols-[1fr_90px_90px] gap-3">
        <Field label={t("ostr.firstKr")}><TextInput value={v.krName} onChange={(e) => setV({ ...v, krName: e.target.value })} /></Field>
        <Field label={t("ostr.from")}><TextInput type="number" value={v.start} onChange={(e) => setV({ ...v, start: e.target.value })} /></Field>
        <Field label={t("ostr.to")}><TextInput type="number" value={v.target} onChange={(e) => setV({ ...v, target: e.target.value })} /></Field>
      </div>
    </Modal>
  );
}

/** Lifecycle buttons for a unit strategy: start, send for review, approve / return (approver), withdraw. */
export function LifecycleButtons({ vm, u }: { vm: Vm; u: Unit }) {
  const t = useT();
  const { slug } = useApp();
  const { run } = useWrite();
  const mine = canEdit(vm, u.id), approver = vm.isAdmin || u.approverId === vm.me;
  const go = (a: "send" | "approve" | "return" | "withdraw" | "propose") => run(() => strategyLifecycle(slug, u.id, a));
  return (
    <span className="flex gap-2">
      {u.state === "not_started" && mine && <Button variant="primary" onClick={() => go("propose")}>{t("ostr.start")}</Button>}
      {u.state === "draft" && mine && <Button variant="primary" onClick={() => go("send")}>{t("ostr.send")}</Button>}
      {u.state === "in_review" && approver && <><Button onClick={() => go("return")}>{t("ostr.return")}</Button><Button variant="primary" onClick={() => go("approve")}>{t("ostr.approve")}</Button></>}
      {u.state === "in_review" && mine && !approver && <Button onClick={() => go("withdraw")}>{t("ostr.withdraw")}</Button>}
    </span>
  );
}
