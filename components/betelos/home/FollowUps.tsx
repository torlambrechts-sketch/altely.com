"use client";
import { useId, useState } from "react";
import { useApp, useT } from "../Strings";
import { useWrite } from "../useWrite";
import { Field, Select, TextInput, TextArea } from "../Field";
import { Button } from "../Button";
import { ContentBox } from "../ContentBox";
import { EmptyState } from "../EmptyState";
import { PersonAvatar } from "../PersonAvatar";
import { useItem } from "../drawer/useItem";
import { addFollowUp, setFollowUpStatus, declineAsk } from "@/lib/db/okrActions";
import { Modal } from "../Modal";
import type { FollowUpRow, KrRow } from "./types";

const plusDays = (n: number) => new Date(Date.now() + n * 86_400_000).toISOString().slice(0, 10);

function StatusChip({ f }: { f: FollowUpRow }) {
  const t = useT();
  const tone = f.status === "done" ? "on" : f.status === "declined" || f.overdue ? "off" : f.status === "accepted" ? "done" : "ns";
  return <span className="shrink-0 rounded-full px-2 text-xs font-bold" style={{ background: `var(--st-${tone}-bg)`, color: `var(--st-${tone}-tx)` }}>{f.overdue && f.status !== "done" && f.status !== "declined" ? t("follow.overdue") : t(`follow.status.${f.kind === "ask" && f.status === "done" ? "delivered" : f.status}`)}</span>;
}

/** Decline an ask with a reason (AC10): the asking key result gets a risk flag. */
export function DeclineButton({ f }: { f: FollowUpRow }) {
  const t = useT();
  const { slug } = useApp();
  const { run } = useWrite();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  if (!f.canDecline) return null;
  return <>
    <Button size="sm" variant="ghost" onClick={() => setOpen(true)} aria-label={`${t("follow.decline")}: ${f.text}`}>{t("follow.decline")}</Button>
    {open && <Modal open onOpenChange={setOpen} title={t("follow.declineTitle")}>
      <form className="flex flex-col gap-4" onSubmit={async (e) => { e.preventDefault(); const r = await run(() => declineAsk(slug, f.id, reason)); if (r.ok) setOpen(false); }}>
        <p className="m-0 text-sm text-fg-2">{f.text}</p>
        <Field label={t("follow.declineWhy")}><TextArea value={reason} onChange={(e) => setReason(e.target.value)} required maxLength={500} /></Field>
        <div className="flex justify-end gap-2"><Button type="button" onClick={() => setOpen(false)}>{t("common.cancel")}</Button><Button type="submit" variant="primary">{t("follow.decline")}</Button></div>
      </form>
    </Modal>}
  </>;
}

/** One follow-up: an action with a checkbox, or an ask with its team, status and Accept / Done. */
export function FollowUpItem({ f, showKr = false }: { f: FollowUpRow; showKr?: boolean }) {
  const t = useT();
  const { slug } = useApp();
  const { run } = useWrite();
  const set = (status: "accepted" | "done") => run(() => setFollowUpStatus(slug, f.id, status));
  const meta = [f.kind === "ask" ? t("follow.askTo", { team: f.toUnit ?? "" }) : f.owner?.name, t("follow.due", { date: f.dueLabel })].filter(Boolean).join(" · ");
  return (
    <li className="flex items-start gap-3 border-b border-line-subtle py-3 last:border-0" data-follow={f.text}>
      {f.kind === "action"
        ? <input type="checkbox" className="mt-1 h-4 w-4 shrink-0 accent-accent" checked={f.status === "done"} disabled={f.status === "done" || !f.canFinish} onChange={() => set("done")} aria-label={t("follow.markDone", { text: f.text })} />
        : <span className="mt-1 shrink-0 rounded-control bg-selected px-1 text-xs font-bold uppercase tracking-caps text-accent">{t("follow.ask")}</span>}
      <span className="flex min-w-0 flex-1 flex-col gap-1">
        <span className={f.status === "done" ? "text-sm text-fg-muted line-through" : "text-sm text-fg"}>{f.text}</span>
        {f.status === "declined" && f.declineReason && <span className="text-xs text-danger-fg" data-decline-reason>{t("follow.declined", { reason: f.declineReason })}</span>}
        <span className="flex items-center gap-2 text-xs text-fg-muted">
          {f.owner && <PersonAvatar initials={f.owner.initials} color={f.owner.color} size={20} />}
          {showKr && <KrOpen f={f} />}
          <span>{meta}</span>
        </span>
      </span>
      <span className="flex shrink-0 items-center gap-2">
        {f.kind === "ask" && <StatusChip f={f} />}
        {f.kind === "action" && f.overdue && <StatusChip f={f} />}
        {f.canAccept && <Button size="sm" variant="outline" onClick={() => set("accepted")}>{t("follow.accept")}</Button>}
        {f.kind === "ask" && f.canFinish && f.status === "accepted" && <Button size="sm" variant="outline" onClick={() => set("done")}>{t("follow.deliver")}</Button>}
        <DeclineButton f={f} />
      </span>
    </li>
  );
}

