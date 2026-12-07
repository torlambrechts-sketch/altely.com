"use client";
import { useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { ContentBox } from "../ContentBox";
import { FilterBar, type FilterValues } from "../FilterBar";
import { ViewSwitch } from "../ViewSwitch";
import { KanbanBoard } from "../KanbanBoard";
import { Button } from "../Button";
import { Icon } from "../Icon";
import { Modal } from "../Modal";
import { Field, Select, TextInput } from "../Field";
import { OverviewRow, OverviewPanel } from "../overview/OverviewBox";
import { BarList, MiniList } from "../overview/Charts";
import { useApp, useT } from "../Strings";
import { useWrite } from "../useWrite";
import { useItem } from "../drawer/useItem";
import { cn } from "../cn";
import { raiseIssue, setIssuePriority, voteIssue, solveIssue } from "@/lib/db/meetingActions";
import { addDays } from "@/lib/domain/myWork";
import type { IssuesVM } from "@/lib/db/meetings";

type Issue = IssuesVM["issues"][number];
const DAY = 864e5;

/** The Issues filter (Show) lives in the URL so the overview can set it. */
function useShow() {
  const params = useSearchParams(); const router = useRouter(); const path = usePathname();
  const show = ["open", "solved", "all"].includes(params.get("show") ?? "") ? params.get("show")! : "open";
  return { show, setShow: (v: string) => { const q = new URLSearchParams(params); if (v === "open") q.delete("show"); else q.set("show", v); router.replace(`${path}?${q}`, { scroll: false }); }, params };
}

/** Issues overview (prototype ov missues): open and solved, open by meeting, most votes. */
export function IssuesOverview({ d }: { d: IssuesVM }) {
  const t = useT();
  const { open } = useItem();
  const { show, setShow } = useShow();
  const op = d.issues.filter((x) => x.status === "open"), sv = d.issues.filter((x) => x.status === "solved");
  const mx = Math.max(1, op.length, sv.length);
  const by = d.templates.map((tp) => ({ id: tp.id, name: tp.name, n: op.filter((x) => x.templateId === tp.id).length })).filter((x) => x.n).sort((a, b) => b.n - a.n).slice(0, 5);
  const bmx = Math.max(1, ...by.map((x) => x.n));
  return (
    <OverviewRow>{[
      <OverviewPanel key="os" title={t("iss.ov.openSolved")}><BarList rows={[{ id: "open", name: t("issStatus.open"), value: (op.length / mx) * 100, text: String(op.length), color: "var(--ov-warn)", pressed: show === "open" }, { id: "solved", name: t("issStatus.solved"), value: (sv.length / mx) * 100, text: String(sv.length), color: "var(--ov-good)", pressed: show === "solved" }]} onPick={setShow} pickLabel={(name) => t("iss.ov.show", { name })} /></OverviewPanel>,
      <OverviewPanel key="by" title={t("iss.ov.byMeeting")}><BarList rows={by.map((x) => ({ id: x.id, name: x.name, value: (x.n / bmx) * 100, text: String(x.n), color: "var(--ov-on)" }))} /></OverviewPanel>,
      <OverviewPanel key="votes" title={t("iss.ov.votes")}><MiniList items={[...op].sort((a, b) => b.votes.length - a.votes.length).slice(0, 5).map((x) => ({ key: `issue:${x.id}`, name: x.title, meta: t("iss.votesBy", { n: x.votes.length, name: d.people[x.raisedBy ?? ""]?.name ?? "" }), color: "var(--ov-warn)" }))} onOpen={open} /></OverviewPanel>,
    ]}</OverviewRow>
  );
}

/** Meetings › Issues (prototype vIssues): Ranked list or Board; quick add; priority 1–3, votes, Discuss and Solve on each open issue. */
export function IssuesView({ d }: { d: IssuesVM }) {
  const t = useT();
  const { slug } = useApp();
  const { run } = useWrite();
  const { open: openItem, isSelected } = useItem();
  const { show, setShow } = useShow();
  const [view, setView] = useState("list");
  const [q, setQ] = useState("");
  const [f, setF] = useState<FilterValues>({});
  const [qa, setQa] = useState("");
  const [raise, setRaise] = useState<Record<string, string> | null>(null);
  const [solve, setSolve] = useState<{ id: string; title: string; solution: string; todo: boolean; ownerId: string; due: string; decision: boolean } | null>(null);
  const all = d.issues.filter((x) => (!q || x.title.toLowerCase().includes(q.toLowerCase())) && (!f.meeting || x.templateId === f.meeting));
  const open = all.filter((x) => x.status === "open"), solved = all.filter((x) => x.status === "solved");
  const list = show === "open" ? open : show === "solved" ? solved : [...open, ...solved];
  const ago = (at: number) => { const n = Math.round((Date.parse(`${d.today}T12:00:00Z`) - at) / DAY); return n <= 0 ? t("iss.today") : t("iss.daysAgo", { n }); };
  const when = (x: number) => new Date(x).toLocaleDateString("en-GB", { day: "numeric", month: "short" });
  const Row = ({ x, i, compact }: { x: Issue; i: number; compact?: boolean }) => {
    const mine = x.votes.includes(d.me), done = x.status === "solved";
    return (
      <div data-issue={x.title} className={cn("flex items-center gap-3 border-b border-bd-2 px-2 py-3", isSelected(`issue:${x.id}`) && "bg-sel")}>
        <span className={cn("grid h-7 w-7 shrink-0 place-items-center rounded-full text-[13px] font-bold", done ? "text-white" : "bg-[var(--st-risk-bg)] text-[var(--st-risk-tx)]")} style={done ? { background: "var(--st-on-dot)" } : undefined}>{done ? <Icon name="check" size={14} /> : i + 1}</span>
        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
          <button type="button" onClick={() => openItem(`issue:${x.id}`)} className="text-left text-[15px] font-semibold text-ink hover:text-navy">{x.title}</button>
          <span className="text-[13px] text-t2">{d.people[x.raisedBy ?? ""]?.name} · {ago(x.at)}{done && x.solvedAt ? ` · ${t("iss.solvedOn", { date: when(x.solvedAt) })}` : ""}</span>
          {done && x.solution && <span className="text-[13px]" style={{ color: "var(--st-on-tx)" }}>{x.solution}</span>}
        </span>
        {!done && <>
          <span role="group" aria-label={t("iss.priority")} className="inline-flex overflow-hidden rounded-btn border border-bd">{[1, 2, 3].map((n) => (
            <button key={n} type="button" aria-pressed={x.rank === n} aria-label={t("iss.setTop", { n, name: x.title })} title={t("iss.setTop", { n, name: x.title })} onClick={() => run(() => setIssuePriority(slug, x.id, n))}
              className={cn("h-8 w-8 border-r border-bd text-[13px] font-semibold last:border-r-0", x.rank === n ? "text-white" : "bg-white text-ink hover:bg-soft")} style={x.rank === n ? { background: "var(--st-off-dot)" } : undefined}>{n}</button>))}</span>
          <button type="button" aria-pressed={mine} aria-label={`${x.votes.length} · ${t(mine ? "iss.unvote" : "iss.vote", { name: x.title })}`} onClick={() => run(() => voteIssue(slug, x.id))}
            className={cn("inline-flex h-8 items-center gap-1 rounded-btn border px-2.5 text-[13px] font-semibold", mine ? "border-navy bg-sel text-navy" : "border-bd text-ink hover:bg-soft")}><Icon name="arrow-up" size={13} />{x.votes.length}</button>
          {!compact && <Button onClick={() => openItem(`issue:${x.id}`)}>{t("iss.discuss")}</Button>}
          <Button variant="primary" aria-label={`${t("iss.solve")} ${x.title}`} onClick={() => setSolve({ id: x.id, title: x.title, solution: "", todo: true, ownerId: x.raisedBy ?? "", due: addDays(d.today, 7), decision: false })}>{t("iss.solve")}</Button>
        </>}
      </div>
    );
  };
  const people = Object.entries(d.people).map(([value, p]) => ({ value, label: p.name }));
  return (
    <ContentBox boxKey="issues" title={t("iss.box")} sub={t(view === "list" ? "iss.view.list" : "iss.view.board")}
      actions={<ViewSwitch label={t("iss.box")} options={[{ value: "list", label: t("iss.view.list") }, { value: "board", label: t("iss.view.board") }]} value={view} onChange={setView} />}
      bar={<FilterBar filterSetId="issues" placeholder={t("iss.search")} q={q} onQ={setQ} values={{ ...f, show }} onValues={(v) => { if (v.show && v.show !== show) setShow(v.show); setF({ meeting: v.meeting ?? "" }); }}
        inline={[{ key: "show", label: t("mtg.show"), options: ["open", "solved", "all"].map((x) => ({ value: x, label: t(`iss.show.${x}`) })) }]}
        filters={[{ key: "meeting", label: t("iss.meeting"), options: d.templates.map((x) => ({ value: x.id, label: x.name })) }]}
        count={t("iss.count", { open: open.length, solved: solved.length })}
        action={<Button variant="primary" onClick={() => setRaise({ title: "", templateId: d.templates.find((x) => x.name)?.id ?? "", rank: "0" })}>{t("iss.raise")}</Button>} />}>
      <form className="my-3 flex items-center gap-2" onSubmit={async (e) => { e.preventDefault(); if (!qa.trim()) return; const r = await run(() => raiseIssue(slug, qa)); if (r.ok) setQa(""); }}>
        <span aria-hidden className="rounded-md px-2 py-1 text-[12px] font-bold uppercase text-white" style={{ background: "var(--st-risk-tx)" }}>{t("iss.label")}</span>
        <input aria-label={t("iss.new")} value={qa} onChange={(e) => setQa(e.target.value)} placeholder={t("iss.qaPh")} className="h-10 flex-1 rounded-btn border border-ibd px-3 text-[15px] outline-none focus:border-navy focus:ring-2 focus:ring-sel" />
        <Button variant="primary" type="submit">{t("mw.qa.add")}</Button>
      </form>
      {view === "list" && <div data-testid="issues-list">{list.map((x, i) => <Row key={x.id} x={x} i={i} />)}{!list.length && <p className="py-8 text-center text-mut">{t("iss.empty")}</p>}</div>}
      {view === "board" && <KanbanBoard label={t("iss.box")} cards={[...open, ...solved.slice(0, 12)]} cardKey={(x) => x.id} column={(x) => (x.status === "solved" ? "solved" : x.rank ? "top" : "open")}
        columns={[{ value: "top", label: t("iss.col.top"), tone: "off" }, { value: "open", label: t("iss.col.open"), tone: "risk" }, { value: "solved", label: t("iss.col.solved"), tone: "done" }]}
        renderCard={(x) => <div className="-mx-2"><Row x={x} i={open.indexOf(x)} compact /></div>} />}
      {raise && (
        <Modal open onOpenChange={(o) => !o && setRaise(null)} title={t("iss.newTitle")} actions={<><Button onClick={() => setRaise(null)}>{t("common.cancel")}</Button><Button variant="primary" onClick={async () => { const r = await run(() => raiseIssue(slug, { title: raise.title!, templateId: raise.templateId || null, rank: Number(raise.rank) })); if (r.ok) setRaise(null); }}>{t("iss.add")}</Button></>}>
          <Field label={t("iss.issue")}><TextInput autoFocus value={raise.title} onChange={(e) => setRaise({ ...raise, title: e.target.value })} /></Field>
          <div className="grid grid-cols-2 gap-4">
            <Field label={t("iss.meeting")}><Select options={d.templates.map((x) => ({ value: x.id, label: x.name }))} value={raise.templateId ?? ""} onChange={(v) => setRaise({ ...raise, templateId: v })} /></Field>
            <Field label={t("iss.priority")}><Select options={[0, 1, 2, 3].map((n) => ({ value: String(n), label: n ? t("iss.topN", { n }) : t("iss.notSet") }))} value={raise.rank ?? "0"} onChange={(v) => setRaise({ ...raise, rank: v })} /></Field>
          </div>
        </Modal>
      )}
      {solve && (
        <Modal open onOpenChange={(o) => !o && setSolve(null)} title={t("iss.solveTitle")} actions={<><Button onClick={() => setSolve(null)}>{t("common.cancel")}</Button><Button variant="primary" onClick={async () => { const r = await run(() => solveIssue(slug, solve.id, { solution: solve.solution, todo: solve.todo ? { ownerId: solve.ownerId || null, due: solve.due || null } : null, decision: solve.decision })); if (r.ok) setSolve(null); }}>{t("iss.markSolved")}</Button></>}>
          <p className="m-0 text-[14px] text-t2">{solve.title}</p>
          <Field label={t("iss.solutionQ")}><textarea autoFocus rows={3} value={solve.solution} onChange={(e) => setSolve({ ...solve, solution: e.target.value })} className="rounded-btn border border-ibd p-3 text-[15px] outline-none focus:border-navy focus:ring-2 focus:ring-sel" /></Field>
          <label className="flex items-center gap-2 text-[14.5px]"><input type="checkbox" checked={solve.todo} onChange={(e) => setSolve({ ...solve, todo: e.target.checked })} />{t("iss.createTodo")}</label>
          {solve.todo && <div className="grid grid-cols-2 gap-4"><Field label={t("plan.f.owner")}><Select options={people} value={solve.ownerId} onChange={(v) => setSolve({ ...solve, ownerId: v })} /></Field><Field label={t("plan.f.due")}><TextInput type="date" value={solve.due} onChange={(e) => setSolve({ ...solve, due: e.target.value })} /></Field></div>}
          <label className="flex items-center gap-2 text-[14.5px]"><input type="checkbox" checked={solve.decision} onChange={(e) => setSolve({ ...solve, decision: e.target.checked })} />{t("iss.recordDecision")}</label>
        </Modal>
      )}
    </ContentBox>
  );
}
