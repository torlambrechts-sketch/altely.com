"use client";
import { useEffect, useState } from "react";
import { useApp, useT } from "../Strings";
import { useWrite } from "../useWrite";
import { ContentBox } from "../ContentBox";
import { EmptyState } from "../EmptyState";
import { Button } from "../Button";
import { Field, Select, TextInput } from "../Field";
import { PresenceBar, usePresence } from "../Presence";
import { moveReview, takeScribe, saveDecision, startReviewItem } from "@/lib/db/reviewActions";
import type { ReviewState } from "@/lib/domain/reviews";

export type PublishedReview = { id: string; moved: string[]; atRisk: string[]; decisions: string[]; by: string; atLabel: string;
  state?: ReviewState; scheduledOn?: string | null; scribe?: { id: string; name: string } | null;
  scribeIsMe?: boolean; items?: { text: string; ownerId: string | null; owner: string | null; dueOn: string | null; done: boolean }[]; canManage?: boolean; canScribe?: boolean };

/** Mid-cycle reviews (F10, AC24): Draft → Scheduled → Held → Published, each decision Open or Done with an owner and due date, and a live review mode
 *  (who is here, an agenda timer per item, a scribe who captures decisions). Board viewers see published reviews only. */
export function PublishedReviews({ rows }: { rows: PublishedReview[] }) {
  const t = useT();
  return (
    <ContentBox boxKey="reports.review.published" title={t("review.reviews")} sub={String(rows.length)}>
      {rows.length ? <div className="flex flex-col divide-y divide-line-subtle">{rows.map((r) => <Review key={r.id} r={r} />)}</div> : <EmptyState title={t("review.noneYet")} />}
    </ContentBox>
  );
}

function Review({ r }: { r: PublishedReview }) {
  const t = useT();
  const { slug } = useApp();
  const { run } = useWrite();
  const state = r.state ?? "published";
  const [on, setOn] = useState("");
  const [live, setLive] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const go = async (to: ReviewState, date?: string) => { const x = await run(() => moveReview(slug, r.id, to, date)); setError(x.ok ? null : x.message); if (x.ok && to !== "scheduled") setLive(false); };
  return (
    <article className="flex flex-col gap-3 p-6 text-sm" data-published-review={state === "published" ? "" : undefined} data-review={state}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="m-0 flex items-center gap-2 text-xs text-fg-muted">
          <b className="rounded-full bg-soft px-2 py-1 text-xs font-semibold text-fg-2" data-review-state>{t(`review.state.${state}`)}</b>
          {state === "scheduled" && r.scheduledOn ? t("review.scheduledFor", { date: r.scheduledOn }) : state === "published" ? t("review.publishedBy", { date: r.atLabel, name: r.by }) : t("review.savedBy", { date: r.atLabel, name: r.by })}
        </p>
        {r.canManage && state !== "published" && <span className="flex flex-wrap items-center gap-2" data-no-print>
          {state === "draft" && <><label className="flex items-center gap-2 text-sm text-fg-2">{t("review.on")}<TextInput type="date" value={on} onChange={(e) => setOn(e.target.value)} /></label><Button onClick={() => go("scheduled", on)}>{t("review.schedule")}</Button></>}
          {state === "scheduled" && <><Button onClick={() => setLive((x) => !x)}>{t(live ? "review.leaveLive" : "review.startLive")}</Button><Button onClick={() => go("held")}>{t("review.markHeld")}</Button></>}
          {(state === "held" || state === "draft") && <Button variant="primary" onClick={() => go("published")}>{t("review.publish")}</Button>}
        </span>}
      </div>
      {error && <p role="alert" className="m-0 text-sm text-danger-fg">{error}</p>}
      {live && state === "scheduled" ? <LiveReview r={r} /> : <>
        {(["moved", "atRisk"] as const).map((k) => <section key={k} className="flex flex-col gap-1">
          <h3 className="m-0 text-sm font-semibold text-fg">{t(`drafts.${k}`)}</h3>
          {r[k].length ? <ul className="m-0 flex flex-col gap-1 pl-4 text-fg-2">{r[k].map((x, i) => <li key={i}>{x}</li>)}</ul> : <p className="m-0 text-fg-muted">{t("drafts.none")}</p>}
        </section>)}
        <Decisions r={r} />
      </>}
    </article>
  );
}

