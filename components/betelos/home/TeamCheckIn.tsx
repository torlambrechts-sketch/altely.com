"use client";
import { useState } from "react";
import { useT } from "../Strings";
import { useItem } from "../drawer/useItem";
import { Button } from "../Button";
import { Modal } from "../Modal";
import { ProgressBar } from "../ProgressBar";
import { StatusMark } from "./Okr";
import { teamWalk } from "@/lib/domain/checkins";
import type { KrRow } from "./types";

/**
 * Team check-in mode (F6, P4): for the weekly meeting, the team's key results one at a time, those not checked in
 * this week first: value, status, confidence and the last note. Check in opens the key result to check in.
 */
export function TeamCheckInButton({ krs }: { krs: KrRow[] }) {
  const t = useT();
  const { open: openItem } = useItem();
  const [open, setOpen] = useState(false);
  const [i, setI] = useState(0);
  const list = teamWalk(krs);
  if (!list.length) return null;
  const k = list[Math.min(i, list.length - 1)]!;
  const last = k.history[0];
  return <>
    <Button onClick={() => { setI(0); setOpen(true); }}>{t("teamCheckIn.button")}</Button>
    <Modal open={open} onOpenChange={setOpen} title={t("teamCheckIn.title", { n: Math.min(i, list.length - 1) + 1, of: list.length })}
      actions={<>
        <Button onClick={() => setI((x) => Math.max(0, x - 1))} disabled={i === 0}>{t("teamCheckIn.prev")}</Button>
        <Button onClick={() => { setOpen(false); openItem(`kr:${k.id}`); }}>{t("checkin.open")}</Button>
        {i < list.length - 1 ? <Button variant="primary" onClick={() => setI((x) => x + 1)}>{t("teamCheckIn.next")}</Button>
          : <Button variant="primary" onClick={() => setOpen(false)}>{t("teamCheckIn.done")}</Button>}
      </>}>
      <div className="flex flex-col gap-3" data-team-checkin={k.title}>
        <span className="kicker">{[k.objective, k.owner?.name].filter(Boolean).join(" · ")}</span>
        <h3 className="m-0 flex items-center gap-2 text-lg font-bold text-fg"><StatusMark status={k.status} />{k.title}</h3>
        <ProgressBar value={k.progress} status={k.status ?? "on_track"} width={400} label={t("okr.progressOf", { n: k.progress })} />
        <p className="m-0 text-sm text-fg-2">{k.valueText}{k.confidence != null ? ` · ${t("history.confidence", { n: k.confidence })}` : ""}</p>
        <p className="m-0 text-sm font-semibold" data-checked={k.checkedInThisWeek ? "yes" : "no"}>{t(k.checkedInThisWeek ? "teamCheckIn.done.week" : "teamCheckIn.missing")}</p>
        {last?.note && <blockquote className="m-0 border-l-3 border-line pl-3 text-sm text-fg-2">{last.note}</blockquote>}
      </div>
    </Modal>
  </>;
}
