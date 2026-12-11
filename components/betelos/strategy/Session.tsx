"use client";
import { useEffect, useState } from "react";
import { Button } from "../Button";
import { HeaderAction } from "../HeaderActions";
import { ContentBox } from "../ContentBox";
import { ProgressBar } from "../ProgressBar";
import { EmptyState } from "../EmptyState";
import { Field, Select, TextInput } from "../Field";
import { PersonAvatar } from "../PersonAvatar";
import { StatusPill } from "../StatusPill";
import { useWrite } from "../useWrite";
import { useApp, useT } from "../Strings";
import { addIdea, toggleVote, ideaToObjective, voteConfidence, mergeIdeas } from "@/lib/db/sessionActions";
import { submitSession } from "@/lib/db/reviewActions";
import { startStep, setFacilitator, takeSessionScribe, saveSessionNotes } from "@/lib/db/presenceActions";
import { TextArea } from "../Field";
import { usePresence } from "../Presence";
import { SESSION_STEPS, timeLeft, canFacilitate, canWriteNotes } from "@/lib/domain/presence";
import type { SessionData } from "@/lib/db/session";

type D = Extract<SessionData, { canJoin: boolean }>;

/** Execution › Session (F9, P14, UF11): a team's planning session for the next period in five steps. */
export function PlanningSession({ data }: { data: D }) {
  const t = useT();
  const { slug } = useApp();
  const { run } = useWrite();
  return (
    <>
      <Room data={data} />
      <LookBack data={data} />
      <Ideas data={data} />
      <Poll data={data} />
      <Capacity data={data} />
      <ContentBox boxKey="execution.session.submit" title={t("session.step5")} sub={t("session.step5.sub")}
        actions={data.canCreate ? <HeaderAction><Button variant="primary" onClick={() => run(() => submitSession(slug, data.unit.id))}>{t("session.submitButton")}</Button></HeaderAction> : undefined}>
        {data.submitted && <p className="m-0 mb-2 text-sm font-semibold text-fg" data-session-submitted>{t("session.submitted", { date: data.submitted.atLabel, n: data.submitted.ideas })}</p>}
        <p className="m-0 text-sm text-fg-2">{t("session.submit", { period: data.next.label })} <a className="rounded-control font-semibold text-accent outline-none hover:underline focus-visible:ring-2 focus-visible:ring-accent" href={`?tab=planning`}>{t("session.toBoard")}</a></p>
      </ContentBox>
    </>
  );
}

function LookBack({ data }: { data: D }) {
  const t = useT();
  return (
    <ContentBox boxKey="execution.session.back" title={t("session.step1", { period: data.last ?? "" })} sub={t("session.step1.sub")}>
      {data.lookBack.length ? (
        <ul className="m-0 flex list-none flex-col gap-2 p-0" data-look-back>
          {data.lookBack.map((o) => (
            <li key={o.id} className="flex items-baseline gap-3 text-sm">
              <b className="text-fg">{o.title}</b>
              <span className="text-fg-2">{[o.score !== null ? t("session.score", { n: o.score.toFixed(1) }) : "", o.decision ? t(`grade.decision.${o.decision}`) : ""].filter(Boolean).join(" · ")}</span>
              {o.learning && <span className="text-fg-muted">“{o.learning}”</span>}
            </li>
          ))}
          {data.retroChange && <li className="text-sm text-fg-2"><b className="text-fg">{t("session.retro")}</b> {data.retroChange}</li>}
        </ul>
      ) : <EmptyState title={t("session.noBack")} />}
    </ContentBox>
  );
}

