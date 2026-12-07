"use client";
import Link from "next/link";
import { ContentBox } from "../ContentBox";
import { Button } from "../Button";
import { CardGrid } from "../CardGrid";
import { DataTable, type Column } from "../DataTable";
import { TypeChip } from "../TypeChip";
import { useApp, useT } from "../Strings";
import { useWrite } from "../useWrite";
import { applyFramework } from "@/lib/db/strategyActions";
import { ALL_LEVELS, LEVELS, isHidden, isRenamed, name, type FwPack, type LevelCounts, type LevelOrKpi } from "@/lib/domain/frameworks";

const TYPE: Record<LevelOrKpi, "ambition" | "pillar" | "objective" | "key_result" | "initiative" | "kpi"> = { ambition: "ambition", pillar: "pillar", obj: "objective", kr: "key_result", ini: "initiative", task: "ambition", kpi: "kpi" };
const href = (slug: string, key: string) => `/${slug}/settings/frameworks?preview=${key}`;

/** Heading actions: Compare frameworks, and Apply when previewing another framework (mockups FW01–FW06). */
export function FrameworkActions({ preview, current, canEdit }: { preview: FwPack; current: string; canEdit: boolean }) {
  const t = useT();
  const { slug } = useApp();
  const { run } = useWrite();
  return (
    <>
      <Link href={`/${slug}/settings/frameworks/compare`}><Button>{t("fw.compare")}</Button></Link>
      {preview.key !== current && canEdit && <Button variant="primary" onClick={() => run(() => applyFramework(slug, preview.key))}>{t("fw.apply", { name: preview.name })}</Button>}
    </>
  );
}

/** Settings › Frameworks: pick a framework to preview (six cards), then its names and levels. The overview above shows how it connects. */
export function FrameworksView({ packs, current, preview, counts }: { packs: FwPack[]; current: string; preview: FwPack; counts: LevelCounts }) {
  const t = useT();
  const { slug } = useApp();
  const base = packs.find((p) => p.key === "betelos") ?? packs[0]!;
  type Row = { l: LevelOrKpi };
  const cols: Column<Row>[] = [
    { key: "base", header: base.name, width: "200px", cell: (r) => <TypeChip type={TYPE[r.l]} label={name(base, r.l)} /> },
    { key: "name", header: preview.name, cell: (r) => isHidden(preview, r.l)
      ? <span className="text-mut"><s>{name(preview, r.l)}</s> · {t("fwc.hiddenTags")}</span>
      : <span className="flex items-center gap-2"><b>{name(preview, r.l)}</b>{isRenamed(preview, base, r.l) && <span className="rounded px-1.5 text-[12px] font-bold" style={{ background: "var(--fw-renamed-bg)", color: "var(--st-risk-tx)" }}>{t("fw.renamed")}</span>}</span> },
    { key: "n", header: "", width: "120px", align: "right", cell: (r) => <span className="text-mut">{t("fw.items", { n: counts[r.l] })}</span> },
  ];
  return (
    <>
      <CardGrid
        label={t("fw.box")} cols={6} cards={packs} cardKey={(p) => p.key} dataAttr={(p) => p.key} selected={(p) => p.key === preview.key}
        renderCard={(p) => (
          <Link href={href(slug, p.key)} className="flex min-w-0 flex-col gap-1.5 outline-none" aria-current={p.key === preview.key ? "true" : undefined}>
            <span className="flex items-center gap-1.5"><b className="text-[15px] leading-tight text-ink">{p.name}</b>
              {p.key === current ? <span className="ml-auto rounded-full bg-navy px-2 text-[11.5px] font-bold text-white">{t("fw.active")}</span>
                : p.key === preview.key && <span className="ml-auto rounded-full bg-sel px-2 text-[11.5px] font-bold text-navy">{t("fw.previewing")}</span>}</span>
            <span className="truncate text-[12.5px] text-mut">{p.tag}</span>
            <span className="line-clamp-2 text-[12px] leading-snug text-t2">{LEVELS.filter((l) => !isHidden(p, l)).map((l) => name(p, l)).join(" › ")}</span>
          </Link>
        )}
      />
      <div className="h-4" />
      <ContentBox boxKey="fw-names" title={t("fw.names")} sub={t("fw.namesSub", { name: preview.name })}>
        <DataTable label={t("fw.names")} columns={cols} rows={ALL_LEVELS.map((l) => ({ l }))} rowKey={(r) => r.l} />
      </ContentBox>
    </>
  );
}