/** The decisions: each Open or Done, with owner and due date; the scribe (or a lead) edits them. */
function Decisions({ r, adding = false }: { r: PublishedReview; adding?: boolean }) {
  const t = useT();
  const { slug, people = [] } = useApp();
  const { run } = useWrite();
  const items = r.items ?? r.decisions.map((text) => ({ text, ownerId: null, owner: null, dueOn: null, done: false }));
  const [text, setText] = useState(""); const [owner, setOwner] = useState(""); const [due, setDue] = useState(""); const [error, setError] = useState<string | null>(null);
  const add = async (e: React.FormEvent) => { e.preventDefault(); const x = await run(() => saveDecision(slug, r.id, null, { text, ownerId: owner, dueOn: due, done: false })); if (x.ok) { setText(""); setOwner(""); setDue(""); setError(null); } else setError(x.message); };
  return (
    <section className="flex flex-col gap-2" data-decisions>
      <h3 className="m-0 text-sm font-semibold text-fg">{t("drafts.decisions")}</h3>
      {items.length ? <ul className="m-0 flex flex-col gap-2 p-0">{items.map((d, i) => (
        <li key={i} className="flex flex-wrap items-center gap-3 text-fg-2" data-decision={d.done ? "done" : "open"}>
          <span className="flex-1">{d.text}</span>
          <span className="text-xs text-fg-muted">{[d.owner ?? t("review.noOwner"), d.dueOn ? t("review.due", { date: d.dueOn }) : null].filter(Boolean).join(" · ")}</span>
          {r.canScribe && r.state !== "published" ? <Button size="sm" onClick={() => run(() => saveDecision(slug, r.id, i, { text: d.text, ownerId: d.ownerId, dueOn: d.dueOn, done: !d.done }))}>{t(d.done ? "review.done" : "review.open")}</Button>
            : <b className="text-xs font-semibold">{t(d.done ? "review.done" : "review.open")}</b>}
        </li>))}</ul> : <p className="m-0 text-fg-muted">{t("drafts.none")}</p>}
      {adding && <form onSubmit={add} className="flex flex-wrap items-end gap-2" data-decision-form>
        <Field label={t("review.decision")}><TextInput maxLength={400} value={text} onChange={(e) => setText(e.target.value)} /></Field>
        <Field label={t("review.owner")}><Select width="sm" value={owner} placeholder={t("review.noOwner")} onChange={setOwner} options={people.map((p) => ({ value: p.id, label: p.name }))} /></Field>
        <Field label={t("review.dueOn")}><TextInput type="date" value={due} onChange={(e) => setDue(e.target.value)} /></Field>
        <Button type="submit" variant="primary">{t("review.addDecision")}</Button>
        {error && <p role="alert" className="m-0 w-full text-sm text-danger-fg">{error}</p>}
      </form>}
    </section>
  );
}

const ITEM_MIN = 5;
/** F10 live review: who is here, the agenda with a timer per item, and the scribe who captures decisions. */
function LiveReview({ r }: { r: PublishedReview }) {
  const t = useT();
  const { slug } = useApp();
  const { run } = useWrite();
  const agenda = [...r.atRisk, ...r.moved];
  // The agenda timer is shared: whoever starts it, everyone in the review sees it through the heartbeat.
  const here = usePresence(`review:${r.id}`);
  const [mine, setMine] = useState<{ i: number; endsAt: number } | null>(null);
  const shared = here.timer ? { i: here.timer.step, endsAt: here.timer.endsAt } : null;
  const item = mine && (!shared || mine.endsAt > shared.endsAt) ? mine : shared;
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => { if (!item) return; const id = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(id); }, [item]);
  const left = item ? Math.max(0, Math.round((item.endsAt - now) / 1000)) : 0;
  const scribe = !!r.scribeIsMe;
  const canTimer = scribe || !!r.canManage;
  return (
    <div className="flex flex-col gap-4 rounded-box bg-soft p-4" data-live-review>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <PresenceBar target={`review:${r.id}`} here={here} />
        <span className="flex items-center gap-2 text-sm text-fg-2" data-scribe>{r.scribe ? t("review.scribeIs", { name: r.scribe.name }) : t("review.noScribe")}
          {!scribe && r.canManage && <Button size="sm" onClick={() => run(() => takeScribe(slug, r.id))}>{t("review.beScribe")}</Button>}</span>
      </div>
      <section className="flex flex-col gap-2" data-agenda>
        <h3 className="m-0 text-sm font-semibold text-fg">{t("review.agenda")}</h3>
        <ol className="m-0 flex flex-col gap-2 pl-4">{agenda.map((x, i) => (
          <li key={i} className="text-fg-2"><span className="flex flex-wrap items-center gap-3">
            <span className="flex-1">{x}</span>
            {item?.i === i ? <b className="text-xs font-semibold text-fg" data-timer>{t("review.left", { m: Math.floor(left / 60), s: String(left % 60).padStart(2, "0") })}</b>
              : canTimer && <Button size="sm" onClick={async () => { const at = Date.now(); const res = await run(() => startReviewItem(slug, r.id, i)); if (res.ok) { setMine({ i, endsAt: at + ITEM_MIN * 60_000 }); setNow(Date.now()); } }}>{t("review.startItem", { n: ITEM_MIN })}</Button>}
          </span></li>))}</ol>
      </section>
      <Decisions r={r} adding={scribe || !!r.canManage} />
    </div>
  );
}
