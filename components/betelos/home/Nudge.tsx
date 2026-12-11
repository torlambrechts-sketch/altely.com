"use client";
import { useApp, useT } from "../Strings";
import { useWrite } from "../useWrite";
import { Button } from "../Button";
import { nudgeTeam } from "@/lib/db/nudgeActions";

/** P4 "nudge others": the lead reminds everyone in the team who still has key results due this week (in-app, with Undo). */
export function NudgeButton({ unitId }: { unitId: string }) {
  const t = useT();
  const { slug } = useApp();
  const { run } = useWrite();
  return <Button onClick={() => run(() => nudgeTeam(slug, unitId))} data-nudge>{t("nudge.action")}</Button>;
}
