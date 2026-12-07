import { PageHeader, FrameworksView } from "@/components/betelos";
import { FrameworkActions } from "@/components/betelos/map/FrameworksView";
import { FrameworkOverview } from "@/components/betelos/frameworks/FrameworkOverview";
import { getCtx } from "@/lib/db/context";
import { pageInfo } from "@/lib/db/views";
import { frameworksVM } from "@/lib/db/map";
import { canEditStrategy } from "@/lib/domain/permissions";
import { fill } from "@/lib/domain/format";
import { BASE_KEY, visibleLevels } from "@/lib/domain/frameworks";

/** Settings › Frameworks (mockups FW01–FW06, small and double size). ?preview=<key> previews a framework; nothing changes until Apply. */
export default async function Frameworks({ params, searchParams }: { params: Promise<{ org: string }>; searchParams: Promise<{ preview?: string }> }) {
  const [{ org }, { preview: pk }] = await Promise.all([params, searchParams]);
  const ctx = await getCtx(org);
  const t = (k: string, v?: Record<string, string | number>) => fill(ctx.t[k] ?? k, v);
  const [d, info] = await Promise.all([frameworksVM(ctx), pageInfo(ctx, "settings/frameworks", {})]);
  const base = d.packs.find((p) => p.key === BASE_KEY) ?? d.packs[0]!;
  const preview = d.packs.find((p) => p.key === pk) ?? d.packs.find((p) => p.key === d.current) ?? base;
  const canEdit = canEditStrategy(ctx.actor);
  return (
    <>
      <PageHeader
        kicker={`${info.module?.label ?? ""} · ${info.page?.label ?? ""}`} title={t("fw.box")} help={info.page?.help} helpLabel={t("app.help")}
        actions={<FrameworkActions preview={preview} current={d.current} canEdit={canEdit} />}
        overview={{
          boxKey: "fw-connects", label: t("fw.ov.label", { name: preview.name }), double: true,
          summary: t("fw.ov.summary", { status: preview.key === d.current ? t("fw.active") : t("fw.previewing"), levels: visibleLevels(preview).length, meetings: preview.rhythm.length }),
          children: <FrameworkOverview p={preview} base={base} current={d.current} counts={d.counts} org={d.orgName} canEdit={canEdit} />,
        }}
      />
      <FrameworksView packs={d.packs} current={d.current} preview={preview} counts={d.counts} />
    </>
  );
}
