"use client";
import { useEffect, useState } from "react";
import { useApp, useT } from "../Strings";
import { useWrite } from "../useWrite";
import { Button } from "../Button";
import { followState, toggleFollow } from "@/lib/db/reportActions";

/** Follow an objective (F12): it goes into my weekly digest. Pressed while following. */
export function FollowButton({ objectiveId }: { objectiveId: string }) {
  const t = useT();
  const { slug } = useApp();
  const { run } = useWrite();
  const [on, setOn] = useState<boolean | null>(null);
  const load = () => followState(slug, objectiveId).then(setOn);
  useEffect(() => { setOn(null); load(); }, [objectiveId]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { const h = () => { load(); }; window.addEventListener("bt-write", h); return () => window.removeEventListener("bt-write", h); }, [objectiveId]); // eslint-disable-line react-hooks/exhaustive-deps
  if (on === null) return null;
  return <Button variant="ghost" aria-pressed={on} onClick={() => run(() => toggleFollow(slug, objectiveId))}>{t(on ? "follow.objOn" : "follow.obj")}</Button>;
}