function AddForm({ kr, kind, onDone }: { kr: KrRow; kind: "action" | "ask"; onDone: () => void }) {
  const t = useT();
  const { slug, units = [] } = useApp();
  const { run } = useWrite();
  const formId = useId();
  const [text, setText] = useState("");
  const [team, setTeam] = useState("");
  const [due, setDue] = useState(plusDays(kind === "ask" ? 7 : 3));
  const [error, setError] = useState<string | null>(null);
  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!text.trim()) { setError(t("follow.err.text")); return; }
    if (kind === "ask" && !team) { setError(t("follow.err.team")); return; }
    const r = await run(() => addFollowUp(slug, kr.id, { kind, text, toUnitId: kind === "ask" ? team : null, dueOn: due }));
    if (r.ok) onDone(); else setError(r.message);
  };
  const textField = <Field label={t(kind === "ask" ? "follow.askText" : "follow.actionText")}><TextInput maxLength={200} value={text} onChange={(e) => { setText(e.target.value); setError(null); }} /></Field>;
  const dueField = <Field label={t("follow.dueOn")}><TextInput type="date" value={due} onChange={(e) => setDue(e.target.value)} /></Field>;
  const err = error && <p role="alert" className="m-0 text-sm text-danger-fg">{error}</p>;
  // Slice 58b (w-form-dependency): an ask to another team opens in the side window with a preview of what they will see.
  if (kind === "ask") return (
    <Modal side open onOpenChange={(o) => { if (!o) onDone(); }} title={t("form.ask.title")} context={t("form.ask.ctx", { title: kr.title })}
      actions={<><Button type="button" onClick={onDone}>{t("common.cancel")}</Button><Button type="submit" form={formId} variant="primary">{t("follow.sendAsk")}</Button></>}>
      <form id={formId} onSubmit={save} className="flex flex-col gap-4" data-follow-form={kind}>
        <Field label={t("follow.team")}><Select value={team} onChange={(v) => { setTeam(v); setError(null); }} placeholder={t("follow.pickTeam")} options={units.filter((u) => u.id !== kr.unitId).map((u) => ({ value: u.id, label: u.name }))} /></Field>
        {textField}
        {dueField}
        <dl className="m-0 flex flex-col gap-1"><dt className="text-sm font-semibold text-fg-muted">{t("follow.forKr")}</dt><dd className="m-0 text-base text-fg">{kr.title}</dd></dl>
        <div className="flex flex-col gap-1 rounded-box bg-soft p-4 text-sm" data-ask-preview>
          <span className="kicker">{t("form.ask.preview")}</span>
          <strong className="text-fg">{t("form.ask.from", { team: kr.unitName })}</strong>
          <span className="text-fg-2">{[text.trim() || "…", due ? t("form.ask.due", { date: new Date(`${due}T12:00:00`).toLocaleDateString("en-GB", { day: "numeric", month: "short" }) }) : ""].filter(Boolean).join(" · ")}</span>
        </div>
        {err}
      </form>
    </Modal>
  );
  return (
    <form onSubmit={save} className="flex flex-col gap-3 rounded-box border border-line bg-page p-4" data-follow-form={kind}>
      {textField}
      <div className="grid grid-cols-2 gap-3">{dueField}</div>
      {err}
      <div className="flex gap-2">
        <Button type="submit" variant="primary">{t("follow.addAction")}</Button>
        <Button type="button" variant="ghost" onClick={onDone}>{t("common.cancel")}</Button>
      </div>
    </form>
  );
}

