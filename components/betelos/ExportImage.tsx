"use client";
import { useState } from "react";
import { toPng } from "html-to-image";
import { Button } from "./Button";
import { useT } from "./Strings";

/** F5: save an element (a map, a tree, a chart) as a PNG image, e.g. for a board pack. `target` finds the element when clicked. */
export function ExportImageButton({ target, filename }: { target: () => HTMLElement | null; filename: string }) {
  const t = useT();
  const [busy, setBusy] = useState(false);
  const save = async () => {
    const el = target();
    if (!el) return;
    setBusy(true);
    try {
      const url = await toPng(el, { pixelRatio: 2, backgroundColor: getComputedStyle(document.body).getPropertyValue("--page").trim() || undefined, width: el.scrollWidth, height: el.scrollHeight, style: { transform: "none", left: "0", top: "0" } });
      const a = document.createElement("a");
      a.href = url; a.download = `${filename}.png`; a.click();
    } finally { setBusy(false); }
  };
  return <Button onClick={save} disabled={busy} data-export-image>{t(busy ? "export.imageBusy" : "export.image")}</Button>;
}
