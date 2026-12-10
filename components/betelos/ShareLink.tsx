"use client";
import { useT } from "./Strings";
import { useToast } from "./Toast";
import { Button } from "./Button";

/** "Share": copies the page's link (with its tab, view, period and team) so others open the same view. */
export function ShareLinkButton({ label }: { label?: string }) {
  const t = useT();
  const toast = useToast();
  return <Button data-share-link onClick={async () => { await navigator.clipboard?.writeText(window.location.href).catch(() => {}); toast({ text: t("share.copied") }); }}>{label ?? t("share.link")}</Button>;
}
