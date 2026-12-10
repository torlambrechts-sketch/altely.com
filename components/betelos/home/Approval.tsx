"use client";
import { useState } from "react";
import { useApp, useT } from "../Strings";
import { useWrite } from "../useWrite";
import { Button } from "../Button";
import { Modal } from "../Modal";
import { Field, TextArea } from "../Field";
import { StatusPill } from "../StatusPill";
import { sendToReview, approveObjective, requestChanges, askPeerFeedback } from "@/lib/db/approvalActions";
import type { ObjectiveRow } from "./types";

const PILL = { draft: "not_started", in_review: "at_risk", approved: "active", published: "completed" } as const;

/** An objective's approval state (F9) as a pill. */
export function ApprovalPill({ state }: { state: NonNullable<ObjectiveRow["approval"]> }) {
  const t = useT();
  return <span data-approval-state={state}><StatusPill status={PILL[state]} label={t(`approval.state.${state}`)} /></span>;
}

/** The approval field: state, the reviewer's note, and why it cannot be sent to review yet (AC2). */
export function ApprovalField({ obj }: { obj: ObjectiveRow }) {
  const t = useT();
  if (!obj.approval) return null;
  return (
    <span className="flex flex-col gap-1">
      <span><ApprovalPill state={obj.approval} /></span>
      {obj.peerFeedback && obj.approval === "draft" && <span data-peer-feedback><StatusPill status="active" label={t("peer.pill")} /></span>}
      {obj.reviewNote && <span className="text-xs text-fg-2" data-review-note>{t("approval.note", { note: obj.reviewNote })}</span>}
      {obj.canSubmit && !!obj.blockers?.length && <span id={`block-${obj.id}`} className="flex flex-col text-xs text-danger-fg" data-approval-blockers>
        {obj.blockers.map((b) => <span key={b}>{t(`approval.block.${b}`)}</span>)}
      </span>}
    </span>
  );
}

/** Drawer buttons: Send to review (owner side) or Request changes / Approve (reviewer side). */
export function ApprovalActions({ obj }: { obj: ObjectiveRow }) {
  const t = useT();
  const { slug } = useApp();
  const { run } = useWrite();
  const [ask, setAsk] = useState(false);
  const [note, setNote] = useState("");
  const blocked = !!obj.blockers?.length;
  return <>
    {obj.canSubmit && <Button onClick={() => run(() => askPeerFeedback(slug, obj.id, !obj.peerFeedback))}>{t(obj.peerFeedback ? "peer.stop" : "peer.ask")}</Button>}
    {obj.canSubmit && <Button variant="primary" disabled={blocked} aria-describedby={blocked ? `block-${obj.id}` : undefined} onClick={() => run(() => sendToReview(slug, obj.id))}>{t("approval.send")}</Button>}
    {obj.canReview && <>
      <Button onClick={() => setAsk(true)}>{t("approval.requestChanges")}</Button>
      <Button variant="primary" onClick={() => run(() => approveObjective(slug, obj.id))}>{t("approval.approve")}</Button>
    </>}
    {ask && <Modal open onOpenChange={setAsk} title={t("approval.requestChanges")}>
      <form className="flex flex-col gap-4" onSubmit={async (e) => { e.preventDefault(); const r = await run(() => requestChanges(slug, obj.id, note)); if (r.ok) setAsk(false); }}>
        <Field label={t("approval.whatToChange")}><TextArea value={note} onChange={(e) => setNote(e.target.value)} required maxLength={1000} /></Field>
        <div className="flex justify-end gap-2"><Button type="button" onClick={() => setAsk(false)}>{t("common.cancel")}</Button><Button type="submit" variant="primary">{t("approval.sendBack")}</Button></div>
      </form>
    </Modal>}
  </>;
}
