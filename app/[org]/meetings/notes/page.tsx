import { PageHeader, NotesList } from "@/components/betelos";
import { getCtx } from "@/lib/db/context";
import { pageInfo } from "@/lib/db/views";
import { fill } from "@/lib/domain/format";
import { meetingsList } from "@/lib/db/meetings";

export default async function Page({ params }: { params: Promise<{ org: string }> }) {
  const { org } = await params;
  const ctx = await getCtx(org);
  const t = (k: string, v?: Record<string, string | number>) => fill(ctx.t[k] ?? k, v);
  const info = await pageInfo(ctx, "meetings/notes", {});
  const ms = (await meetingsList(ctx)).filter((m) => m.notes.trim());
  return (
    <>
      <PageHeader kicker={`${info.module?.label ?? ""} · ${info.page?.label ?? ""}`} title={info.page?.label ?? ""} help={info.page?.help} helpLabel={t("app.help")} />
      <NotesList rows={ms.map((m) => ({ id: m.id, name: m.name, date: m.date, notes: m.notes }))} />
    </>
  );
}
