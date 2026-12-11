"use client";
import { useState } from "react";
import { Button } from "../Button";
import { ContentBox } from "../ContentBox";
import { Field, Select, TextInput } from "../Field";
import { useWrite } from "../useWrite";
import { useApp, useT } from "../Strings";
import { saveLimits } from "@/lib/db/cycleActions";
import { TARGET_APPROVALS, type Limits, type TargetApproval } from "@/lib/domain/limits";
import { REVIEWER_SETTINGS, REVIEW_RULES, type ReviewerSetting, type ReviewRule } from "@/lib/domain/approval";

/** Settings › OKRs › Limits and approvals (P13): soft limits that warn, an optional hard cap, and which target changes need approval. */
export function LimitsSettings({ limits, canEdit }: { limits: Limits; canEdit: boolean }) {
  const t = useT();
  const { slug } = useApp();
  const { run } = useWrite();
  const [o, setO] = useState(String(limits.objectives)); const [k, setK] = useState(String(limits.krsMax));
  const [cap, setCap] = useState(limits.hardCap == null ? "" : String(limits.hardCap));
  const [a, setA] = useState<TargetApproval>(limits.targetApproval);
  const [tags, setTags] = useState(limits.tags.join(", "));
  const [hours, setHours] = useState(String(limits.okrHours));
  const [rev, setRev] = useState<ReviewerSetting>(limits.reviewer);
  const [rule, setRule] = useState<ReviewRule>(limits.reviewRule);
  const [error, setError] = useState("");
  const save = async () => { const x = await run(() => saveLimits(slug, { objectives: Number(o), krsMax: Number(k), hardCap: cap.trim() === "" ? null : Number(cap), targetApproval: a, tags: [...new Set(tags.split(",").map((x) => x.trim()).filter(Boolean))], okrHours: Number(hours), reviewer: rev, reviewRule: rule })); setError(x.ok ? "" : x.message); };
  return (
    <ContentBox boxKey="settings.okrs.limits" title={t("limits.box")} sub={t("limits.sub")}>
      <div className="flex flex-col gap-4" data-limits-form>
        <div className="grid grid-cols-2 gap-4">
          <Field label={t("limits.objectives")}><TextInput type="number" min={1} max={10} value={o} disabled={!canEdit} onChange={(e) => setO(e.target.value)} /></Field>
          <Field label={t("limits.krsMax")}><TextInput type="number" min={2} max={10} value={k} disabled={!canEdit} onChange={(e) => setK(e.target.value)} /></Field>
          <Field label={t("limits.hardCap")}><TextInput type="number" min={1} max={20} placeholder={t("limits.noCap")} value={cap} disabled={!canEdit} onChange={(e) => setCap(e.target.value)} /></Field>
          <Field label={t("limits.okrHours")}><TextInput type="number" min={1} max={40} value={hours} disabled={!canEdit} onChange={(e) => setHours(e.target.value)} /></Field>
          <Field label={t("limits.reviewer")}><Select value={rev} disabled={!canEdit} onChange={(v) => setRev(v as ReviewerSetting)} options={REVIEWER_SETTINGS.map((x) => ({ value: x, label: t(`limits.reviewer.${x}`) }))} /></Field>
          <Field label={t("limits.reviewRule")}><Select value={rule} disabled={!canEdit} onChange={(v) => setRule(v as ReviewRule)} options={REVIEW_RULES.map((x) => ({ value: x, label: t(`limits.reviewRule.${x}`) }))} /></Field>
          <Field label={t("limits.approval")}><Select value={a} disabled={!canEdit} onChange={(v) => setA(v as TargetApproval)} options={TARGET_APPROVALS.map((x) => ({ value: x, label: t(`limits.approval.${x}`) }))} /></Field>
        </div>
        <Field label={t("limits.tags")}><TextInput maxLength={600} placeholder={t("limits.tagsFree")} value={tags} disabled={!canEdit} onChange={(e) => setTags(e.target.value)} /></Field>
        <p className="m-0 text-sm text-fg-2">{t("limits.help")}</p>
        {error && <p role="alert" className="m-0 text-sm text-danger-fg">{error}</p>}
        {canEdit && <span><Button variant="primary" onClick={save}>{t("common.save")}</Button></span>}
      </div>
    </ContentBox>
  );
}
