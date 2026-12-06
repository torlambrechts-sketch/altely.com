import { PageHeader, TemplatesView } from "@/components/betelos";
import { getCtx } from "@/lib/db/context";
import { pageInfo } from "@/lib/db/views";
import { fill } from "@/lib/domain/format";
import { templatesVM } from "@/lib/db/people";

export default async function Templates({ params }: { params: Promise<{ org: string }> }) {
  const { org } = await params;
  const ctx = await getCtx(org);
  const t = (k: string, v?: Record<string, string | number>) => fill(ctx.t[k] ?? k, v);
  const [rows, info] = await Promise.all([templatesVM(ctx), pageInfo(ctx, "templates", {})]);
  return (
    <>
      <PageHeader kicker={`${info.module?.label ?? ""} · ${info.page?.label ?? ""}`} title={info.page?.label ?? ""} help={info.page?.help} helpLabel={t("app.help")} />
      <TemplatesView rows={rows.map((r) => ({ id: r.id, type: r.type, name: r.name, category: r.category, description: r.description, source: r.source, published: r.published }))} isAdmin={ctx.actor.isAdmin} />
    </>
  );
}
