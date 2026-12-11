"use client";
import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useApp, useT } from "../Strings";
import { useWrite } from "../useWrite";
import { ListBox, type ListFilter } from "../templates/ListBox";
import type { Column } from "../DataTable";
import { Button } from "../Button";
import { HeaderAction } from "../HeaderActions";
import { ContentBox } from "../ContentBox";
import { EmptyState } from "../EmptyState";
import { markRead, markAllRead, setMuted, setTimeZone } from "@/lib/db/inboxActions";
import { Field, Select } from "../Field";
import { TIME_ZONES } from "@/lib/domain/cycle";
import type { NotifyKind } from "@/lib/domain/enums";

export type InboxRow = { id: string; kind: NotifyKind; title: string; body: string; link: string; atLabel: string; at: string; unread: boolean; /** F12: the object it is about. */ subject?: { key: string; label: string } | null; /** A group heading row (built here). */ group?: number };

/** The inbox (F12): newest first, unread in bold with a dot. Open marks it read and goes to the item; Mark all read has Undo. */
export function InboxList({ rows: list }: { rows: InboxRow[] }) {
  const t = useT();
  const { slug } = useApp();
  const { run } = useWrite();
  const router = useRouter();
  const open = async (r: InboxRow) => { if (r.unread) await markRead(slug, r.id); router.push(`/${slug}/${r.link}`); router.refresh(); };
  // F12: grouped by object (newest group first); notifications about no object sit under "Other".
  const rows = useMemo(() => {
    const groups = new Map<string, { label: string; items: InboxRow[] }>();
    for (const r of list) { const k = r.subject?.key ?? "other"; const g = groups.get(k) ?? { label: r.subject?.label ?? t("inbox.other"), items: [] }; g.items.push(r); groups.set(k, g); }
    return [...groups.entries()].flatMap(([k, g]): InboxRow[] => [{ id: `g:${k}`, kind: g.items[0]!.kind, title: g.label, body: "", link: "", at: g.items[0]!.at, atLabel: "", unread: g.items.some((x) => x.unread), group: g.items.length }, ...g.items]);
  }, [list, t]);
  const unread = list.filter((r) => r.unread).length;
  const columns: Column<InboxRow>[] = [
    { key: "what", header: t("inbox.col.what"), cell: (r) => r.group ? <span className="flex items-center gap-2 py-1 font-semibold text-fg" data-inbox-group>{r.title}<span className="text-xs font-normal text-fg-muted">{t("inbox.groupN", { n: r.group })}</span></span> : (
      <span className="flex items-start gap-3 py-1" data-notification={r.kind} data-unread={r.unread || undefined}>
        <i aria-hidden className="mt-2 inline-block h-2 w-2 shrink-0 rounded-full" style={{ background: r.unread ? "var(--accent)" : "transparent" }} />
        <span className="flex min-w-0 flex-col gap-1">
          <span className={r.unread ? "font-bold text-fg" : "text-fg-2"}>{r.unread && <span className="sr-only">{t("inbox.unread")}: </span>}{r.title}</span>
          {r.body && <span className="truncate text-xs text-fg-muted">{r.body}</span>}
        </span>
      </span>
    ) },
    { key: "kind", header: t("inbox.col.kind"), cell: (r) => r.group ? null : <span className="whitespace-nowrap text-sm text-fg-2">{t(`inbox.kind.${r.kind}`)}</span> },
    { key: "at", header: t("inbox.col.at"), cell: (r) => r.group ? null : <span className="whitespace-nowrap text-sm text-fg-muted">{r.atLabel}</span> },
    { key: "open", header: t("inbox.col.open"), align: "right", cell: (r) => r.group ? null : <Button size="sm" variant="outline" onClick={() => open(r)} aria-label={`${t("inbox.open")}: ${r.title}`}>{t("inbox.open")}</Button> },
  ];
  const filters = useMemo<ListFilter<InboxRow>[]>(() => [
    { key: "read", label: t("inbox.filter.read"), options: [{ value: "unread", label: t("inbox.unread") }, { value: "read", label: t("inbox.read") }], test: (r, v) => !r.group && (v === "unread" ? r.unread : !r.unread) },
  ], [t]);
  if (!list.length) return <ContentBox boxKey="inbox.list" title={t("inbox.title")}><EmptyState title={t("inbox.empty")} sub={t("inbox.emptySub")} /></ContentBox>;
  return (
    <ListBox<InboxRow> boxKey="inbox.list" title={t("inbox.title")} sub={t("inbox.unreadN", { n: unread })} rows={rows} rowKey={(r) => r.id} columns={columns}
      search={{ placeholder: t("inbox.search"), text: (r) => (r.group ? "" : `${r.title} ${r.body}`) }} filters={filters} opens={() => false} pageBar
      tree={{ parent: (r) => (r.group ? null : `g:${r.subject?.key ?? "other"}`) }}
      action={unread ? <HeaderAction><Button onClick={() => run(() => markAllRead(slug))}>{t("inbox.markAll")}</Button></HeaderAction> : undefined} />
  );
}

/** Settings › Notifications: which triggers to mute (asks to me cannot be muted). */
export function NotifySettings({ kinds, muted, timeZone = "", orgTimeZone }: { kinds: NotifyKind[]; muted: string[]; /** My own zone ("" = the organisation's). */ timeZone?: string; orgTimeZone: string }) {
  const t = useT();
  const { slug } = useApp();
  const { run } = useWrite();
  const [off, setOff] = useState<string[]>(muted);
  const [zone, setZone] = useState(timeZone);
  return (
    <>
    <ContentBox boxKey="inbox.timeZone" title={t("inbox.timeZone")} sub={t("inbox.timeZoneSub")}>
      <form className="flex items-end gap-3 p-6" data-time-zone-form onSubmit={(e) => { e.preventDefault(); run(() => setTimeZone(slug, zone)); }}>
        <Field label={t("inbox.timeZoneLabel")}>
          <Select width="auto" value={zone} onChange={setZone} placeholder={t("inbox.timeZoneOrg", { zone: orgTimeZone })} options={TIME_ZONES.map((z) => ({ value: z, label: z.replaceAll("_", " ") }))} />
        </Field>
        <Button type="submit" variant="primary">{t("common.save")}</Button>
      </form>
    </ContentBox>
    <ContentBox boxKey="inbox.settings" title={t("inbox.settings")} sub={t("inbox.settingsSub")}>
      <form className="flex flex-col gap-3 p-6" data-notify-settings onSubmit={(e) => { e.preventDefault(); run(() => setMuted(slug, off)); }}>
        {[...kinds, "ask" as const].map((k) => (
          <label key={k} className="flex items-center gap-3 text-sm text-fg">
            <input type="checkbox" className="h-4 w-4 accent-accent" checked={k === "ask" || !off.includes(k)} disabled={k === "ask"}
              onChange={(e) => setOff((o) => (e.target.checked ? o.filter((x) => x !== k) : [...o, k]))} />
            <span className="flex flex-col"><b>{t(`inbox.kind.${k}`)}</b><span className="text-xs text-fg-muted">{t(`inbox.kindHelp.${k}`)}</span></span>
          </label>
        ))}
        <div><Button type="submit" variant="primary">{t("common.save")}</Button></div>
      </form>
    </ContentBox>
    </>
  );
}
