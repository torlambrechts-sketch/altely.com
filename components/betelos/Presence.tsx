"use client";
import { useEffect, useState } from "react";
import { PersonAvatar } from "./PersonAvatar";
import { useApp, useT } from "./Strings";
import { heartbeat, type Here } from "@/lib/db/presenceActions";
import { HEARTBEAT_MS } from "@/lib/domain/presence";

/** Heartbeat every 2 seconds while `target` is open and the tab is visible; returns who else is here (AC19). */
export function usePresence(target: string | null): Here {
  const { slug } = useApp();
  const [here, setHere] = useState<Here>({ people: [], timer: null });
  useEffect(() => {
    if (!target) return;
    let live = true;
    const beat = () => { if (document.visibilityState === "visible") heartbeat(slug, target).then((h) => live && setHere(h)).catch(() => {}); };
    beat();
    const id = setInterval(beat, HEARTBEAT_MS);
    return () => { live = false; clearInterval(id); heartbeat(slug, target, true).catch(() => {}); };
  }, [slug, target]);
  return here;
}

/** "Also here" avatars for an item someone else has open too. */
export function PresenceBar({ target }: { target: string }) {
  const t = useT();
  const { people } = usePresence(target);
  if (!people.length) return null;
  return (
    <span className="flex items-center gap-2 text-xs text-fg-muted" data-presence aria-label={t("presence.label", { names: people.map((p) => p.name).join(", ") })}>
      <span className="flex -space-x-2">{people.slice(0, 5).map((p) => <PersonAvatar key={p.id} initials={p.initials} color={p.color} size={24} />)}</span>
      {t("presence.here", { names: people.map((p) => p.name).join(", ") })}
    </span>
  );
}
