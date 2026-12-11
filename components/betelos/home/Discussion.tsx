"use client";
import { useEffect, useRef, useState } from "react";
import { useApp, useT } from "../Strings";
import { useWrite } from "../useWrite";
import { Button } from "../Button";
import { TextArea, TextInput } from "../Field";
import { PersonAvatar } from "../PersonAvatar";
import { EmptyState } from "../EmptyState";
import { postComment, setResolved, toggleReaction, giveKudos } from "@/lib/db/discussionActions";
import { REACTIONS, type CommentOn } from "@/lib/domain/enums";
import type { ThreadRow, ReplyRow, Reaction } from "./types";

function Line({ c, kudos = false }: { c: ReplyRow; kudos?: boolean }) {
  const t = useT();
  return (
    <div className="flex gap-3">
      {c.author ? <PersonAvatar initials={c.author.initials} color={c.author.color} size={24} /> : <span className="h-6 w-6" />}
      <div className="min-w-0 flex-1 text-sm">
        <div className="text-xs text-fg-muted"><b className="text-fg">{c.author?.name}</b> · {c.atLabel}{kudos && <span className="ml-2 rounded-full bg-selected px-2 font-bold text-accent">{t("discuss.kudos")}</span>}</div>
        <p className="m-0 mt-1 whitespace-pre-wrap text-fg-2">{c.body}</p>
      </div>
    </div>
  );
}

/** A comment box: post a new comment, or a reply to `parentId`. */
function Composer({ on, entityId, parentId = null, onDone, label, draft }: { on: CommentOn; entityId: string; parentId?: string | null; onDone?: () => void; label: string; draft?: { text: string; n: number } | null }) {
  const t = useT();
  const { slug } = useApp();
  const { run } = useWrite();
  const [body, setBody] = useState("");
  const [busy, setBusy] = useState(false);
  const area = useRef<HTMLTextAreaElement>(null);
  // A comment started elsewhere (a chart point): put its opening in the box and focus it.
  useEffect(() => { if (!draft) return; setBody(draft.text); area.current?.focus(); area.current?.scrollIntoView({ block: "center" }); }, [draft]);
  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!body.trim()) return;
    setBusy(true);
    const r = await run(() => postComment(slug, { on, entityId, body, parentId }));
    setBusy(false);
    if (r.ok) { setBody(""); onDone?.(); }
  };
  return (
    <form onSubmit={send} className="flex flex-col gap-2" data-composer>
      <TextArea ref={area} aria-label={label} rows={2} maxLength={1000} value={body} onChange={(e) => setBody(e.target.value)} placeholder={t("discuss.placeholder")} />
      <div className="flex gap-2"><Button type="submit" variant="primary" disabled={busy || !body.trim()}>{parentId ? t("discuss.reply") : t("discuss.post")}</Button>{onDone && <Button type="button" variant="ghost" onClick={onDone}>{t("common.cancel")}</Button>}</div>
    </form>
  );
}

function Thread({ th, on, entityId }: { th: ThreadRow; on: CommentOn; entityId: string }) {
  const t = useT();
  const { slug } = useApp();
  const { run } = useWrite();
  const [replying, setReplying] = useState(false);
  const [show, setShow] = useState(!th.resolved);
  return (
    <li className="flex flex-col gap-2 border-b border-line-subtle pb-3 last:border-0" data-thread={th.resolved ? "resolved" : "open"}>
      {th.resolved && !show ? (
        <button type="button" className="rounded-control text-left text-xs text-fg-muted outline-none hover:underline focus-visible:ring-2 focus-visible:ring-accent" onClick={() => setShow(true)}>
          {t("discuss.resolvedThread", { who: th.author?.name ?? "", n: th.replies.length })}
        </button>
      ) : <>
        <Line c={th} kudos={th.kind === "kudos"} />
        {th.replies.length > 0 && <ul className="m-0 ml-8 flex list-none flex-col gap-2 p-0">{th.replies.map((r) => <li key={r.id}><Line c={r} /></li>)}</ul>}
        <div className="ml-8 flex gap-2">
          <Button variant="ghost" onClick={() => setReplying(true)}>{t("discuss.reply")}</Button>
          <Button variant="ghost" onClick={() => run(() => setResolved(slug, th.id, !th.resolved))}>{th.resolved ? t("discuss.reopen") : t("discuss.resolve")}</Button>
        </div>
        {replying && <div className="ml-8"><Composer on={on} entityId={entityId} parentId={th.id} onDone={() => setReplying(false)} label={t("discuss.replyTo", { who: th.author?.name ?? "" })} /></div>}
      </>}
    </li>
  );
}

/** The discussion on an objective, key result or check-in (F18): threads with replies, resolve / reopen, @mentions. */
export function Discussion({ on, entityId, threads, title = true, draft }: { on: CommentOn; entityId: string; threads: ThreadRow[]; title?: boolean; draft?: { text: string; n: number } | null }) {
  const t = useT();
  const open = threads.filter((x) => !x.resolved).length;
  return (
    <section className="flex flex-col gap-3" data-discussion={on}>
      {title && <h3 className="m-0 text-base font-bold text-fg">{t("discuss.title")} <span className="text-sm font-normal text-fg-muted">{t("discuss.openN", { n: open })}</span></h3>}
      {threads.length ? <ul className="m-0 flex list-none flex-col gap-3 p-0">{threads.map((th) => <Thread key={th.id} th={th} on={on} entityId={entityId} />)}</ul> : title && <EmptyState title={t("discuss.empty")} />}
      <Composer on={on} entityId={entityId} label={t("discuss.new")} draft={draft} />
    </section>
  );
}

/** Reactions on a check-in: a few emoji with counts; mine are pressed. */
export function Reactions({ checkInId, reactions }: { checkInId: string; reactions: Reaction[] }) {
  const t = useT();
  const { slug } = useApp();
  const { run } = useWrite();
  return (
    <span className="flex gap-1" data-reactions>
      {REACTIONS.map((e) => {
        const r = reactions.find((x) => x.emoji === e);
        return (
          <button key={e} type="button" aria-pressed={!!r?.mine} aria-label={t("discuss.react", { emoji: e, n: r?.n ?? 0 })}
            className={`flex h-6 items-center gap-1 rounded-full border px-2 text-xs outline-none focus-visible:ring-2 focus-visible:ring-accent ${r?.mine ? "border-accent bg-selected text-accent" : "border-line bg-surface text-fg-2 hover:bg-page"}`}
            onClick={() => run(() => toggleReaction(slug, checkInId, e))}>
            <span aria-hidden>{e}</span>{r?.n ? r.n : null}
          </button>
        );
      })}
    </span>
  );
}

/** "Give kudos" on a key result that reached its target: one line, posted to the team feed. */
export function KudosButton({ krId }: { krId: string }) {
  const t = useT();
  const { slug } = useApp();
  const { run } = useWrite();
  const [open, setOpen] = useState(false);
  const [body, setBody] = useState("");
  if (!open) return <Button onClick={() => setOpen(true)}>{t("discuss.giveKudos")}</Button>;
  return (
    <form className="flex items-end gap-2" data-kudos-form onSubmit={async (e) => { e.preventDefault(); const r = await run(() => giveKudos(slug, krId, body)); if (r.ok) { setOpen(false); setBody(""); } }}>
      <TextInput aria-label={t("discuss.kudosLabel")} maxLength={280} value={body} onChange={(e) => setBody(e.target.value)} placeholder={t("discuss.kudosPlaceholder")} />
      <Button type="submit" variant="primary" disabled={!body.trim()}>{t("discuss.send")}</Button>
    </form>
  );
}
