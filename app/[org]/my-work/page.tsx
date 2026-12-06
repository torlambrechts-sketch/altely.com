import { PageHeader, MyWorkView } from "@/components/betelos";
import { getCtx } from "@/lib/db/context";
import { pageInfo } from "@/lib/db/views";
import { fill } from "@/lib/domain/format";
import { myWorkVM } from "@/lib/db/people";

export default async function MyWork({ params }: { params: Promise<{ org: string }> }) {
  const { org } = await params;
  const ctx = await getCtx(org);
  const t = (k: string, v?: Record<string, string | number>) => fill(ctx.t[k] ?? k, v);
  const [d, info] = await Promise.all([myWorkVM(ctx), pageInfo(ctx, "my-work", {})]);
  return (
    <>
      <PageHeader kicker={`${info.module?.label ?? ""} · ${info.page?.label ?? ""}`} title={ctx.me.name} help={info.page?.help} helpLabel={t("app.help")} />
      <MyWorkView ribbon={d.ribbon} mentions={d.mentions} people={d.people} />
    </>
  );
}
