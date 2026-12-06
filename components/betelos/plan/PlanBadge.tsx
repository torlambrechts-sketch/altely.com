"use client";
import { useState } from "react";
import { Button } from "../Button";
import { Modal } from "../Modal";
import { Icon } from "../Icon";
import { useApp, useT } from "../Strings";
import { useWrite } from "../useWrite";
import { discardDraft, publishPlan } from "@/lib/db/strategyActions";

/** Live · vN, or Draft vN+1 with the number of changes, plus Discard draft / Publish. Compares the whole plan. */
export function PlanBadge({ version, canPublish }: { version: { live: number; draft: number | null; changes: number }; canPublish: boolean }) {
  const t = useT();
  const { slug } = useApp();
  const { run } = useWrite();
  const [confirm, setConfirm] = useState(false);
  const draft = version.draft !== null;
  return (
    <div className="flex items-center gap-2">
      <span data-testid="plan-badge" className={`inline-flex h-9 items-center gap-1.5 rounded-btn border px-3 text-[14.5px] font-semibold ${draft ? "border-[var(--st-risk-dot)] bg-[var(--st-risk-bg)] text-[var(--st-risk-tx)]" : "border-ibd bg-white text-navy"}`}>
        <Icon name="history" size={15} />
        {draft ? t("plan.badge.draft", { v: version.draft!, n: version.changes }) : t("plan.badge.live", { v: version.live })}
      </span>
      {draft && canPublish && <>
        <Button variant="ghost" onClick={() => setConfirm(true)}>{t("plan.discard")}</Button>
        <Button variant="primary" onClick={() => run(() => publishPlan(slug))}>{t("plan.publish")}</Button>
      </>}
      {confirm && (
        <Modal open onOpenChange={setConfirm} title={t("plan.discardTitle")}
          actions={<><Button onClick={() => setConfirm(false)}>{t("common.cancel")}</Button><Button variant="danger" onClick={() => { setConfirm(false); run(() => discardDraft(slug)); }}>{t("plan.discard")}</Button></>}>
          <p className="m-0">{t("plan.discardBody", { n: version.changes, v: version.live })}</p>
        </Modal>
      )}
    </div>
  );
}
