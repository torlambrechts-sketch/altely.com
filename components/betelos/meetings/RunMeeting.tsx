"use client";
import { useState } from "react";
import { ContentBox } from "../ContentBox";
import { DataTable } from "../DataTable";
import { StatusPill } from "../StatusPill";
import { StrategyChip } from "../StrategyChip";
import { PersonAvatar } from "../PersonAvatar";
import { Button } from "../Button";
import { TextInput } from "../Field";
import { useApp, useT } from "../Strings";
import { useWrite } from "../useWrite";
import { ScorecardView, ActionModal } from "./MeetingViews";
import { saveMeetingNotes, setMeetingStatus, addAction, addMeetingDecision, setActionStatus } from "@/lib/db/meetingActions";
import type { MeetingVM } from "@/lib/db/meetings";

/** Run a meeting: agenda, scorecard, KPIs, key results needing attention, actions, decisions, notes and the series' history. */
export function RunMeeting({ d }: { d: MeetingVM }) {
  const t = useT();
  const { slug } = useApp();
  const { run } = useWrite();
  const [notes, setNotes] = useState(d.meeting.notes);
  const [add, setAdd] = useState<Record<string, string> | null>(null);
  const [decision, setDecision] = useState("");
  const who = (id: string | null) => { const p = id ? d.people[id] : null; return p ? <span className="flex items-center gap-2"><PersonAvatar initials={p.initials} color={p.color} size={22} />{p.name}</span> : "—"; };
  return (
    <>
      <div data-testid="meeting-strip" className="mb-4 flex items-center gap-3 rounded-box border border-bd bg-white px-4 py-3 shadow-box">
        <StatusPill status={d.meeting.status === "held" ? "completed" : "not_started"} label={t(`mtgStatus.${d.meeting.status}`)} />
        <span className="text-t2">{new Date(d.meeting.date).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" })}{d.meeting.time ? ` · ${d.meeting.time}` : ""} · {t("mtg.mins", { n: d.meeting.minutes })}</span>
        <span className="text-t2">{t("mtg.chair")}: {who(d.meeting.chairId)}</span>
        {d.meeting.status !== "held" && <Button variant="primary" className="ml-auto" onClick={() => run(() => setMeetingStatus(slug, d.meeting.id, "held"))}>{t("mtg.markHeld")}</Button>}
      </div>
      <ContentBox boxKey="run-agenda" title={t("mtg.agenda")} sub={t("mtg.mins", { n: d.agenda.reduce((s, a) => s + a.minutes, 0) })}>
        <ol data-testid="agenda" className="m-0 flex list-none flex-col p-0 pt-2">
          {d.agenda.map((a, i) => (
            <li key={i} className="grid grid-cols-[28px_1fr_auto_auto] items-center gap-3 border-b border-bd-2 py-2.5 last:border-0">
              <b className="text-navy">{i + 1}</b><span className="font-semibold">{a.title}</span>
              <span className="rounded bg-soft px-2 py-0.5 text-[12.5px] text-t2">{t(`agKind.${a.kind}`)}{a.source ? ` · ${t(`agSource.${a.source}`)}` : ""}</span>
              <span className="text-[13px] text-mut">{t("mtg.mins", { n: a.minutes })}</span>
            </li>
          ))}
        </ol>
      </ContentBox>
      <ScorecardView weeks={d.scorecard[0]?.cells.map((_, i) => String(i)) ?? []} rows={d.scorecard} people={d.people} />
      <ContentBox boxKey="run-kpis" title={t("health.view.kpis")}>
        <DataTable label={t("health.view.kpis")} rows={d.kpis} rowKey={(k) => k.id} columns={[
          { key: "n", header: t("health.kpi"), cell: (k) => <b className="font-semibold">{k.name}</b> },
          { key: "v", header: t("ck.value"), align: "right", cell: (k) => `${k.value}${k.unitLabel === "%" ? " %" : k.unitLabel ? ` ${k.unitLabel}` : ""}` },
          { key: "t", header: t("plan.f.target"), align: "right", cell: (k) => `${k.target}${k.unitLabel === "%" ? " %" : k.unitLabel ? ` ${k.unitLabel}` : ""}` },
          { key: "s", header: t("plan.col.status"), cell: (k) => <StatusPill status={k.status} dot label={t(`kpiStatus.${k.status}`)} /> },
        ]} />
      </ContentBox>
      <ContentBox boxKey="run-krs" title={t("mtg.krsAttention")} sub={t("plan.items", { n: d.krs.length })}>
        <DataTable label={t("mtg.krsAttention")} rows={d.krs} rowKey={(k) => k.id} columns={[
          { key: "n", header: t("plan.type.key_result"), cell: (k) => <b className="font-semibold">{k.name}</b> },
          { key: "o", header: t("plan.col.owner"), cell: (k) => who(k.ownerId) },
          { key: "s", header: t("plan.col.status"), cell: (k) => <StatusPill status={k.status} dot label={`${t(`status.${k.status}`)} · ${k.progress} %`} /> },
        ]} />
      </ContentBox>
      <ContentBox boxKey="run-actions" title={t("mtg.actions")} sub={t("plan.items", { n: d.actions.length })} actions={<Button variant="primary" onClick={() => setAdd({ title: "", ownerId: "", due: "" })}>{t("mtg.addAction")}</Button>}>
        <DataTable label={t("mtg.actions")} rows={d.actions} rowKey={(a) => a.id} columns={[
          { key: "t", header: t("mtg.action"), cell: (a) => <b className={`font-semibold ${a.status === "done" ? "text-mut line-through" : ""}`}>{a.title}</b> },
          { key: "o", header: t("plan.col.owner"), cell: (a) => who(a.ownerId) },
          { key: "d", header: t("plan.f.due"), cell: (a) => a.due ?? "—" },
          { key: "s", header: "", cell: (a) => <Button variant="ghost" onClick={() => run(() => setActionStatus(slug, a.id, a.status === "open" ? "done" : "open"))}>{t(a.status === "open" ? "act.markDone" : "act.reopen")}</Button> },
        ]} />
      </ContentBox>
      <ContentBox boxKey="run-decisions" title={t("health.view.decisions")}>
        <ul className="m-0 flex list-none flex-col gap-2 p-0 pt-2">{d.decisions.map((x) => <li key={x.id} className="flex items-center gap-2"><StrategyChip kind={x.status === "approved" ? "approved" : "sent"} label={t(`decision.${x.status}`)} />{x.title}</li>)}</ul>
        <div className="mt-3 flex gap-2"><TextInput aria-label={t("mtg.newDecision")} placeholder={t("mtg.newDecision")} value={decision} onChange={(e) => setDecision(e.target.value)} /><Button onClick={async () => { const r = await run(() => addMeetingDecision(slug, d.meeting.id, decision)); if (r.ok) setDecision(""); }}>{t("common.add")}</Button></div>
      </ContentBox>
      <ContentBox boxKey="run-notes" title={t("mtg.notes")} actions={<Button onClick={() => run(() => saveMeetingNotes(slug, d.meeting.id, notes))}>{t("common.save")}</Button>}>
        <textarea aria-label={t("mtg.notes")} rows={5} value={notes} onChange={(e) => setNotes(e.target.value)} className="mt-2 w-full rounded-btn border border-ibd p-3 text-[15px] outline-none focus:border-navy" />
      </ContentBox>
      <ContentBox boxKey="run-history" title={t("mtg.history")}>
        <DataTable label={t("mtg.history")} rows={d.history} rowKey={(h) => h.id} columns={[
          { key: "d", header: t("mtg.date"), cell: (h) => new Date(h.date).toLocaleDateString("en-GB", { day: "numeric", month: "short" }) },
          { key: "s", header: t("plan.col.status"), cell: (h) => <StatusPill status={h.status === "held" ? "completed" : "not_started"} label={t(`mtgStatus.${h.status}`)} /> },
          { key: "r", header: t("mtg.rating"), align: "right", cell: (h) => h.rating ?? "—" },
          { key: "n", header: t("mtg.notes"), cell: (h) => <span className="text-t2">{h.notes || "—"}</span> },
        ]} />
      </ContentBox>
      {add && <ActionModal people={d.people} values={add} onChange={setAdd} onClose={() => setAdd(null)} onSave={async () => { const r = await run(() => addAction(slug, { title: add.title ?? "", ownerId: add.ownerId || null, due: add.due || null, meetingId: d.meeting.id })); if (r.ok) setAdd(null); }} />}
    </>
  );
}
