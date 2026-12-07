"use client";
import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { ContentBox } from "../ContentBox";
import { FilterBar, type FilterValues } from "../FilterBar";
import { ViewSwitch } from "../ViewSwitch";
import { KanbanBoard } from "../KanbanBoard";
import { FeedList } from "../FeedList";
import { PersonAvatar } from "../PersonAvatar";
import { Button } from "../Button";
import { Modal } from "../Modal";
import { TextArea } from "../Field";
import { Icon } from "../Icon";
import { OverviewBox, OverviewPanel } from "../overview/OverviewBox";
import { CountBars, MiniList } from "../overview/Charts";
import { useApp, useT } from "../Strings";
import { useWrite } from "../useWrite";
import { useItem } from "../drawer/useItem";
import { cn } from "../cn";
import { setInboxRead, markAllInboxRead, commentToTask, voteDecision } from "@/lib/db/inboxActions";
import { addComment } from "@/lib/db/peopleActions";
import { DAY_GROUPS, INBOX_AREAS, INBOX_KINDS, dayGroup, type InboxKind } from "@/lib/domain/inbox";
import type { InboxEntry, InboxVM } from "@/lib/db/inbox";

const ICON: Record<InboxKind, string> = { mention: "at-sign", reply: "reply", follow: "message-square", assigned: "square-check", action: "clock", vote: "vote" };
const DRAWER = ["pillar", "objective", "key_result", "initiative", "task", "kpi"];

/** Text with @mentions highlighted. */
function Message({ text }: { text: string }) {
  const parts = text.split(/(@[A-Z][a-z]+ [A-Z]\.)/g);
  return <>{parts.map((p, i) => (p.startsWith("@") ? <b key={i} className="text-navy">{p}</b> : <span key={i}>{p}</span>))}</>;
}

/** Inbox overview (prototype vInbox overview): by type, by area, latest unread. */
export function InboxOverview({ vm }: { vm: InboxVM }) {
  const t = useT();
  const { open } = useItem();
  const e = vm.entries;
  const unread = e.filter((x) => x.unread);
  const byType = INBOX_KINDS.map((k) => ({ id: k, name: t(`ib.kind.${k}`), n: e.filter((x) => x.kind === k).length, color: `var(--ib-${k})` })).filter((r) => r.n).sort((a, b) => b.n - a.n);
  const byArea = INBOX_AREAS.map((a) => ({ id: a, name: t(`ib.area.${a}`), n: e.filter((x) => x.area === a).length, color: "var(--ov-risk)" })).filter((r) => r.n).sort((a, b) => b.n - a.n);
  return (
    <OverviewBox boxKey="ibov" label={t("ib.overview")} panels={[
      <OverviewPanel key="t" title={t("ib.byType")}><CountBars rows={byType.map((r) => ({ ...r, color: "var(--ov-on)" }))} /></OverviewPanel>,
      <OverviewPanel key="a" title={t("ib.byArea")}><CountBars rows={byArea} /></OverviewPanel>,
      <OverviewPanel key="u" title={t("ib.latest")} aside={unread.length > 5 ? t("ov.more", { n: unread.length - 5 }) : undefined}>
        {unread.length ? <MiniList onOpen={(k) => DRAWER.includes(k.split(":")[0]!) && open(k)} items={unread.slice(0, 5).map((x) => ({ key: x.key, name: x.text, meta: vm.people[x.byId ?? ""]?.name ?? "", color: "var(--ov-warn)" }))} /> : <span className="text-[13.5px] text-on-navy-2">{t("ib.caughtUp")}</span>}
      </OverviewPanel>,
    ]} />
  );
}

