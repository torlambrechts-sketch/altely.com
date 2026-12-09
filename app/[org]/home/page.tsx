import { getCtx } from "@/lib/db/context";
import { pageInfo } from "@/lib/db/views";
import { PageHeader, ContentBox, EmptyState } from "@/components/betelos";

/** Home: the product starts here. Features are added one by one. */
export default async function Home({ params }: { params: Promise<{ org: string }> }) {
  const { org } = await params;
  const ctx = await getCtx(org);
  const info = await pageInfo(ctx, "home", {});
  return (
    <>
      <PageHeader kicker={ctx.org.name} title={ctx.t["home.title"]!.replace("{name}", ctx.me.name.split(" ")[0] ?? ctx.me.name)} help={info.page?.help ?? null} helpLabel={ctx.t["app.help"]!} />
      <ContentBox boxKey="home.start" title={ctx.t["home.startTitle"]!}>
        <EmptyState title={ctx.t["home.emptyTitle"]!} sub={ctx.t["home.emptySub"]!} />
      </ContentBox>
    </>
  );
}
