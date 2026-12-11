"use client";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { PersonAvatar } from "./PersonAvatar";
import { useApp, useT } from "./Strings";
import { heartbeat, type Here } from "@/lib/db/presenceActions";
import { HEARTBEAT_MS } from "@/lib/domain/presence";

/** Heartbeat every 2 seconds while `target` is open and the tab is visible; returns who else is here (AC19).
 *  Live co-editing: when the item's version moves (anyone saved), the page refreshes; open forms keep what is typed. */
export function usePresence(target: string | null): Here {
  const { slug } = useApp();
  const router = useRouter();
  const [here, setHere] = useState<Here>({ people: [], timer: null, version: "" });
  const seen = useRef("");
  useEffect(() => {
    if (!target) return;
    let live = true;
    seen.current = "";
    const beat = () => {
      if (document.visibilityState !== "visible") return;
      heartbeat(slug, target).then((h) => {
        if (!live) return;
        if (seen.current && h.version && h.version !== seen.current) router.refresh();
        if (h.version) seen.current = h.version;
        setHere(h);
      }).catch(() => {});
    };
    beat();
    const id = setInterval(beat, HEARTBEAT_MS);
    return () => {
      live = false; clearInterval(id);
      // A beacon, not the server action: see app/api/presence/leave.
      navigator.sendBeacon("/api/presence/leave", new Blob([JSON.stringify({ slug, target })], { type: "application/json" }));
    };
  }, [slug, target, router]);
  return here;
}

/** "Also here" avatars for an item someone else has open too. */
export function PresenceBar({ target, here }: { target: string; /** Pass the heartbeat when the caller already runs one. */ here?: Here }) {
  const t = useT();
  const own = usePresence(here ? null : target);
  const { people } = here ?? own;
  if (!people.length) return null;
  return (
    <span className="flex items-center gap-2 text-xs text-fg-muted" data-presence aria-label={t("presence.label", { names: people.map((p) => p.name).join(", ") })}>
      <span className="flex -space-x-2">{people.slice(0, 5).map((p) => <PersonAvatar key={p.id} initials={p.initials} color={p.color} size={24} />)}</span>
      {t("presence.here", { names: people.map((p) => p.name).join(", ") })}
    </span>
  );
}
