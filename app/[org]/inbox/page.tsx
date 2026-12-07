import { PageHeader, InboxView, InboxOverview, OverviewControls } from "@/components/betelos";
import { getCtx } from "@/lib/db/context";
import { pageInfo } from "@/lib/db/views";
import { fill } from "@/lib/domain/format";
import { inboxVM } from "@/lib/db/inbox";

export default async function Inbox({ params }: { params: Promise<{ org: string }> }) {
  const { org } = await params;
  const ctx = await getCtx(org);
  const t = (k: string, v?: Record<string, string | number>) => fill(ctx.t[k] ?? k, v);
  const [vm, info] = await Promise.all([inboxVM(ctx), pageInfo(ctx, "inbox", {})]);
  const unread = vm.entries.filter((e) => e.unread).length;
  return (
    <>
      <PageHeader kicker={`${info.module?.label ?? ""} · ${info.page?.label ?? ""}`} title={info.page?.label ?? ""} help={info.page?.help} helpLabel={t("app.help")}
        actions={<OverviewControls boxKey="ibov" more={false} summary={t("ib.summary", { u: unread, n: vm.entries.length })} />} />
      <InboxOverview vm={vm} />
      <InboxView vm={vm} />
    </>
  );
}
