import { ListPage, InboxList, NotifySettings, type InboxRow } from "@/components/betelos";
import { getCtx } from "@/lib/db/context";
import { pageInfo } from "@/lib/db/views";
import { inboxRows, MUTE_KEY } from "@/lib/db/notify";
import { getPrefs } from "@/lib/db/queries";
import { MUTABLE } from "@/lib/domain/notify";
import { fill } from "@/lib/domain/format";

const when = (d: Date) => d.toLocaleString("en-GB", { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "UTC" });

/** Inbox (F12): my notifications, and which triggers I mute. */
export default async function Inbox({ params, searchParams }: { params: Promise<{ org: string }>; searchParams: Promise<{ tab?: string }> }) {
  const { org } = await params;
  const sp = await searchParams;
  const settings = sp.tab === "settings";
  const ctx = await getCtx(org);
  const t = (k: string, v?: Record<string, string | number>) => fill(ctx.t[k] ?? k, v);
  const info = await pageInfo(ctx, "inbox", { tab: settings ? "settings" : "list" });
  const tabs = (info.page?.children ?? []).filter((c) => c.kind === "tab").map((c) => ({ id: c.id, label: c.label, route: c.route }));
  const rows: InboxRow[] = settings ? [] : (await inboxRows(ctx.org.id, ctx.me.id)).map((n) => ({ id: n.id, kind: n.kind, title: n.title, body: n.body, link: n.link, at: n.createdAt.toISOString(), atLabel: when(n.createdAt), unread: !n.readAt }));
  const muted = settings ? (((await getPrefs(ctx))[MUTE_KEY] as string[] | undefined) ?? []) : [];
  return (
    <ListPage kicker={ctx.me.name} title={info.item?.label ?? info.page?.label ?? ""} help={info.page?.help} helpLabel={t("app.help")} tabs={tabs} activeTab={info.item?.id ?? null}>
      {settings ? <NotifySettings kinds={MUTABLE} muted={muted} /> : <InboxList rows={rows} />}
    </ListPage>
  );
}
