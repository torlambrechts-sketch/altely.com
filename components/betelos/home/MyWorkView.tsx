"use client";
import { useEffect, useRef, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { ContentBox } from "../ContentBox";
import { PersonAvatar } from "../PersonAvatar";
import { Button } from "../Button";
import { Modal } from "../Modal";
import { useApp, useT } from "../Strings";
import { useWrite } from "../useWrite";
import { addComment } from "@/lib/db/peopleActions";

type Msg = { id: string; authorId: string | null; body: string; at: number };
export type Mention = { id: string; root: string; authorId: string | null; body: string; at: number; on: string; onType: string; thread: Msg[] };

/** My work: one-line context ribbon and inline mentions; Reply opens the thread with the reply box focused. */
export function MyWorkView({ ribbon, mentions, people }: { ribbon: { units: string[]; krs: number; due: number; tasks: number; mentions: number }; mentions: Mention[]; people: Record<string, { name: string; initials: string; color: string }> }) {
  const t = useT();
  const { slug } = useApp();
  const { run } = useWrite();
  const router = useRouter(); const path = usePathname(); const params = useSearchParams();
  const openRoot = params.get("thread");
  const setThread = (root: string | null) => { const q = new URLSearchParams(params); if (root) q.set("thread", root); else q.delete("thread"); router.replace(`${path}?${q}`); };
  const thread = mentions.find((m) => m.root === openRoot)?.thread;
  const [reply, setReply] = useState("");
  const box = useRef<HTMLTextAreaElement>(null);
  useEffect(() => { if (thread) setTimeout(() => box.current?.focus(), 30); }, [openRoot, thread]);
  const time = (at: number) => new Date(at).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
  const who = (id: string | null) => (id ? people[id] : undefined);
  return (
    <>
      <div data-testid="context-ribbon" className="mb-5 flex items-center gap-5 overflow-hidden whitespace-nowrap rounded-box border border-bd bg-white px-4 py-3 text-[14.5px] shadow-box">
        {ribbon.units.length > 0 && <span><span className="text-mut">{t("mw.leads")}</span> <b>{ribbon.units.join(", ")}</b></span>}
        <span><b>{ribbon.krs}</b> <span className="text-mut">{t("mw.krs")}</span></span>
        <span><b>{ribbon.due}</b> <span className="text-mut">{t("mw.checkInsDue")}</span></span>
        <span><b>{ribbon.tasks}</b> <span className="text-mut">{t("mw.tasks")}</span></span>
        <span><b>{ribbon.mentions}</b> <span className="text-mut">{t("mw.mentions")}</span></span>
      </div>
      <ContentBox boxKey="my-work-mentions" title={t("mw.box")} sub={t("plan.items", { n: mentions.length })}>
        <ul className="m-0 flex list-none flex-col gap-2 p-0 pt-2">
          {mentions.map((m) => (
            <li key={m.id} data-mention={m.id} className="flex items-start gap-3 rounded-btn bg-[var(--bg)] px-3 py-3">
              <PersonAvatar initials={who(m.authorId)?.initials ?? ""} color={who(m.authorId)?.color ?? ""} size={30} />
              <span className="flex min-w-0 flex-1 flex-col gap-1">
                <span className="text-[13.5px] text-mut"><b className="text-ink">{who(m.authorId)?.name}</b> · {time(m.at)}{m.on && <> · {t(`entity.${m.onType}`)} <b className="text-t2">{m.on}</b></>}</span>
                <span className="text-[15px] text-ink">{m.body}</span>
              </span>
              <Button variant="primary" aria-label={`${t("mw.reply")} · ${who(m.authorId)?.name ?? ""}`} onClick={() => { setReply(""); setThread(m.root); }}>{t("mw.reply")}</Button>
            </li>
          ))}
          {!mentions.length && <li className="py-8 text-center text-mut">{t("mw.none")}</li>}
        </ul>
      </ContentBox>
      {thread && (
        <Modal open onOpenChange={(o) => !o && setThread(null)} title={t("mw.thread")}
          actions={<><Button onClick={() => setThread(null)}>{t("common.close")}</Button><Button variant="primary" onClick={async () => { const r = await run(() => addComment(slug, openRoot!, reply)); if (r.ok) setReply(""); }}>{t("mw.send")}</Button></>}>
          <ul className="m-0 flex max-h-[40vh] list-none flex-col gap-3 overflow-y-auto p-0">
            {thread.map((c) => (
              <li key={c.id} className="flex gap-2.5"><PersonAvatar initials={who(c.authorId)?.initials ?? ""} color={who(c.authorId)?.color ?? ""} size={26} />
                <span className="flex flex-col"><span className="text-[13px] text-mut"><b className="text-ink">{who(c.authorId)?.name}</b> · {time(c.at)}</span><span className="text-[15px]">{c.body}</span></span></li>
            ))}
          </ul>
          <label className="flex flex-col gap-1.5"><span className="text-[13px] font-semibold text-mut">{t("mw.yourReply")}</span>
            <textarea ref={box} aria-label={t("mw.yourReply")} rows={3} value={reply} onChange={(e) => setReply(e.target.value)} className="rounded-btn border border-ibd p-3 text-[15px] outline-none focus:border-navy focus:ring-2 focus:ring-sel" />
          </label>
        </Modal>
      )}
    </>
  );
}
