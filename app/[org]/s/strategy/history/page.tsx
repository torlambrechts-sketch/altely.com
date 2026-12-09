import { PageHeader, ContentBox, HistoryView } from "@/components/betelos";
import { getCtx } from "@/lib/db/context";
import { pageInfo } from "@/lib/db/views";
import { orgHistoryVM } from "@/lib/db/simple";
import type { FoundationSnapshot } from "@/lib/domain/department";
import { fill } from "@/lib/domain/format";

/** Simple app › Strategy › History: every change (foundation, plan, teams) as a timeline, and Compare for foundation versions. */
export default async function Page({ params }: { params: Promise<{ org: string }> }) {
  const { org } = await params;
  const ctx = await getCtx(org);
  const t = (k: string, v?: Record<string, string | number>) => fill(ctx.t[k] ?? k, v);
  const [vm, info] = await Promise.all([orgHistoryVM(ctx), pageInfo(ctx, "s/strategy/history", {})]);
  return (
    <>
      <PageHeader kicker={`${info.module?.label ?? ""} · ${ctx.org.name}`} title={t("sh.title")} help={info.page?.help} helpLabel={t("app.help")} />
      <ContentBox boxKey="s-history" title={t("sh.changes")} sub={t("sh.sub", { n: vm.events.length })}>
        <HistoryView events={vm.events} versions={vm.versions as { value: string; label: string; snapshot: FoundationSnapshot }[]} names={vm.names} />
      </ContentBox>
    </>
  );
}