/** Inbox (prototype vInbox): everything that needs me, by day, by item or by type; open, reply, turn into a task, vote, mark read. */
export function InboxView({ vm }: { vm: InboxVM }) {
  const t = useT();
  const { slug } = useApp();
  const { run } = useWrite();
  const router = useRouter();
  const { open } = useItem();
  const [view, setView] = useState("day");
  const [q, setQ] = useState("");
  const [f, setF] = useState<FilterValues>({});
  const [reply, setReply] = useState<{ id: string; text: string } | null>(null);
  const [vote, setVote] = useState<InboxEntry | null>(null);
  const all = vm.entries;
  const unread = all.filter((e) => e.unread).length;
  const person = (id: string | null) => (id ? vm.people[id] : undefined);
  const list = useMemo(() => all.filter((e) => (!f.show || (f.show === "unread" ? e.unread : e.kind === f.show)) && (!f.area || e.area === f.area)
    && (!q || `${e.text} ${e.itemName} ${person(e.byId)?.name ?? ""}`.toLowerCase().includes(q.toLowerCase()))), [all, f, q]); // eslint-disable-line react-hooks/exhaustive-deps

  const openEntry = (e: InboxEntry) => {
    if (e.unread) void setInboxRead(slug, [e.id], true, true).then(() => router.refresh());
    const [type, id] = e.key.split(":");
    if (e.kind === "vote") return setVote(e);
    if (DRAWER.includes(type!)) open(e.key);
    else if (type === "meeting") router.push(`/${slug}/meetings/${id}`);
    else router.push(`/${slug}/meetings/actions`);
  };
  const date = (at: string) => {
    const g = dayGroup(at, vm.today);
    return g === "today" ? at.slice(11, 16) : g === "yesterday" ? t("ib.yesterday") : new Date(at).toLocaleDateString("en-GB", { day: "numeric", month: "short" });
  };
  const row = (e: InboxEntry) => {
    const p = person(e.byId);
    return (
      <div data-entry={e.id} data-unread={e.unread} className={cn("grid grid-cols-[12px_32px_1fr_auto] items-start gap-3 px-3.5 py-3", e.unread && "bg-[var(--bg)]")}>
        <span aria-hidden className={cn("mt-2 h-2 w-2 rounded-full", e.unread ? "bg-navy" : "bg-transparent")} />
        <span aria-hidden className="grid h-8 w-8 place-items-center rounded-btn" style={{ color: `var(--ib-${e.kind})`, background: "var(--soft)" }}><Icon name={ICON[e.kind]} size={16} /></span>
        <button type="button" onClick={() => openEntry(e)} className="flex min-w-0 flex-col gap-1.5 text-left outline-none focus-visible:ring-2 focus-visible:ring-navy">
          <span className="flex flex-wrap items-center gap-2">
            {p && <b className="text-[14.5px] text-ink">{p.name}</b>}
            <span className="rounded-md border px-2 py-0.5 text-[12.5px] font-semibold" style={{ color: `var(--ib-${e.kind})`, borderColor: "var(--bd)" }}>{t(`ib.kind.${e.kind}`)}</span>
            <span className="truncate rounded-md bg-soft px-2 py-0.5 text-[12.5px] text-t2">{t(`ib.type.${e.type}`)} · {e.itemName}</span>
            {e.unread && <span className="sr-only">{t("ib.unread")}</span>}
          </span>
          <span className="text-[14.5px] text-t2"><Message text={e.text} /></span>
        </button>
        <span className="flex items-start gap-2">
          <span className="w-16 pt-1 text-right text-[13px] text-mut">{date(e.at)}</span>
          {e.commentId && <Button onClick={() => setReply(reply?.id === e.id ? null : { id: e.id, text: "" })} aria-expanded={reply?.id === e.id} aria-label={`${t("ib.reply")}: ${p?.name ?? ""}`}>{t("ib.reply")}</Button>}
          {e.commentId && <Button onClick={() => run(() => commentToTask(slug, e.commentId!))} aria-label={`${t("ib.toTask")}: ${e.text.slice(0, 40)}`}><Icon name="arrow-right" size={14} />{t("ib.task")}</Button>}
          {e.kind === "vote" && <Button variant="primary" onClick={() => setVote(e)}>{t("ib.vote")}</Button>}
          <button type="button" onClick={() => run(() => setInboxRead(slug, [e.id], e.unread))} aria-label={t(e.unread ? "ib.markRead" : "ib.markUnread")} title={t(e.unread ? "ib.markRead" : "ib.markUnread")} className="grid h-9 w-9 place-items-center rounded-btn text-mut hover:bg-soft hover:text-navy"><Icon name={e.unread ? "check" : "circle"} size={16} /></button>
        </span>
        {reply?.id === e.id && (
          <form className="col-span-4 ml-[56px] flex items-end gap-2" onSubmit={async (ev) => { ev.preventDefault(); const r = await run(() => addComment(slug, e.threadId!, reply.text)); if (r.ok) setReply(null); }}>
            <div className="flex-1"><TextArea autoFocus rows={2} aria-label={t("ib.yourReply")} value={reply.text} onChange={(x) => setReply({ ...reply, text: x.target.value })} /></div>
            <Button type="submit" variant="primary" disabled={!reply.text.trim()}>{t("ib.send")}</Button>
          </form>
        )}
      </div>
    );
  };

  const groups = view === "item"
    ? [...new Map(list.map((e) => [e.key, e])).values()].map((first) => ({ key: first.key, title: `${t(`ib.type.${first.type}`)} · ${first.itemName}`, items: list.filter((e) => e.key === first.key) }))
    : DAY_GROUPS.map((g) => ({ key: g, title: t(`ib.day.${g}`), items: list.filter((e) => dayGroup(e.at, vm.today) === g) }));

  return (
    <ContentBox boxKey="inbox" title={t("ib.box")} sub={t(`ib.view.${view}`)}
      actions={<ViewSwitch label={t("ib.box")} options={[{ value: "day", label: t("ib.view.day") }, { value: "item", label: t("ib.view.item") }, { value: "type", label: t("ib.view.type") }]} value={view} onChange={setView} />}
      bar={<FilterBar filterSetId="inbox" placeholder={t("ib.search")} q={q} onQ={setQ} values={f} onValues={setF} count={t("ib.count", { n: list.length, u: unread })}
        filters={[
          { key: "show", label: t("ib.show"), options: [{ value: "unread", label: t("ib.f.unread", { n: unread }) }, ...INBOX_KINDS.map((k) => ({ value: k, label: `${t(`ib.kind.${k}`)} · ${all.filter((e) => e.kind === k).length}` }))] },
          { key: "area", label: t("ib.area"), options: INBOX_AREAS.map((a) => ({ value: a, label: t(`ib.area.${a}`) })) },
        ]}
        action={<Button onClick={() => run(() => markAllInboxRead(slug))} disabled={!unread}>{t("ib.markAll")}</Button>} />}>
      {view === "type" ? (
        <KanbanBoard label={t("ib.box")} cards={list} cardKey={(e) => e.id} column={(e) => e.kind} columns={INBOX_KINDS.map((k) => ({ value: k, label: t(`ib.kind.${k}`) }))}
          renderCard={(e) => (
            <button type="button" onClick={() => openEntry(e)} data-unread={e.unread} className="flex w-full flex-col gap-1.5 text-left">
              <span className="flex items-center gap-2 text-[13.5px]">{person(e.byId) && <PersonAvatar initials={person(e.byId)!.initials} color={person(e.byId)!.color} size={22} />}<b>{person(e.byId)?.name}</b><span className="ml-auto text-mut">{date(e.at)}</span></span>
              <span className="text-[14px] text-t2"><Message text={e.text} /></span>
              <span className="text-[12.5px] text-mut">{t(`ib.type.${e.type}`)} · {e.itemName}</span>
            </button>
          )} />
      ) : <FeedList label={t("ib.box")} groups={groups} rowKey={(e) => e.id} renderRow={row} empty={t("ib.caughtUp")} />}
      {vote && (
        <Modal open onOpenChange={(o) => !o && setVote(null)} title={t("ib.voteTitle")}
          actions={<>{(["for", "against", "abstain"] as const).map((v) => <Button key={v} variant={v === "for" ? "primary" : "outline"} onClick={async () => { const r = await run(() => voteDecision(slug, vote.key.split(":")[1]!, v)); if (r.ok) { void setInboxRead(slug, [vote.id], true, true); setVote(null); } }}>{t(`ib.vote.${v}`)}</Button>)}</>}>
          <p className="m-0 text-[16px] font-semibold text-ink">{vote.itemName}</p>
          {person(vote.byId) && <p className="m-0">{t("ib.proposedBy", { name: person(vote.byId)!.name })}</p>}
        </Modal>
      )}
    </ContentBox>
  );
}
