import { SimpleHome } from "@/components/betelos/simple/Simple";
import { getCtx } from "@/lib/db/context";
import { pageInfo } from "@/lib/db/views";
import { simpleHomeVM } from "@/lib/db/simple";

/** Simple app › Home (mockup WS01): the first page of the new, simpler Betelos. */
export default async function Page({ params }: { params: Promise<{ org: string }> }) {
  const { org } = await params;
  const ctx = await getCtx(org);
  const [vm, info] = await Promise.all([simpleHomeVM(ctx), pageInfo(ctx, "s/home", {})]);
  return <SimpleHome vm={vm} kicker={ctx.org.name} help={info.page?.help ?? null} />;
}
