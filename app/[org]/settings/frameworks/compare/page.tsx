import Link from "next/link";
import { PageHeader } from "@/components/betelos";
import { Button } from "@/components/betelos/Button";
import { CompareFrameworks, FrameworkLineup } from "@/components/betelos/frameworks/CompareFrameworks";
import { getCtx } from "@/lib/db/context";
import { pageInfo } from "@/lib/db/views";
import { frameworksVM } from "@/lib/db/map";
import { fill } from "@/lib/domain/format";
import { BASE_KEY, COMPARE_VIEWS, type CompareView } from "@/lib/domain/frameworks";

/** Settings › Frameworks › Compare (mockups FW00, FWC7 wheel, FWC3 rhythm, FWC4 data flow). ?view=table|wheel|rhythm|flow */
export default async function CompareFrameworksPage({ params, searchParams }: { params: Promise<{ org: string }>; searchParams: Promise<{ view?: string }> }) {
  const [{ org }, { view: v }] = await Promise.all([params, searchParams]);
  const ctx = await getCtx(org);
  const t = (k: string, vars?: Record<string, string | number>) => fill(ctx.t[k] ?? k, vars);
  const [d, info] = await Promise.all([frameworksVM(ctx), pageInfo(ctx, "settings/frameworks", {})]);
  const base = d.packs.find((p) => p.key === BASE_KEY) ?? d.packs[0]!;
  const view: CompareView = (COMPARE_VIEWS as readonly string[]).includes(v ?? "") ? (v as CompareView) : "table";
  return (
    <>
      <PageHeader
        kicker={`${info.module?.label ?? ""} · ${info.page?.label ?? ""}`} title={t("fwc.title")} help={info.page?.help} helpLabel={t("app.help")}
        actions={<Link href={`/${org}/settings/frameworks`}><Button>{t("fwc.back")}</Button></Link>}
        overview={{ boxKey: "fw-lineup", label: t("fwc.lineup"), summary: t("fwc.lineupSummary", { n: d.packs.length }), children: <FrameworkLineup packs={d.packs} base={base} org={d.orgName} /> }}
      />
      <CompareFrameworks packs={d.packs} base={base} counts={d.counts} org={d.orgName} view={view} />
    </>
  );
}