/** The key result's follow-up: actions and asks, with Add follow-up / Ask for help for its owner and contributors. */
export function FollowUpSection({ kr }: { kr: KrRow }) {
  const t = useT();
  const [form, setForm] = useState<"action" | "ask" | null>(null);
  const items = kr.followUps ?? [];
  return (
    <section className="flex flex-col gap-2" data-followups>
      <div className="flex items-center justify-between gap-3">
        <h3 className="m-0 text-base font-bold text-fg">{t("follow.title")}</h3>
        {kr.canAddFollowUp && !form && <span className="flex gap-2">
          <Button size="sm" variant="ghost" onClick={() => setForm("action")}>{t("follow.addFollowUp")}</Button>
          <Button size="sm" variant="ghost" onClick={() => setForm("ask")}>{t("follow.askForHelp")}</Button>
        </span>}
      </div>
      {form && <AddForm key={form} kr={kr} kind={form} onDone={() => setForm(null)} />}
      {items.length ? <ul className="m-0 list-none p-0">{items.map((f) => <FollowUpItem key={f.id} f={f} />)}</ul> : !form && <p className="m-0 text-sm text-fg-muted">{t("follow.none")}</p>}
    </section>
  );
}

/** My team: open asks other teams sent us, with Accept / Done. Rows open the key result. */
export function AsksToUs({ asks, boxKey = "home.team.asks", title, empty }: { asks: FollowUpRow[]; boxKey?: string; /** P11 uses it for the open asks between teams. */ title?: string; /** The empty text (Teams › Help wanted: asks we sent). */ empty?: string }) {
  const t = useT();
  return (
    <ContentBox boxKey={boxKey} title={title ?? t("follow.asksToUs")} sub={String(asks.length)}>
      {asks.length ? <ul className="m-0 list-none p-0">{asks.map((f) => <FollowUpItem key={f.id} f={f} showKr />)}</ul> : <EmptyState title={empty ?? t("follow.noAsks")} />}
    </ContentBox>
  );
}
function KrOpen({ f }: { f: FollowUpRow }) {
  const { open } = useItem();
  return <button type="button" className="rounded-control font-semibold text-fg-2 underline-offset-2 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-accent" onClick={() => open(`kr:${f.krId}`)}>{f.krTitle}</button>;
}

/** Outline column: "2 asks · 1 action", red when something is overdue. */
export function FollowUpCount({ kr }: { kr: KrRow }) {
  const t = useT();
  const s = kr.follow;
  if (!s || s.asks + s.actions === 0) return <span className="text-fg-muted">—</span>;
  const text = [s.asks ? t(s.asks === 1 ? "follow.n.ask1" : "follow.n.asks", { n: s.asks }) : "", s.actions ? t(s.actions === 1 ? "follow.n.action1" : "follow.n.actions", { n: s.actions }) : ""].filter(Boolean).join(" · ");
  return <span className="whitespace-nowrap text-sm" style={{ color: s.overdue ? "var(--st-off-tx)" : "var(--fg-2)" }}>{text}{s.overdue ? ` · ${t("follow.overdue")}` : ""}</span>;
}
