"use client";
import { useState } from "react";
import { useApp, useT } from "../Strings";
import { useWrite } from "../useWrite";
import { Button } from "../Button";
import { Modal } from "../Modal";
import { Field, TextArea, TextInput } from "../Field";
import { StatusPill } from "../StatusPill";
import { ContentBox } from "../ContentBox";
import { EmptyState } from "../EmptyState";
import { useItemProps } from "../drawer/useItem";
import { requestTargetChange, decideChange } from "@/lib/db/changeActions";
import type { KrRow } from "./types";

const PILL = { pending: "at_risk", approved: "completed", rejected: "not_started" } as const;

/** "Change target": a new target and a reason; committed OKRs wait for the approver (F10, AC12). */
export function ChangeTargetButton({ kr }: { kr: KrRow }) {
  const t = useT();
  const { slug } = useApp();
  const { run } = useWrite();
  const [open, setOpen] = useState(false);
  const [target, setTarget] = useState("");
  const [reason, setReason] = useState("");
  const [from, setFrom] = useState("");
  if (!kr.canRequestChange || kr.pendingChange) return null;
  return <>
    <Button onClick={() => { setTarget(""); setReason(""); setFrom(new Date().toISOString().slice(0, 10)); setOpen(true); }}>{t("change.button")}</Button>
    {open && <Modal open onOpenChange={setOpen} title={t("change.title")}>
      <form className="flex flex-col gap-4" onSubmit={async (e) => { e.preventDefault(); const r = await run(() => requestTargetChange(slug, kr.id, { target: Number(target.replace(",", ".")), reason, effectiveOn: from || null })); if (r.ok) setOpen(false); }}>
        <p className="m-0 text-sm text-fg-2">{t("change.help", { target: kr.targetText ?? kr.trend?.targetText ?? "—" })}</p>
        <Field label={t("change.newTarget")}><TextInput inputMode="decimal" required value={target} onChange={(e) => setTarget(e.target.value)} /></Field>
        <Field label={t("change.effective")}><TextInput type="date" value={from} onChange={(e) => setFrom(e.target.value)} /></Field>
        <Field label={t("change.reason")}><TextArea required maxLength={500} value={reason} onChange={(e) => setReason(e.target.value)} /></Field>
        <div className="flex justify-end gap-2"><Button type="button" onClick={() => setOpen(false)}>{t("common.cancel")}</Button><Button type="submit" variant="primary">{t("change.send")}</Button></div>
      </form>
    </Modal>}
  </>;
}

/** Target change requests on a key result, newest first; the approver decides pending ones here. */
export function ChangeList({ kr }: { kr: KrRow }) {
  const t = useT();
  const { slug } = useApp();
  const { run } = useWrite();
  if (!kr.changes?.length) return null;
  return (
    <section className="flex flex-col gap-2" data-changes>
      <h3 className="m-0 text-base font-bold text-fg">{t("change.box")}</h3>
      <ul className="m-0 flex list-none flex-col gap-3 p-0">
        {kr.changes.map((c) => (
          <li key={c.id} className="flex flex-col gap-1 rounded-box border border-line-subtle p-3" data-change={c.status}>
            <span className="flex items-center gap-2 text-sm"><StatusPill status={PILL[c.status]} label={t(`change.status.${c.status}`)} /><b className="text-fg">{t("change.row", { from: c.beforeText, to: c.afterText })}</b></span>
            <p className="m-0 text-sm text-fg-2">{c.reason}</p>
            <span className="text-xs text-fg-muted">{t("change.by", { name: c.by?.name ?? "—", date: c.atLabel })}</span>
            {c.canDecide && <span className="flex justify-end gap-2">
              <Button onClick={() => run(() => decideChange(slug, c.id, false))}>{t("change.reject")}</Button>
              <Button variant="primary" onClick={() => run(() => decideChange(slug, c.id, true))}>{t("change.approve")}</Button>
            </span>}
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Mid-cycle review (P5): every target change still waiting, with Approve / Decline for those who may decide. Each row opens its key result. */
export function PendingChanges({ krs }: { krs: KrRow[] }) {
  const t = useT();
  const { slug } = useApp();
  const { run } = useWrite();
  const open = useItemProps();
  const rows = krs.flatMap((k) => (k.changes ?? []).filter((c) => c.status === "pending").map((c) => ({ ...c, kr: k })));
  return (
    <ContentBox boxKey="reports.review.changes" title={t("change.pendingBox")} sub={String(rows.length)}>
      {rows.length ? <ul className="m-0 flex list-none flex-col p-0" data-pending-changes>
        {rows.map((c) => (
          <li key={c.id} className="flex items-center gap-4 border-b border-line-subtle py-3 last:border-0" data-pending-change={c.kr.title}>
            <span {...open(`kr:${c.kr.id}`)} role="button" className="flex min-w-0 flex-1 flex-col gap-1 rounded-control px-2 outline-none hover:bg-page focus-visible:ring-2 focus-visible:ring-accent">
              <b className="text-sm text-fg">{c.kr.title}</b>
              <span className="text-sm text-fg-2">{t("change.row", { from: c.beforeText, to: c.afterText })} · {c.reason}</span>
              <span className="text-xs text-fg-muted">{t("change.by", { name: c.by?.name ?? "—", date: c.atLabel })}</span>
            </span>
            {c.canDecide && <span className="flex gap-2">
              <Button onClick={() => run(() => decideChange(slug, c.id, false))}>{t("change.reject")}</Button>
              <Button variant="primary" onClick={() => run(() => decideChange(slug, c.id, true))}>{t("change.approve")}</Button>
            </span>}
          </li>
        ))}
      </ul> : <EmptyState title={t("change.pendingEmpty")} />}
    </ContentBox>
  );
}