function Ideas({ data }: { data: D }) {
  const t = useT();
  const { slug } = useApp();
  const { run } = useWrite();
  const [title, setTitle] = useState("");
  const [owners, setOwners] = useState<Record<string, string>>({});
  const add = async () => { const r = await run(() => addIdea(slug, data.unit.id, title)); if (r.ok) setTitle(""); };
  return (
    <ContentBox boxKey="execution.session.ideas" title={t("session.step2")} sub={t("session.votesLeft", { n: data.votesLeft })}>
      <div className="flex flex-col gap-4">
        {data.canJoin && (
          <form className="flex items-end gap-2" onSubmit={(e) => { e.preventDefault(); if (title.trim()) add(); }}>
            <div className="flex-1"><Field label={t("session.newIdea")}><TextInput value={title} maxLength={120} placeholder={t("session.ideaPlaceholder")} onChange={(e) => setTitle(e.target.value)} /></Field></div>
            <Button type="submit" variant="primary" disabled={!title.trim()}>{t("session.add")}</Button>
          </form>
        )}
        {data.ideas.length ? (
          <ul className="m-0 grid list-none grid-cols-3 gap-3 p-0" aria-label={t("session.ideas")}>
            {data.ideas.map((i) => (
              <li key={i.id} data-idea={i.title} className="flex flex-col gap-3 rounded-box border border-line bg-surface p-4">
                <span className="flex items-start justify-between gap-2">
                  <b className="text-sm text-fg">{i.title}</b>
                  {i.objectiveId ? <StatusPill status="completed" label={t("session.drafted")} /> : i.top ? <StatusPill status="on_track" label={t("session.top")} /> : null}
                </span>
                <span className="flex items-center gap-2 text-xs text-fg-muted">
                  {i.author && <PersonAvatar initials={i.author.initials} color={i.author.color} size={24} />}
                  <span data-votes>{t(i.votes === 1 ? "session.vote1" : "session.voteN", { n: i.votes })}</span>
                  <span aria-hidden className="tracking-widest text-accent">{"●".repeat(i.votes)}</span>
                </span>
                {data.canJoin && !i.objectiveId && (
                  <span><Button size="sm" variant={i.mine ? "primary" : "outline"} aria-pressed={i.mine} aria-label={`${t(i.mine ? "session.unvote" : "session.vote")}: ${i.title}`} disabled={!i.mine && data.votesLeft === 0} onClick={() => run(() => toggleVote(slug, i.id))}>{t(i.mine ? "session.unvote" : "session.vote")}</Button></span>
                )}
                {data.canCreate && !i.objectiveId && data.ideas.some((x) => x.id !== i.id && !x.objectiveId) && (
                  <span data-merge><Field label={t("session.mergeInto")}><Select value="" placeholder={t("session.mergePick")} aria-label={`${t("session.mergeInto")}: ${i.title}`}
                    options={data.ideas.filter((x) => x.id !== i.id && !x.objectiveId).map((x) => ({ value: x.id, label: x.title }))} onChange={(v) => { if (v) void run(() => mergeIdeas(slug, i.id, v)); }} /></Field></span>
                )}
                {data.canCreate && i.top && !i.objectiveId && (
                  <span className="flex items-end gap-2">
                    <span className="flex-1"><Field label={t("session.owner")}><Select value={owners[i.id] ?? i.ownerId ?? data.owners[0]?.value ?? ""} options={data.owners} onChange={(v) => setOwners({ ...owners, [i.id]: v })} /></Field></span>
                    <Button size="sm" variant="primary" aria-label={`${t("session.makeObjective")}: ${i.title}`} onClick={() => run(() => ideaToObjective(slug, i.id, owners[i.id] ?? i.ownerId ?? data.owners[0]?.value ?? ""))}>{t("session.makeObjective")}</Button>
                  </span>
                )}
              </li>
            ))}
          </ul>
        ) : <EmptyState title={t("session.noIdeas")} />}
      </div>
    </ContentBox>
  );
}

function Poll({ data }: { data: D }) {
  const t = useT();
  const { slug } = useApp();
  const { run } = useWrite();
  const scale = Array.from({ length: 10 }, (_, i) => ({ value: String(i + 1), label: String(i + 1) }));
  return (
    <ContentBox boxKey="execution.session.poll" title={t("session.step4")} sub={t("session.step4.sub")}>
      {data.polls.length ? (
        <ul className="m-0 flex list-none flex-col p-0" aria-label={t("session.step4")}>
          {data.polls.map((k) => (
            <li key={k.id} data-poll={k.title} className="flex items-center gap-4 border-b border-line-subtle py-3 last:border-b-0">
              <span className="flex flex-1 flex-col">
                <b className="text-sm text-fg">{k.title}</b>
                <span className="text-xs text-fg-muted">{k.objective} · {k.start} → {k.target}</span>
              </span>
              <span className="text-sm text-fg-2" data-poll-summary>{k.n ? t("session.pollSummary", { n: k.n, avg: k.avg ?? 0, min: k.min ?? 0, max: k.max ?? 0 }) : t("session.noVotes")}</span>
              {k.wide && <StatusPill status="at_risk" label={t("session.wide")} />}
              {data.canJoin && <Select width="sm" aria-label={`${t("session.yourVote")}: ${k.title}`} placeholder={t("session.yourVote")} value={k.mine ? String(k.mine) : ""} options={scale} onChange={(v) => v && run(() => voteConfidence(slug, k.id, Number(v)))} />}
            </li>
          ))}
        </ul>
      ) : <EmptyState title={t("session.noPoll")} />}
    </ContentBox>
  );
}

