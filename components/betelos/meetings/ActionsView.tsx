"use client";
import { useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { ContentBox } from "../ContentBox";
import { FilterBar } from "../FilterBar";
import { Button } from "../Button";
import { Icon } from "../Icon";
import { Select } from "../Field";
import { PersonAvatar } from "../PersonAvatar";
import { OverviewRow, OverviewPanel } from "../overview/OverviewBox";
import { BarList, MiniList } from "../overview/Charts";
import { ActionModal } from "./MeetingViews";
import { useApp, useT } from "../Strings";
import { useWrite } from "../useWrite";
import { useItem } from "../drawer/useItem";
import { cn } from "../cn";
import { addAction, setActionStatus, actionToTask, proposeDecision, setDecider, finalizeDecision } from "@/lib/db/meetingActions";
import { voteDecision } from "@/lib/db/inboxActions";
import type { ActionsVM } from "@/lib/db/meetings";

type Act = ActionsVM["actions"][number];
type Dec = ActionsVM["decisions"][number];
const AF = ["open", "mine", "done", "all"] as const;
const DF = ["proposed", "approved", "rejected", "deferred", "all"] as const;
const TONE: Record<string, string> = { proposed: "var(--cat-6)", approved: "var(--st-on-dot)", rejected: "var(--st-off-dot)", deferred: "var(--st-ns-dot)" };
const short = (d: string) => new Date(`${d}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });

/** Filters (Actions: open, mine, done, all; Decisions: to vote, approved, …) live in the URL so the overview can set them. */
function useFilters() {
  const params = useSearchParams(); const router = useRouter(); const path = usePathname();
  const af = (AF as readonly string[]).includes(params.get("af") ?? "") ? params.get("af")! : "open";
  const df = (DF as readonly string[]).includes(params.get("df") ?? "") ? params.get("df")! : "proposed";
  const set = (k: "af" | "df", v: string) => { const q = new URLSearchParams(params); if (v === (k === "af" ? "open" : "proposed")) q.delete(k); else q.set(k, v); router.replace(`${path}?${q}`, { scroll: false }); };
  return { af, df, set };
}

/** Actions & decisions overview (prototype ov mactions): actions open / overdue / done, decisions by state, overdue actions. */
export function ActionsOverview({ d }: { d: ActionsVM }) {
  const t = useT();
  const { open } = useItem();
  const { af, df, set } = useFilters();
  const op = d.actions.filter((a) => a.status === "open"), od = op.filter((a) => a.due && a.due < d.today);
  const amx = Math.max(1, op.length, d.actions.length - op.length);
  const n = (s: string) => d.decisions.filter((x) => x.status === s).length;
  const dmx = Math.max(1, ...["proposed", "approved", "rejected", "deferred"].map(n));
  return (
    <OverviewRow>{[
      <OverviewPanel key="a" title={t("act.ov.actions")}><BarList rows={[
        { id: "open", name: t("act.ov.open"), value: (op.length / amx) * 100, text: String(op.length), color: "var(--ov-on)", pressed: af === "open" },
        { id: "overdue", name: t("act.ov.overdue"), value: (od.length / amx) * 100, text: String(od.length), color: "var(--ov-off)" },
        { id: "done", name: t("act.ov.done"), value: ((d.actions.length - op.length) / amx) * 100, text: String(d.actions.length - op.length), color: "var(--ov-good)", pressed: af === "done" },
      ]} onPick={(id) => set("af", id === "overdue" ? "open" : id)} pickLabel={(name) => t("iss.ov.show", { name })} /></OverviewPanel>,
      <OverviewPanel key="d" title={t("act.ov.decisions")}><BarList rows={["proposed", "approved", "rejected", "deferred"].map((s) => ({ id: s, name: t(`act.df.${s}`), value: (n(s) / dmx) * 100, text: String(n(s)), color: s === "proposed" ? "var(--ov-warn)" : s === "approved" ? "var(--ov-good)" : "var(--ov-track)", pressed: df === s }))}
        onPick={(id) => set("df", id)} pickLabel={(name) => t("iss.ov.show", { name })} /></OverviewPanel>,
      <OverviewPanel key="o" title={t("act.ov.overdueActions")}>{od.length ? <MiniList items={od.map((a) => ({ key: a.taskId ? `task:${a.taskId}` : a.id, name: a.title, meta: `${short(a.due!)} · ${d.people[a.ownerId ?? ""]?.name ?? ""}`, color: "var(--ov-off)" }))} onOpen={(k) => k.includes(":") && open(k)} /> : <p className="m-0 text-[13.5px] text-on-navy-2">{t("act.ov.noOverdue")}</p>}</OverviewPanel>,
    ]}</OverviewRow>
  );
}

/** Meetings › Actions & decisions (prototype vMActions): the actions list and the decisions with votes, side by side. */
export function ActionsView({ d }: { d: ActionsVM }) {
  const t = useT();
  const { slug } = useApp();
  const { run } = useWrite();
  const { open: openItem } = useItem();
  const { af, df, set } = useFilters();
  const [q, setQ] = useState("");
  const [add, setAdd] = useState<Record<string, string> | null>(null);
  const [prop, setProp] = useState("");
  const hit = (s: string) => !q || s.toLowerCase().includes(q.toLowerCase());
  const acts = d.actions.filter((a) => hit(`${a.title} ${d.people[a.ownerId ?? ""]?.name ?? ""}`) && (af === "all" || (af === "open" ? a.status === "open" : af === "mine" ? a.status === "open" && a.ownerId === d.me : a.status === "done")))
    .sort((a, b) => (a.due ?? "9").localeCompare(b.due ?? "9"));
  const decs = d.decisions.filter((x) => hit(x.title) && (df === "all" || x.status === df));
  const overdue = acts.filter((a) => a.status === "open" && a.due && a.due < d.today).length;
  const people = Object.entries(d.people).map(([value, p]) => ({ value, label: p.name }));
  const Av = ({ id }: { id: string | null }) => { const p = id ? d.people[id] : null; return p ? <PersonAvatar initials={p.initials} color={p.color} size={22} /> : null; };
  const ActRow = ({ a }: { a: Act }) => {
    const done = a.status === "done", od = !done && !!a.due && a.due < d.today;
    return (
      <div data-action={a.title} className="flex items-center gap-3 border-b border-bd-2 py-3">
        <button type="button" role="checkbox" aria-checked={done} aria-label={t(done ? "mw.reopen" : "mw.complete", { name: a.title })} onClick={() => run(() => setActionStatus(slug, a.id, done ? "open" : "done"))}
          className={cn("grid h-5 w-5 shrink-0 place-items-center rounded-[5px] border-2", done ? "border-[var(--st-on-dot)] bg-[var(--st-on-dot)] text-white" : "border-ibd bg-white")}>{done && <Icon name="check" size={13} />}</button>
        <span className="flex min-w-0 flex-1 flex-col">
          <b className={cn("text-[14.5px] font-semibold text-ink", done && "text-mut line-through")}>{a.title}</b>
          <span className="text-[13px] text-t2">{a.meeting || t("act.noMeeting")}{a.taskId && <> · <button type="button" onClick={() => openItem(`task:${a.taskId}`)} className="font-semibold text-navy hover:underline">{t("act.workItemLink")}</button></>}</span>
        </span>
        <Av id={a.ownerId} />
        <span className={cn("whitespace-nowrap text-[13px]", od ? "font-semibold" : "text-mut")} style={od ? { color: "var(--st-off-tx)" } : undefined}>{a.due ? (od ? t("mw.overdueOn", { date: short(a.due) }) : short(a.due)) : ""}</span>
        {!a.taskId && !done && <Button aria-label={t("act.toWorkItemFor", { name: a.title })} title={t("act.toWorkItemHint")} onClick={() => run(() => actionToTask(slug, a.id))}>{t("act.toWorkItem")}</Button>}
      </div>
    );
  };
  const DecCard = ({ x }: { x: Dec }) => {
    const v = Object.values(x.votes);
    const f = v.filter((y) => y === "for").length, ag = v.filter((y) => y === "against").length, ab = v.filter((y) => y === "abstain").length;
    const tot = Math.max(1, x.voters, v.length), mine = x.votes[d.me];
    const canFinal = d.canDecide || x.ownerId === d.me;
    return (
      <div data-decision={x.title} className="flex flex-col gap-2 rounded-box border border-bd border-l-4 p-3" style={{ borderLeftColor: TONE[x.status] }}>
        <div className="flex items-start gap-2">
          <span className="flex-1"><b className="block text-[15px] text-ink">{x.title}</b>
            <span className="text-[13px] text-t2">{t("act.proposedBy", { name: d.people[x.proposedBy ?? ""]?.name ?? "—", date: short(x.proposed) })} · {x.ownerId ? <b>{t("act.decides", { name: d.people[x.ownerId]?.name ?? "" })}</b> : <span style={{ color: "var(--st-off-tx)" }}>{t("act.noDecider")}</span>}{x.due && x.status === "proposed" ? ` · ${t("act.by", { date: short(x.due) })}` : ""}{x.meeting ? ` · ${x.meeting}` : ""}</span></span>
          <span className="whitespace-nowrap rounded-full px-2 py-0.5 text-[12px] font-semibold" style={{ background: "var(--soft)", color: TONE[x.status] }}>{t(`decision.${x.status}`)}</span>
        </div>
        <span aria-hidden className="flex h-1.5 overflow-hidden rounded-full bg-soft"><i style={{ width: `${(f / tot) * 100}%`, background: "var(--st-on-dot)" }} /><i style={{ width: `${(ag / tot) * 100}%`, background: "var(--st-off-dot)" }} /><i style={{ width: `${(ab / tot) * 100}%`, background: "var(--st-ns-dot)" }} /></span>
        <span className="text-[13px] text-t2">{t("act.tally", { f, a: ag, ab })}{x.voters ? ` · ${t("act.notVoted", { n: Math.max(0, x.voters - v.length) })}` : ""}</span>
        {x.status === "proposed" ? (
          <div className="flex flex-wrap items-center gap-2">
            {(["for", "against", "abstain"] as const).map((c) => <Button key={c} aria-pressed={mine === c} className={cn(mine === c && "bg-sel")} onClick={() => run(() => voteDecision(slug, x.id, c))}>{t(`act.vote.${c}`)}</Button>)}
            <Select aria-label={t("act.decider", { name: x.title })} className="w-[150px]" options={people} placeholder={t("act.deciderPh")} value={x.ownerId ?? ""} onChange={(v2) => run(() => setDecider(slug, x.id, v2 || null))} />
            {canFinal && (["approved", "rejected", "deferred"] as const).map((s) => <Button key={s} onClick={() => run(() => finalizeDecision(slug, x.id, s))}>{t(`act.final.${s}`)}</Button>)}
          </div>
        ) : canFinal && <button type="button" onClick={() => run(() => finalizeDecision(slug, x.id, "proposed"))} className="self-start text-[13px] font-semibold text-navy hover:underline">{t("act.reopen")}</button>}
        {v.length > 0 && <span className="flex gap-1">{Object.entries(x.votes).map(([p, c]) => <span key={p} title={`${d.people[p]?.name ?? ""}: ${t(`act.vote.${c}`)}`} className="rounded-full ring-2" style={{ ["--tw-ring-color" as string]: c === "for" ? "var(--st-on-dot)" : c === "against" ? "var(--st-off-dot)" : "var(--st-ns-dot)" }}><Av id={p} /></span>)}</span>}
      </div>
    );
  };
  return (
    <ContentBox boxKey="actions-decisions" title={t("act.box")}
      bar={<FilterBar filterSetId="actions" placeholder={t("act.search")} q={q} onQ={setQ} values={{ af, df }} onValues={(v) => { if (v.af !== af) set("af", v.af ?? "open"); if (v.df !== df) set("df", v.df ?? "proposed"); }}
        inline={[{ key: "af", label: t("act.actions"), options: AF.map((x) => ({ value: x, label: t(`act.af.${x}`) })) }, { key: "df", label: t("act.decisions"), options: DF.map((x) => ({ value: x, label: t(`act.df.${x}`) })) }]}
        count={t("act.count", { a: acts.length, d: decs.length })} action={<Button variant="primary" onClick={() => setAdd({ title: "", ownerId: d.me, due: "" })}>{t("act.new")}</Button>} />}>
      <div className="grid grid-cols-2 items-start gap-4 pt-3">
        <section aria-label={t("act.actions")} className="rounded-box border border-bd p-4">
          <h3 className="m-0 mb-1 flex items-center justify-between text-[16px] font-bold">{t("act.actionsN", { n: acts.length })}{overdue > 0 && <span className="text-[13.5px] font-semibold" style={{ color: "var(--st-off-tx)" }}>{t("act.overdueN", { n: overdue })}</span>}</h3>
          {acts.map((a) => <ActRow key={a.id} a={a} />)}
          {!acts.length && <p className="m-0 py-4 text-mut">{t("act.noActions")}</p>}
        </section>
        <section aria-label={t("act.decisions")} className="flex flex-col gap-3 rounded-box border border-bd p-4">
          <h3 className="m-0 text-[16px] font-bold">{t("act.decisionsN", { n: decs.length })}</h3>
          <form className="flex items-center gap-2" onSubmit={async (e) => { e.preventDefault(); if (!prop.trim()) return; const r = await run(() => proposeDecision(slug, prop)); if (r.ok) setProp(""); }}>
            <span aria-hidden className="rounded-md px-2 py-1 text-[12px] font-bold uppercase text-white" style={{ background: "var(--cat-6)" }}>{t("act.propose")}</span>
            <input aria-label={t("act.decisionLabel")} value={prop} onChange={(e) => setProp(e.target.value)} placeholder={t("act.proposePh")} className="h-10 flex-1 rounded-btn border border-ibd px-3 text-[15px] outline-none focus:border-navy focus:ring-2 focus:ring-sel" />
            <Button variant="primary" type="submit">{t("act.propose")}</Button>
          </form>
          {decs.map((x) => <DecCard key={x.id} x={x} />)}
          {!decs.length && <p className="m-0 py-4 text-mut">{t("act.noDecisions")}</p>}
        </section>
      </div>
      {add && <ActionModal people={d.people} values={add} onChange={setAdd} onClose={() => setAdd(null)} onSave={async () => { const r = await run(() => addAction(slug, { title: add.title ?? "", ownerId: add.ownerId || null, due: add.due || null, meetingId: null })); if (r.ok) setAdd(null); }} />}
    </ContentBox>
  );
}
