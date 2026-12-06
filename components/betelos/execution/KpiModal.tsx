"use client";
import { Modal } from "../Modal";
import { Button } from "../Button";
import { StatusPill } from "../StatusPill";
import { ProgressBar } from "../ProgressBar";
import { PersonAvatar } from "../PersonAvatar";
import { useT } from "../Strings";
import type { Status } from "@/lib/domain/enums";

type Person = { name: string; initials: string; color: string };
export type KpiDetail = { name: string; ownerId: string | null; status: Status; value: number; target: number; unitLabel: string; attainment: number; frequency: string; drives: string; updated: string };

/** One KPI: status, value against target, owner, cadence and what it drives (read-only). */
export function KpiModal({ kpi, people, onClose }: { kpi: KpiDetail; people: Record<string, Person>; onClose: () => void }) {
  const t = useT();
  const fmt = (v: number) => `${v.toLocaleString("en-GB")}${kpi.unitLabel === "%" ? " %" : kpi.unitLabel ? ` ${kpi.unitLabel}` : ""}`;
  const p = kpi.ownerId ? people[kpi.ownerId] : null;
  return (
    <Modal open onOpenChange={(o) => !o && onClose()} title={kpi.name} actions={<Button onClick={onClose}>{t("common.close")}</Button>}>
      <div className="flex items-center gap-3"><StatusPill status={kpi.status} dot label={t(`status.${kpi.status}`)} /><ProgressBar value={kpi.attainment} status={kpi.status} width={140} label={kpi.name} /><b className="text-ink">{fmt(kpi.value)}</b><span>/ {fmt(kpi.target)}</span></div>
      <dl className="m-0 grid grid-cols-[140px_1fr] gap-y-2 text-[15px]">
        <dt className="text-mut">{t("plan.col.owner")}</dt><dd className="m-0 flex items-center gap-2">{p ? <><PersonAvatar initials={p.initials} color={p.color} size={22} />{p.name}</> : "—"}</dd>
        <dt className="text-mut">{t("kpi.frequency")}</dt><dd className="m-0">{kpi.frequency || "—"}</dd>
        <dt className="text-mut">{t("kpi.drives")}</dt><dd className="m-0">{kpi.drives || "—"}</dd>
        <dt className="text-mut">{t("kpi.updated")}</dt><dd className="m-0">{new Date(kpi.updated).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}</dd>
      </dl>
    </Modal>
  );
}
