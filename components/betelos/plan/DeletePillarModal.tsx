"use client";
import { useState } from "react";
import { Modal } from "../Modal";
import { Button } from "../Button";
import { Field, Select, type Option } from "../Field";
import { useApp, useT } from "../Strings";
import { useWrite } from "../useWrite";
import { deletePillar } from "@/lib/db/strategyActions";

/** Deleting a pillar asks where its objectives go. */
export function DeletePillarModal({ pillar, objectiveCount, others, onClose }: { pillar: { id: string; name: string }; objectiveCount: number; others: Option[]; onClose: () => void }) {
  const t = useT();
  const { slug } = useApp();
  const { run } = useWrite();
  const [to, setTo] = useState(others[0]?.value ?? "");
  return (
    <Modal open onOpenChange={(o) => !o && onClose()} title={t("plan.deleteTitle", { name: pillar.name })}
      actions={<><Button onClick={onClose}>{t("common.cancel")}</Button><Button variant="danger" onClick={() => { onClose(); run(() => deletePillar(slug, pillar.id, to || null)); }}>{t("common.delete")}</Button></>}>
      <p className="m-0">{t("plan.movePillarBody", { name: pillar.name, n: objectiveCount })}</p>
      {objectiveCount > 0 && <Field label={t("plan.moveTo")}><Select options={others} value={to} placeholder={t("common.none")} onChange={setTo} /></Field>}
    </Modal>
  );
}
