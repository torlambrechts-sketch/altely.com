import { PageHeader, GoalsView } from "@/components/betelos";
import { getCtx } from "@/lib/db/context";
import { pageInfo } from "@/lib/db/views";
import { fill } from "@/lib/domain/format";
import { goalsVM } from "@/lib/db/people";

export default async function Goals({ params, searchParams }: { params: Promise<{ org: string }>; searchParams: Promise<{ p?: string }> }) {
  const [{ org }, sp] = await Promise.all([params, searchParams]);
  const ctx = await getCtx(org);
  const t = (k: string, v?: Record<string, string | number>) => fill(ctx.t[k] ?? k, v);
  const [vm, info] = await Promise.all([goalsVM(ctx), pageInfo(ctx, "goals", {})]);
  const person = sp.p && vm.people[sp.p] ? sp.p : ctx.me.id;
  const summary = t("goals.summary", vm.summaries[person] ?? { n: 0, avg: 0, linked: 0, ok: 0, risk: 0 });
  return (
    <>
      <PageHeader kicker={`${info.module?.label ?? ""} · ${info.page?.label ?? ""}`} title={t("goals.title")} help={info.page?.help} helpLabel={t("app.help")}
        actions={<span className="text-[13.5px] text-t2" data-testid="goals-summary">{summary}</span>} />
      <GoalsView vm={vm} person={person} />
    </>
  );
}
