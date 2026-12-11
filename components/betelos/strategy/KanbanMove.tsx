"use client";
import { useState } from "react";
import { useApp, useT } from "../Strings";
import { useWrite } from "../useWrite";
import { Modal } from "../Modal";
import { Button } from "../Button";
import { moveObjectiveUnit } from "@/lib/db/okrEditActions";
import type { ObjectiveRow } from "../home/types";

/** F2: Kanban by team: confirm before an objective moves to another team; cancelling changes nothing. */
export function ConfirmMove({ obj, unitId, unitName, onClose }: { obj: ObjectiveRow; unitId: string; unitName: string; onClose: () => void }) {
  const t = useT();
  const { slug } = useApp();
  const { run } = useWrite();
  const [error, setError] = useState<string | null>(null);
  const go = async () => { const r = await run(() => moveObjectiveUnit(slug, obj.id, unitId)); if (r.ok) onClose(); else setError(r.message); };
  return (
    <Modal open onOpenChange={(o) => !o && onClose()} title={t("kanban.moveTitle", { title: obj.title, to: unitName })}>
      <div className="flex flex-col gap-4" data-move-confirm>
        <p className="m-0 text-sm text-fg-2">{t("kanban.moveSub")}</p>
        {error && <p role="alert" className="m-0 text-sm text-danger-fg">{error}</p>}
        <div className="flex justify-end gap-2"><Button onClick={onClose}>{t("common.cancel")}</Button><Button variant="primary" onClick={go}>{t("kanban.moveSave")}</Button></div>
      </div>
    </Modal>
  );
}
