"use client";
import { useEffect, useRef, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { ContentBox } from "../ContentBox";
import { FilterBar, type FilterValues } from "../FilterBar";
import { ViewSwitch } from "../ViewSwitch";
import { KanbanBoard } from "../KanbanBoard";
import { StatusPill } from "../StatusPill";
import { PersonAvatar } from "../PersonAvatar";
import { Button } from "../Button";
import { Icon } from "../Icon";
import { Modal } from "../Modal";
import { Select } from "../Field";
import { OverviewRow, OverviewPanel } from "../overview/OverviewBox";
import { BarList, MiniList } from "../overview/Charts";
import { MyWeek } from "../meetings/MeetingViews";
import { NewTaskModal } from "./NewTaskModal";
import { useApp, useT } from "../Strings";
import { useWrite } from "../useWrite";
import { useItem, useItemProps } from "../drawer/useItem";
import { cn } from "../cn";
import { addComment, saveTask } from "@/lib/db/peopleActions";
import { myGroups, statusCounts, addDays, MY_GROUPS, type MyGroup } from "@/lib/domain/myWork";
import { TASK_STATUSES, type TaskStatus } from "@/lib/domain/enums";
import type { MyWorkVM } from "@/lib/db/people";

type Task = MyWorkVM["tasks"][number];
const TONE: Record<TaskStatus, string> = { to_do: "ns", in_progress: "on", in_review: "risk", blocked: "off", done: "done" };
const BAR: Record<TaskStatus, string> = { to_do: "var(--white)", in_progress: "var(--ov-ini-in)", in_review: "var(--ov-ini-under)", blocked: "var(--ov-off)", done: "var(--ov-good)" };
const short = (d: string) => new Date(`${d}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });

/** My work overview (prototype mwOverview): my work by status, due in the next 7 days, overdue. */
export function MyWorkOverview({ d }: { d: MyWorkVM }) {
  const t = useT();
  const { open } = useItem();
  const openT = d.tasks.filter((x) => x.status !== "done");
  const wk = addDays(d.today, 7);
  const counts = statusCounts(d.tasks).filter((c) => c.status !== "blocked" || c.n);
  const mx = Math.max(1, ...counts.map((c) => c.n));
  const due = openT.filter((x) => x.due && x.due >= d.today && x.due <= wk).sort((a, b) => a.due!.localeCompare(b.due!));
  const over = openT.filter((x) => x.due && x.due < d.today).sort((a, b) => a.due!.localeCompare(b.due!));
  const items = (list: Task[], color: string) => list.map((x) => ({ key: `task:${x.id}`, name: x.name, meta: short(x.due!), color }));
  return (
    <OverviewRow>{[
      <OverviewPanel key="st" title={t("mw.ov.status")}><BarList rows={counts.map((c) => ({ id: c.status, name: t(`taskStatus.${c.status}`), value: Math.round((c.n / mx) * 100), text: String(c.n), color: BAR[c.status] }))} /></OverviewPanel>,
      <OverviewPanel key="due" title={t("mw.ov.due")}>{due.length ? <MiniList items={items(due, "var(--ov-risk)")} onOpen={open} /> : <p className="m-0 text-[13.5px] text-on-navy-2">{t("mw.ov.noDue")}</p>}</OverviewPanel>,
      <OverviewPanel key="over" title={t("mw.ov.overdue")}>{over.length ? <MiniList items={items(over, "var(--ov-off)")} onOpen={open} /> : <p className="m-0 text-[13.5px] text-on-navy-2">{t("mw.ov.noOverdue")}</p>}</OverviewPanel>,
    ]}</OverviewRow>
  );
}

const DUE = ["overdue", "week", "later", "none"] as const;

/**
 * Work › My work (prototype vMyWork): List (grouped: today's focus, overdue, due this week, later, no due date, done in the last 7 days),
 * Kanban or Week planner; the context ribbon (stand-up, sprint, workspace, mentions), quick add and mentions with Reply.
 */
export function MyWorkView({ d, week }: { d: MyWorkVM; week?: React.ComponentProps<typeof MyWeek> }) {
  const t = useT();
  const { slug } = useApp();
  const { run } = useWrite();
  const router = useRouter(); const path = usePathname(); const params = useSearchParams();
  const setParam = (k: string, v: string | null) => { const q = new URLSearchParams(params); if (v) q.set(k, v); else q.delete(k); router.replace(`${path}?${q}`, { scroll: false }); };
  const view = ["list", "kanban", "week"].includes(params.get("view") ?? "") ? params.get("view")! : "list";
  const [q, setQ] = useState("");
  const [f, setF] = useState<FilterValues>({});
  const [newTask, setNewTask] = useState<Record<string, string> | null>(null);
  const [showMen, setShowMen] = useState(true);
  const [qa, setQa] = useState("");
  const ctxOptions = [...d.sprints.map((s) => ({ value: `sp:${s.id}`, label: t("mw.inSprint", { name: s.name }) })), ...d.workspaces.map((w) => ({ value: `ws:${w.id}`, label: t("mw.inWorkspace", { name: w.name }) })), { value: "none", label: t("mw.personal") }];
  const [where, setWhere] = useState(ctxOptions[0]?.value ?? "none");
  const me = d.people[d.me];
  const first = me?.name.split(" ")[0] ?? "";
  const groups = myGroups(d.tasks, d.today);
  const dueOf = (x: Task): (typeof DUE)[number] | null => (x.status === "done" ? null : !x.due ? "none" : x.due < d.today ? "overdue" : x.due <= addDays(d.today, 6) ? "week" : "later");
  const pass = (x: Task) => (!q || x.name.toLowerCase().includes(q.toLowerCase())) && (!f.status || x.status === f.status) && (!f.due || dueOf(x) === f.due)
    && (!f.ctx || (f.ctx.startsWith("sp:") ? x.sprintId === f.ctx.slice(3) : x.workspaceId === f.ctx.slice(3)));
  const openN = d.tasks.filter((x) => x.status !== "done" && pass(x)).length;
  const write = (x: Task, v: Parameters<typeof saveTask>[2]) => run(() => saveTask(slug, x.id, v));
  const add = async () => {
    if (!qa.trim()) return;
    const r = await run(() => saveTask(slug, null, { name: qa.trim(), ownerId: d.me, sprintId: where.startsWith("sp:") ? where.slice(3) : null, workspaceId: where.startsWith("ws:") ? where.slice(3) : null, status: "to_do", priority: null, due: null }));
    if (r.ok) setQa("");
  };
  const label = (g: MyGroup) => t(`mw.g.${g}`);
  return (
    <ContentBox boxKey="my-work" title={t("work.my")} sub={t(`mw.view.${view}`)}
      actions={<ViewSwitch label={t("work.my")} options={["list", "kanban", "week"].map((v) => ({ value: v, label: t(`mw.view.${v}`) }))} value={view} onChange={(v) => setParam("view", v === "list" ? null : v)} />}
      bar={<FilterBar filterSetId="my-work" placeholder={t("mw.search")} q={q} onQ={setQ} values={{ ...f, as: d.me }} onValues={(v) => { if (v.as && v.as !== d.me) setParam("as", v.as); setF({ status: v.status ?? "", due: v.due ?? "", ctx: v.ctx ?? "" }); }}
        inline={[{ key: "as", label: t("mw.viewingAs"), options: Object.entries(d.people).map(([value, p]) => ({ value, label: p.name })) }]}
        filters={[
          { key: "status", label: t("plan.col.status"), options: TASK_STATUSES.map((s) => ({ value: s, label: t(`taskStatus.${s}`) })) },
          { key: "due", label: t("mw.f.due"), options: DUE.map((x) => ({ value: x, label: t(`mw.g.${x}`) })) },
          { key: "ctx", label: t("mw.f.ctx"), options: ctxOptions.filter((o) => o.value !== "none") },
        ]}
        count={t("mw.openN", { n: openN })}
        action={<Button variant="primary" onClick={() => setNewTask({ name: "", ownerId: d.me, sprintId: d.sprints[0]?.id ?? "", workspaceId: "", status: "to_do", priority: "medium", due: "" })}>{t("mw.newTask")}</Button>} />}>
      <Ribbon d={d} showMen={showMen} onMen={() => setShowMen(!showMen)} />
      {view === "week" && week && <MyWeek {...week} />}
      {view === "kanban" && (
        <KanbanBoard label={t("work.my")} cards={d.tasks.filter((x) => pass(x) && (x.status !== "done" || groups.done.includes(x)))} cardKey={(x) => x.id} column={(x) => x.status}
          columns={TASK_STATUSES.map((s) => ({ value: s, label: t(`taskStatus.${s}`), tone: TONE[s] }))} onMove={(x, to) => write(x, { status: to as TaskStatus })}
          renderCard={(x) => <div data-task={x.name} className="flex flex-col gap-1.5 text-[14px]"><b className="font-semibold">{x.name}</b><Chips d={d} x={x} /><span className="flex justify-between text-[12.5px] text-mut"><span>{x.due ? short(x.due) : ""}</span><span>{x.estimate ? t("mw.pts", { n: x.estimate }) : ""}</span></span></div>} />
      )}
      {view === "list" && (
        <div className="flex flex-col gap-1 pt-2">
          <form className="mb-3 flex items-center gap-2" onSubmit={(e) => { e.preventDefault(); add(); }}>
            <input aria-label={t("mw.qa.label")} value={qa} onChange={(e) => setQa(e.target.value)} placeholder={t("mw.qa.ph", { name: first })} className="h-10 flex-1 rounded-btn border border-ibd px-3 text-[15px] outline-none focus:border-navy focus:ring-2 focus:ring-sel" />
            <Select aria-label={t("mw.qa.where")} className="w-[250px]" options={ctxOptions} value={where} onChange={setWhere} />
            <Button variant="primary" type="submit">{t("mw.qa.add")}</Button>
          </form>
          {MY_GROUPS.map((g) => { const list = groups[g].filter(pass); if (!list.length && g !== "focus") return null; return (
            <section key={g} aria-label={label(g)} data-group={g} className="mb-2">
              <h3 className="kicker m-0 mb-1 mt-2">{label(g)} <span className="ml-1 text-mut">{list.length}</span></h3>
              {list.map((x) => <Row key={x.id} d={d} x={x} write={write} />)}
              {!list.length && <p className="m-0 py-2 text-[14px] text-mut">{t("mw.focusHint")}</p>}
            </section>); })}
          {showMen && <Mentions d={d} />}
        </div>
      )}
      {view !== "list" && showMen && <Mentions d={d} />}
      {newTask && <NewTaskModal initial={newTask} onClose={() => setNewTask(null)} people={d.people} workspaces={Object.entries(d.names.workspaces).map(([id, name]) => ({ id, name }))} sprints={Object.entries(d.names.sprints).map(([id, name]) => ({ id, name }))} />}
    </ContentBox>
  );
}

/** Sprint and workspace chips on a task. */
function Chips({ d, x }: { d: MyWorkVM; x: Task }) {
  const sp = x.sprintId ? d.names.sprints[x.sprintId] : null, ws = x.workspaceId ? d.names.workspaces[x.workspaceId] : null;
  if (!sp && !ws) return null;
  return <span className="flex flex-wrap gap-1.5">{sp && <span className="rounded-md bg-sel px-2 py-0.5 text-[12.5px] font-semibold text-navy">{sp.split(" · ").pop()}</span>}{ws && <span className="rounded-md px-2 py-0.5 text-[12.5px] font-semibold" style={{ background: "var(--st-risk-bg)", color: "var(--st-risk-tx)" }}>{ws}</span>}</span>;
}

/** One task row (prototype myRow): done box, name and chips, due, points, status, today's focus star. Clicking the row opens the task. */
function Row({ d, x, write }: { d: MyWorkVM; x: Task; write: (x: Task, v: Parameters<typeof saveTask>[2]) => void }) {
  const t = useT();
  const itemProps = useItemProps();
  const done = x.status === "done", focus = x.focusOn === d.today, od = !done && !!x.due && x.due < d.today;
  return (
    <div {...itemProps(`task:${x.id}`)} data-row={x.name} className="flex items-center gap-3 border-b border-bd-2 px-1 py-3">
      <button type="button" role="checkbox" aria-checked={done} aria-label={t(done ? "mw.reopen" : "mw.complete", { name: x.name })} onClick={() => write(x, { status: done ? "to_do" : "done" })}
        className={cn("grid h-5 w-5 shrink-0 place-items-center rounded-[5px] border-2", done ? "border-[var(--st-on-dot)] bg-[var(--st-on-dot)] text-white" : "border-ibd bg-white")}>{done && <Icon name="check" size={13} />}</button>
      <span className="flex min-w-0 flex-1 flex-col gap-1"><b className={cn("text-[15px] font-medium text-ink", done && "text-mut line-through")}>{x.name}</b><Chips d={d} x={x} /></span>
      <span className={cn("whitespace-nowrap text-[13px]", od ? "font-semibold" : "text-mut")} style={od ? { color: "var(--st-off-tx)" } : undefined}>{x.due ? (od ? t("mw.overdueOn", { date: short(x.due) }) : short(x.due)) : ""}</span>
      <span className="whitespace-nowrap rounded-md bg-soft px-2 py-0.5 text-[12.5px] font-semibold text-t2">{x.estimate ? t("mw.pts", { n: x.estimate }) : t("mw.noEst")}</span>
      <Select aria-label={`${t("plan.col.status")}: ${x.name}`} className="w-[140px]" options={TASK_STATUSES.map((s) => ({ value: s, label: t(`taskStatus.${s}`) }))} value={x.status} onChange={(v) => write(x, { status: v as TaskStatus })} />
      <button type="button" aria-pressed={focus} aria-label={t(focus ? "mw.unfocus" : "mw.focus", { name: x.name })} title={t(focus ? "mw.unfocus" : "mw.focus", { name: x.name })} disabled={done}
        onClick={() => write(x, { focusOn: focus ? null : d.today })} className="grid h-8 w-8 place-items-center rounded-btn hover:bg-soft disabled:opacity-30" style={{ color: focus ? "var(--st-risk-dot)" : "var(--mut)" }}>
        <Icon name="star" size={17} fill={focus ? "currentColor" : "none"} />
      </button>
    </div>
  );
}

/** Today's context (prototype mwrib): stand-up (placeholder), sprint day and points, workspace and status, mentions toggle. */
function Ribbon({ d, showMen, onMen }: { d: MyWorkVM; showMen: boolean; onMen: () => void }) {
  const t = useT();
  const { slug } = useApp();
  const cell = "flex items-center gap-2.5 border-r border-bd px-3.5 py-2 last:border-r-0";
  return (
    <div role="region" aria-label={t("mw.ribbon")} data-testid="mw-ribbon" className="my-2 flex flex-wrap items-center rounded-box border border-bd text-[14px]">
      {d.sprints.length > 0 && <span className={cell}><button type="button" disabled aria-disabled title={t("app.soon")} className="cursor-not-allowed rounded-btn bg-navy px-3.5 py-2 text-[14px] font-semibold text-white opacity-90">{t("mw.standup")}</button></span>}
      <span className={cell}><span className="text-mut">{t("work.sprint")}</span>{d.sprints.length ? d.sprints.map((s) => (
        <a key={s.id} href={`/${slug}/work/sprints`} className="flex items-center gap-2 text-ink hover:text-navy"><b>{s.name}</b><span>{t("mw.sprintDay", { i: s.day.i, n: s.day.n, done: s.points.done, total: s.points.total })}</span>
          <span aria-hidden className="h-1.5 w-14 overflow-hidden rounded-full bg-soft"><i className="block h-full bg-navy" style={{ width: `${s.points.pct}%` }} /></span></a>
      )) : <span className="text-mut">{t("mw.noSprint")}</span>}</span>
      {d.workspaces.length > 0 && <span className={cell}><span className="text-mut">{t("work.workspace")}</span>{d.workspaces.slice(0, 2).map((w) => (
        <a key={w.id} href={`/${slug}/work/workspaces/${w.id}`} className="flex items-center gap-2 text-ink hover:text-navy"><b>{w.name}</b><StatusPill status={w.status} dot label={t(`status.${w.status}`)} /></a>))}</span>}
      <span className={cn(cell, "ml-auto")}><button type="button" aria-expanded={showMen} onClick={onMen} className="flex items-center gap-1.5 font-semibold text-navy">{t("mw.mentionsN", { n: d.mentions.length })}<Icon name={showMen ? "chevron-up" : "chevron-down"} size={15} /></button></span>
    </div>
  );
}

/** Mentions of me with Reply (opens the thread with the reply box focused). */
function Mentions({ d }: { d: MyWorkVM }) {
  const t = useT();
  const { slug } = useApp();
  const { run } = useWrite();
  const router = useRouter(); const path = usePathname(); const params = useSearchParams();
  const openRoot = params.get("thread");
  const setThread = (root: string | null) => { const q = new URLSearchParams(params); if (root) q.set("thread", root); else q.delete("thread"); router.replace(`${path}?${q}`, { scroll: false }); };
  const thread = d.mentions.find((m) => m.root === openRoot)?.thread;
  const [reply, setReply] = useState("");
  const box = useRef<HTMLTextAreaElement>(null);
  useEffect(() => { if (thread) setTimeout(() => box.current?.focus(), 30); }, [openRoot, thread]);
  const time = (at: number) => new Date(at).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
  const who = (id: string | null) => (id ? d.people[id] : undefined);
  return (
    <section aria-label={t("mw.box")} data-group="mentions" className="mt-3">
      <h3 className="kicker m-0 mb-2">{t("mw.box")} <span className="ml-1 text-mut">{d.mentions.length}</span></h3>
      <ul className="m-0 flex list-none flex-col gap-2 p-0">
        {d.mentions.map((m) => (
          <li key={m.id} data-mention={m.id} className="flex items-start gap-3 rounded-btn bg-[var(--bg)] px-3 py-3">
            <PersonAvatar initials={who(m.authorId)?.initials ?? ""} color={who(m.authorId)?.color ?? ""} size={30} />
            <span className="flex min-w-0 flex-1 flex-col gap-1">
              <span className="text-[13.5px] text-mut"><b className="text-ink">{who(m.authorId)?.name}</b> · {time(m.at)}{m.on && <> · {t(`entity.${m.onType}`)} <b className="text-t2">{m.on}</b></>}</span>
              <span className="text-[15px] text-ink">{m.body}</span>
            </span>
            <Button variant="primary" aria-label={`${t("mw.reply")} · ${who(m.authorId)?.name ?? ""}`} onClick={() => { setReply(""); setThread(m.root); }}>{t("mw.reply")}</Button>
          </li>
        ))}
        {!d.mentions.length && <li className="py-6 text-center text-mut">{t("mw.none")}</li>}
      </ul>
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
    </section>
  );
}
