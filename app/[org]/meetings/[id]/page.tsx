import { notFound } from "next/navigation";
import { PageHeader, RunMeeting } from "@/components/betelos";
import { getCtx } from "@/lib/db/context";
import { pageInfo } from "@/lib/db/views";
import { meetingVM } from "@/lib/db/meetings";
import { fill } from "@/lib/domain/format";

export default async function Page({ params }: { params: Promise<{ org: string; id: string }> }) {
  const { org, id } = await params;
  const ctx = await getCtx(org);
  const t = (k: string, v?: Record<string, string | number>) => fill(ctx.t[k] ?? k, v);
  const [d, info] = await Promise.all([meetingVM(ctx, id), pageInfo(ctx, "meetings", {})]);
  if (!d) notFound();
  return (
    <>
      <PageHeader kicker={`${info.module?.label ?? ""} · ${d.template?.name ?? ""}`} title={d.meeting.name} help={d.template?.purpose} helpLabel={t("app.help")} />
      <RunMeeting d={d} />
    </>
  );
}
