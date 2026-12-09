import { ListPage, Catalogue } from "@/components/betelos";
import { getCtx } from "@/lib/db/context";

/** The living UI catalogue (not in the navigation). */
export default async function UiCatalogue({ params }: { params: Promise<{ org: string }> }) {
  const { org } = await params;
  const ctx = await getCtx(org);
  return (
    <ListPage kicker={ctx.t["dev.kicker"]!} title={ctx.t["dev.title"]!} help={ctx.t["dev.help"]} helpLabel={ctx.t["app.help"]!}>
      <Catalogue />
    </ListPage>
  );
}
