"use client";
import { useState } from "react";
import { toPng } from "html-to-image";
import { Button } from "./Button";
import { Modal } from "./Modal";
import { useT } from "./Strings";

export type LegendItem = { label: string; /** A colour token, e.g. "--st-on-dot". */ color: string };
/** The status legend most OKR pictures need. */
export const STATUS_LEGEND = (t: (k: string) => string): LegendItem[] =>
  [["on_track", "on"], ["at_risk", "risk"], ["off_track", "off"], ["done", "done"], ["none", "ns"]].map(([k, c]) => ({ label: t(`okr.status.${k}`), color: `--st-${c}-dot` }));

const css = (name: string) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();

/** Draws the legend as a row under the picture. */
async function addLegend(url: string, legend: LegendItem[], ratio: number): Promise<string> {
  const img = new Image(); img.src = url; await img.decode();
  const pad = 16 * ratio, row = 24 * ratio;
  const c = document.createElement("canvas"); c.width = img.width; c.height = img.height + pad * 2 + row;
  const g = c.getContext("2d")!;
  g.fillStyle = css("--surface") || "white"; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0);
  g.font = `${14 * ratio}px ${getComputedStyle(document.body).fontFamily}`; g.textBaseline = "middle";
  let x = pad; const y = img.height + pad + row / 2;
  for (const l of legend) {
    g.fillStyle = css(l.color) || "gray"; g.beginPath(); g.arc(x + 6 * ratio, y, 6 * ratio, 0, Math.PI * 2); g.fill();
    x += 18 * ratio; g.fillStyle = css("--fg") || "black"; g.fillText(l.label, x, y); x += g.measureText(l.label).width + 24 * ratio;
  }
  return c.toDataURL("image/png");
}

/**
 * F5: save an element (a map, a tree, a chart) as a PNG image, e.g. for a board pack. `target` finds the element when clicked.
 * Controls marked `data-no-export` (e.g. the minimap) are left out.
 * With `visible` (the scrolled or zoomed viewport), the person picks the whole picture or only the visible area; with `legend`, whether to add it.
 */
export function ExportImageButton({ target, visible, legend, filename }: { target: () => HTMLElement | null; visible?: () => HTMLElement | null; legend?: LegendItem[]; filename: string }) {
  const t = useT();
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState(false);
  const [area, setArea] = useState<"all" | "visible">("all");
  const [withLegend, setWithLegend] = useState(true);
  const save = async () => {
    const part = area === "visible" && visible;
    const el = part ? visible() : target();
    if (!el) return;
    setBusy(true);
    try {
      const ratio = 2;
      const bg = css("--page") || undefined;
      let url = part ? await toPng(el, { pixelRatio: ratio, backgroundColor: bg, width: el.clientWidth, height: el.clientHeight, filter: (n) => !(n instanceof Element && n.hasAttribute("data-no-export")) })
        : await toPng(el, { pixelRatio: ratio, backgroundColor: bg, width: el.scrollWidth, height: el.scrollHeight, style: { transform: "none", left: "0", top: "0" } });
      if (legend?.length && withLegend) url = await addLegend(url, legend, ratio);
      const a = document.createElement("a");
      a.href = url; a.download = `${filename}.png`; a.click();
      setOpen(false);
    } finally { setBusy(false); }
  };
  if (!visible && !legend?.length) return <Button onClick={save} disabled={busy} data-export-image>{t(busy ? "export.imageBusy" : "export.image")}</Button>;
  return <>
    <Button onClick={() => setOpen(true)} data-export-image>{t("export.image")}</Button>
    {open && <Modal open onOpenChange={setOpen} title={t("export.imageTitle")}
      actions={<><Button onClick={() => setOpen(false)}>{t("common.cancel")}</Button><Button variant="primary" onClick={save} disabled={busy}>{t(busy ? "export.imageBusy" : "export.imageSave")}</Button></>}>
      <div className="flex flex-col gap-4 text-sm text-fg-2" data-export-options>
        {visible && <fieldset className="m-0 flex flex-col gap-2 border-0 p-0">
          <legend className="mb-2 font-semibold text-fg">{t("export.area")}</legend>
          <label className="flex items-center gap-2"><input type="radio" name="export-area" checked={area === "all"} onChange={() => setArea("all")} />{t("export.areaAll")}</label>
          <label className="flex items-center gap-2"><input type="radio" name="export-area" checked={area === "visible"} onChange={() => setArea("visible")} />{t("export.areaVisible")}</label>
        </fieldset>}
        {!!legend?.length && <label className="flex items-center gap-2"><input type="checkbox" checked={withLegend} onChange={(e) => setWithLegend(e.target.checked)} />{t("export.legend")}</label>}
      </div>
    </Modal>}
  </>;
}