/** Who has joined (presence) and the facilitator's step timer, shared through the heartbeat. */
function Room({ data }: { data: D }) {
  const t = useT();
  const { slug } = useApp();
  const { run } = useWrite();
  const here = usePresence(`session:${data.unit.id}`);
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => { const id = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(id); }, []);
  const left = here.timer ? timeLeft(new Date(here.timer.endsAt), new Date(now)) : null;
  return (
    <ContentBox boxKey="execution.session.room" title={t("session.room")} sub={here.people.length ? t("presence.here", { names: here.people.map((p) => p.name).join(", ") }) : t("session.alone")}>
      <div className="flex flex-col gap-3" data-room>
        <p className="m-0 text-sm text-fg" data-timer aria-live="polite">
          {here.timer ? (left!.seconds > 0 ? t("session.timer", { step: t(`session.stepName.${here.timer.step}`), left: left!.text }) : t("session.timeUp", { step: t(`session.stepName.${here.timer.step}`) })) : t("session.noTimer")}
        </p>
        <Roles data={data} roles={here.roles} people={here.people} />
        {canFacilitate(data.canCreate, here.roles?.meId ?? "", here.roles?.facilitatorId) && (
          <span className="flex flex-wrap gap-2">
            {SESSION_STEPS.map((m, i) => <Button key={i} size="sm" variant={here.timer?.step === i ? "primary" : "outline"} onClick={() => run(() => startStep(slug, data.unit.id, i))}>{t("session.start", { step: t(`session.stepName.${i}`), n: m })}</Button>)}
          </span>
        )}
      </div>
    </ContentBox>
  );
}

/** Step 5, link work and capacity (P14): planned hours of the linked initiatives against the team's capacity; amber above 85 %. */
function Capacity({ data }: { data: D }) {
  const t = useT();
  const c = data.capacity;
  return (
    <ContentBox boxKey="execution.session.capacity" title={t("session.capacity")} sub={t("session.capacitySub", { people: c.people, weeks: c.weeks, hours: c.perWeek })}>
      <div className="flex flex-col gap-3" data-capacity={c.tone}>
        <span className="flex items-center gap-3">
          <ProgressBar value={Math.min(100, c.pct)} status={c.tone === "on" ? "on_track" : c.tone === "risk" ? "at_risk" : "off_track"} width={320} label={t("session.capacityBar", { pct: c.pct })} />
          <b className="text-sm" style={{ color: `var(--st-${c.tone}-tx)` }}>{t("session.capacityLine", { planned: c.planned, capacity: c.capacity, pct: c.pct })}</b>
        </span>
        {c.work.length ? <ul className="m-0 flex list-none flex-col gap-1 p-0 text-sm text-fg-2">{c.work.map((w) => <li key={w.id}>{t("session.capacityWork", { title: w.title, hours: w.hours })}</li>)}</ul>
          : <p className="m-0 text-sm text-fg-muted">{t("session.capacityNone")}</p>}
      </div>
    </ContentBox>
  );
}

/** P14: facilitator (a lead names one from the team), scribe (anyone takes it) and the participants present; the scribe keeps notes. */
function Roles({ data, roles, people }: { data: D; roles?: { facilitatorId: string | null; scribeId: string | null; notes: string; meId: string }; people: { id: string; name: string }[] }) {
  const t = useT();
  const { slug } = useApp();
  const { run } = useWrite();
  const name = (id: string | null | undefined) => data.owners.find((o) => o.value === id)?.label ?? people.find((p) => p.id === id)?.name ?? (id === roles?.meId ? t("session.you") : null);
  const [notes, setNotes] = useState<string | null>(null);
  if (!roles) return null;
  const fac = canFacilitate(data.canCreate, roles.meId, roles.facilitatorId);
  const participants = people.filter((p) => p.id !== roles.facilitatorId && p.id !== roles.scribeId).map((p) => p.name);
  return (
    <div className="flex flex-col gap-3" data-session-roles>
      <p className="m-0 flex flex-wrap items-center gap-3 text-sm text-fg-2">
        <span data-role="facilitator">{t("session.facilitator", { name: name(roles.facilitatorId) ?? t("session.leads") })}</span>
        <span data-role="scribe">{t("session.scribe", { name: name(roles.scribeId) ?? t("session.nobody") })}</span>
        <span data-role="participants">{t("session.participants", { names: participants.join(", ") || t("session.nobody") })}</span>
      </p>
      <span className="flex flex-wrap items-center gap-2">
        {data.canCreate && <label className="flex items-center gap-2 text-sm text-fg-2">{t("session.pickFacilitator")}<Select width="sm" value={roles.facilitatorId ?? ""} placeholder={t("session.leads")} options={data.owners} onChange={(v) => run(() => setFacilitator(slug, data.unit.id, v || null))} /></label>}
        {roles.scribeId !== roles.meId && <Button size="sm" onClick={() => run(() => takeSessionScribe(slug, data.unit.id))}>{t("session.takeNotes")}</Button>}
      </span>
      {canWriteNotes(fac, roles.meId, roles.scribeId) ? <form className="flex flex-col gap-2" data-session-notes onSubmit={(e) => { e.preventDefault(); run(() => saveSessionNotes(slug, data.unit.id, notes ?? roles.notes)); }}>
        <Field label={t("session.notes")}><TextArea rows={3} maxLength={4000} value={notes ?? roles.notes} onChange={(e) => setNotes(e.target.value)} /></Field>
        <div><Button type="submit" size="sm">{t("session.saveNotes")}</Button></div>
      </form> : roles.notes ? <p className="m-0 whitespace-pre-wrap text-sm text-fg-2" data-session-notes>{roles.notes}</p> : null}
    </div>
  );
}
