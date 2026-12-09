import { notFound } from "next/navigation";
import { PageHeader, ContentBox, EmptyState } from "@/components/betelos";
import { getCtx } from "@/lib/db/context";
import { pageInfo } from "@/lib/db/views";

/** Pages from nav_items that a later wave builds: same wireframe, empty box. */
export default async function Later({ params }: { params: Promise<{ org: string; rest: string[] }> }) {
  const { org, rest } = await params;
  const ctx = await getCtx(org);
  const info = await pageInfo(ctx, rest.join("/"), {});
  if (!info.page && info.item?.kind !== "page") notFound();
  const page = info.page ?? info.item!;
  return (
    <>
      <PageHeader kicker={`${info.module?.label ?? ""} · ${page.label}`} title={page.label} help={page.help} helpLabel={ctx.t["app.help"] ?? ""} />
      <ContentBox boxKey={`later-${page.key}`} title={page.label}>
        <EmptyState title={ctx.t["app.notBuilt"] ?? ""} sub={ctx.t["app.notBuiltSub"]} />
      </ContentBox>
    </>
  );
}
