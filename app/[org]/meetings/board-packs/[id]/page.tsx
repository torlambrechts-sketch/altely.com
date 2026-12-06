import { notFound } from "next/navigation";
import { PackView } from "@/components/betelos";
import { getCtx } from "@/lib/db/context";
import { pageInfo } from "@/lib/db/views";
import { fill } from "@/lib/domain/format";
import { packVM } from "@/lib/db/governance";

export default async function Page({ params }: { params: Promise<{ org: string; id: string }> }) {
  const { org, id } = await params;
  const ctx = await getCtx(org);
  const t = (k: string, v?: Record<string, string | number>) => fill(ctx.t[k] ?? k, v);
  const info = await pageInfo(ctx, "meetings/board-packs", {});
  const vm = await packVM(ctx, id);
  if (!vm) notFound();
  return <PackView vm={vm} company={ctx.org.name} kicker={`${info.module?.label ?? ""} · ${t("gov.pack")}`} help={info.page?.help} helpLabel={t("app.help")} />;
}
