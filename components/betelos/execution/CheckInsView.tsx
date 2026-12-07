"use client";
import { useMemo, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { ContentBox } from "../ContentBox";
import { FilterBar, type FilterValues } from "../FilterBar";
import { ViewSwitch } from "../ViewSwitch";
import { FeedList } from "../FeedList";
import { KanbanBoard } from "../KanbanBoard";
import { StatusPill } from "../StatusPill";
import { PersonAvatar } from "../PersonAvatar";
import { TypeChip } from "../TypeChip";
import { Button } from "../Button";
import { Field, TextInput } from "../Field";
import { useApp, useT } from "../Strings";
import { useWrite } from "../useWrite";
import { useItem } from "../drawer/useItem";
import { OverviewRow, OverviewMore, OverviewPanel, LegendItem } from "../overview/OverviewBox";
import { BarList, KeyTiles, MiniList, WeekBars } from "../overview/Charts";
import { StatusFlow, SlipTimeline } from "../charts/FlowCharts";
import { checkInItem } from "@/lib/db/strategyActions";
import type { CheckInsVM } from "@/lib/db/checkinsView";
import type { Flag } from "@/lib/domain/checkins";
import type { Status } from "@/lib/domain/enums";
import { cn } from "../cn";

type Row = CheckInsVM["rows"][number];
const FLAG_TONE: Record<Flag, string> = { off: "off", risk: "risk", pace: "risk", over: "off", stale: "ns" };
const FOCUS = ["", "off", "risk", "pace", "over", "stale", "done"] as const;
const DOT: Record<string, string> = { "": "var(--white)", off: "var(--ov-off)", risk: "var(--ov-warn)", pace: "var(--ov-effort)", over: "var(--ov-off)", stale: "var(--ov-risk)", done: "var(--ov-good)" };

/** Check-in filters live in the URL so the overview and the list share them (prototype S.ckR, S.fo, S.ckMv, S.ckCf). */
function useCk() {
  const router = useRouter(); const path = usePathname(); const params = useSearchParams();
  const get = (k: string) => params.get(k) ?? "";
  const set = (next: Record<string, string>) => { const q = new URLSearchParams(params); for (const [k, v] of Object.entries(next)) if (v) q.set(k, v); else q.delete(k); router.replace(`${path}?${q}`, { scroll: false }); };
  const toggle = (k: string, v: string, also: Record<string, string> = {}) => set({ ...also, [k]: get(k) === v ? "" : v });
  return { get, set, toggle };
}

/** Which items a status-move or confidence filter keeps (prototype ckMoveKeys). */
function moveKeys(vm: CheckInsVM, mv: string, cf: string) {
  if (!mv && !cf) return null;
  const f = vm.flow.rows;
  if (cf) return new Set(f.filter((r) => String(r.last.confidence) === cf).map((r) => r.key));
  if (mv === "slip") return new Set(vm.flow.slipped.map((s) => s.key));
  return new Set(f.filter((r) => r.move === mv).map((r) => r.key));
}

/** The navy overview (prototype ckOverview): focus filters, check-ins per week, owners checked in, status moves; double size adds key numbers, confidence, check in first and help needed. */
export function CheckInsOverview({ vm }: { vm: CheckInsVM }) {
  const t = useT();
  const { open } = useItem();
  const ck = useCk();
  const count = (f: string) => (f === "" ? vm.rows.filter((r) => r.info.att).length : f === "done" ? vm.rows.filter((r) => r.info.doneWk).length : vm.rows.filter((r) => r.info.flags.some((x) => x.flag === f)).length);
  const doneN = count("done");
  const mv = { better: vm.flow.rows.filter((r) => r.move === "better").length, worse: vm.flow.rows.filter((r) => r.move === "worse").length, same: vm.flow.rows.filter((r) => r.move === "same").length, slip: vm.flow.slipped.length };
  const mx = Math.max(1, ...Object.values(mv));
  const owners = [...vm.owners].sort((a, b) => a.done / a.n - b.done / b.n || b.n - a.n).slice(0, 5);
  const confs = [3, 2, 1].map((c) => ({ c, n: vm.flow.rows.filter((r) => r.last.confidence === c).length }));
  const mxc = Math.max(1, ...confs.map((x) => x.n));
  const rank = { off: 0, over: 1, risk: 2, pace: 3, stale: 4 } as const;
  const first = vm.rows.filter((r) => r.info.att && !r.info.doneWk).sort((a, b) => Math.min(...a.info.flags.map((f) => rank[f.flag])) - Math.min(...b.info.flags.map((f) => rank[f.flag])));
  const help = vm.flow.rows.filter((r) => r.last.next).map((r) => ({ key: r.key, name: r.last.next, meta: `${vm.names[r.key] ?? ""} · ${vm.people[r.last.by ?? ""]?.name ?? ""}`, color: "var(--ov-risk)" }));
  return (
    <>
      <OverviewRow>{[
        <OverviewPanel key="focus" title={t("ck.ov.focus")}>
          <div role="group" aria-label={t("ck.ov.filter")} className="flex flex-col gap-0.5" data-testid="ck-focus">
            {FOCUS.map((f) => { const on = ck.get("ck") === f && (f !== "" || !ck.get("ck")); return (
              <button key={f || "att"} type="button" aria-pressed={on} onClick={() => ck.set({ ck: f, mv: "", cf: "" })}
                className={cn("grid grid-cols-[10px_1fr_auto] items-center gap-2 rounded-btn px-1.5 py-0.5 text-left text-[13.5px] outline-none hover:bg-white/10 focus-visible:ring-2 focus-visible:ring-white", on && "bg-white/15 font-semibold")}>
                <i aria-hidden className="h-2.5 w-2.5 rounded-full" style={{ background: DOT[f] }} /><span>{t(`ck.focus.${f || "att"}`)}</span><b>{f === "done" ? `${doneN} / ${vm.rows.length}` : count(f)}</b>
              </button>); })}
          </div>
        </OverviewPanel>,
        <OverviewPanel key="weeks" title={t("ov.checkIns")} aside={<><LegendItem color="var(--ov-on)" label={t("status.on_track")} /><LegendItem color="var(--ov-risk)" label={t("status.at_risk")} /><LegendItem color="var(--ov-off)" label={t("status.off_track")} /></>}>
          <WeekBars weeks={vm.weekly} label={t("ov.checkIns")} title={(w) => t("ov.weekTip", { n: w.index, on: w.on, risk: w.risk, off: w.off })} />
        </OverviewPanel>,
        <OverviewPanel key="owners" title={t("ck.ov.owners")}>
          <BarList rows={owners.map((o) => ({ id: o.id, name: vm.people[o.id]?.name ?? "", value: Math.round((o.done / o.n) * 100), text: `${o.done}/${o.n}`, color: o.done === o.n ? "var(--ov-good)" : "var(--ov-warn)", pressed: ck.get("owner") === o.id }))}
            onPick={(id) => ck.toggle("owner", id)} pickLabel={(n) => t("ck.ov.pickOwner", { name: n })} />
        </OverviewPanel>,
        <OverviewPanel key="moves" title={t("ck.ov.moves")}>
          <BarList rows={(["better", "worse", "same", "slip"] as const).map((k) => ({ id: k, name: t(`ck.mv.${k}`), value: Math.round((mv[k] / mx) * 100), text: String(mv[k]), color: { better: "var(--ov-good)", worse: "var(--ov-off)", same: "var(--ov-risk)", slip: "var(--ov-warn)" }[k], pressed: ck.get("mv") === k }))}
            onPick={(id) => ck.toggle("mv", id, { cf: "", ck: "" })} pickLabel={(n) => t("ck.ov.pickMove", { name: n })} />
        </OverviewPanel>,
      ]}</OverviewRow>
      <OverviewMore>{[
        <OverviewPanel key="n" title={t("ov.keyNumbers")}><KeyTiles tiles={[
          { label: t("ck.n.checkedIn"), value: `${Math.round((doneN / Math.max(1, vm.rows.length)) * 100)} %` }, { label: t("ck.n.last7"), value: String(vm.flow.checkIns) },
          { label: t("ck.n.conf"), value: (() => { const c = vm.flow.rows.filter((r) => r.last.confidence); const a = c.length ? Math.round(c.reduce((s, r) => s + (r.last.confidence ?? 0), 0) / c.length) : 0; return a ? t(`ck.conf.${a}`) : "—"; })() },
          { label: t("ck.focus.off"), value: String(count("off")), tone: "warn" }, { label: t("ck.n.silent"), value: String(count("stale")) }, { label: t("ck.mv.slip"), value: String(mv.slip), tone: mv.slip ? "warn" : undefined },
        ]} /></OverviewPanel>,
        <OverviewPanel key="c" title={t("ck.ov.confidence")}><BarList rows={confs.map((x) => ({ id: String(x.c), name: t(`ck.conf.${x.c}`), value: Math.round((x.n / mxc) * 100), text: String(x.n), color: x.c === 3 ? "var(--ov-good)" : x.c === 2 ? "var(--ov-warn)" : "var(--ov-off)", pressed: ck.get("cf") === String(x.c) }))} onPick={(id) => ck.toggle("cf", id, { mv: "", ck: "" })} /></OverviewPanel>,
        <OverviewPanel key="f" title={t("ck.ov.first")}>{first.length ? <MiniList onOpen={(k) => ck.set({ open: "", form: k })} items={first.slice(0, 5).map((r) => ({ key: r.key, name: r.name, meta: `${flagText(t, r.info.flags[0]!)} · ${vm.people[r.ownerId ?? ""]?.name ?? ""}`, color: r.info.flags.some((f) => f.flag === "off") ? "var(--ov-off)" : "var(--ov-warn)" }))} /> : <span className="text-[13.5px] text-on-navy-2">{t("ck.allIn")}</span>}</OverviewPanel>,
        <OverviewPanel key="h" title={t("ck.ov.help")}>{help.length ? <MiniList onOpen={open} items={help.slice(0, 5)} /> : <span className="text-[13.5px] text-on-navy-2">{t("ck.noHelp")}</span>}</OverviewPanel>,
      ]}</OverviewMore>
    </>
  );
}

const flagText = (t: (k: string, v?: Record<string, string | number>) => string, f: { flag: Flag; n?: number }) => (f.flag === "stale" && f.n === undefined ? t("ck.flag.never") : t(`ck.flag.${f.flag}`, { n: f.n ?? 0 }));

/** Check-ins (prototype vCheckins): objectives and initiatives by pillar; what needs attention first; check in inline; what changed since last week. */
export function CheckInsView({ vm, canEdit, me }: { vm: CheckInsVM; canEdit: boolean; me: string }) {
  const t = useT();
  const { slug } = useApp();
  const { open } = useItem();
  const ck = useCk();
  const [q, setQ] = useState("");
  const [f, setF] = useState<FilterValues>({});
  const [chv, setChv] = useState("diagram");
  const formKey = ck.get("form");
  const owner = ck.get("owner"), focus = ck.get("ck"), mvKeys = moveKeys(vm, ck.get("mv"), ck.get("cf"));
  const pass = (r: Row) => (!f.pillar || r.pillarId === f.pillar) && (!owner || r.ownerId === owner) && (f.mine !== "1" || r.ownerId === me)
    && (!q || `${r.name} ${vm.people[r.ownerId ?? ""]?.name ?? ""}`.toLowerCase().includes(q.toLowerCase()))
    && (!focus || (focus === "done" ? r.info.doneWk : r.info.flags.some((x) => x.flag === focus)));
  const vis = useMemo(() => vm.rows.filter((r) => (mvKeys ? mvKeys.has(r.key) : f.all === "1" || r.info.att || r.info.doneWk || focus === "done") && pass(r)), [vm.rows, q, f, owner, focus, ck.get("mv"), ck.get("cf")]); // eslint-disable-line react-hooks/exhaustive-deps
  const queue = vis.filter((r) => r.info.att && !r.info.doneWk);
  const sub = ck.get("mv") ? t(`ck.sub.${ck.get("mv")}`) : ck.get("cf") ? t("ck.sub.conf", { c: t(`ck.conf.${ck.get("cf")}`) }) : focus ? t(`ck.focus.${focus}`) : t("ck.focus.att");
  const groups = vm.pillars.map((p) => ({ p, rows: vis.filter((r) => r.pillarId === p.id) })).filter((g) => g.rows.length);
  const people = vm.people;
  const startNext = (after: string) => { const n = queue.find((r) => r.key !== after); ck.set({ form: n?.key ?? "" }); };

  return (
    <ContentBox boxKey="check-ins" title={t("ck.box")} sub={sub}
      bar={<FilterBar filterSetId="check-ins" placeholder={t("ck.searchItems")} q={q} onQ={setQ} values={{ ...f, owner }} onValues={(v) => { setF(v); if ((v.owner ?? "") !== owner) ck.set({ owner: v.owner ?? "" }); }}
        inline={[{ key: "owner", label: t("ck.owner"), all: t("ck.everyone"), options: vm.owners.map((o) => ({ value: o.id, label: `${people[o.id]?.name ?? ""} · ${t("ck.doneOf", { d: o.done, n: o.n })}` })) }]}
        filters={[{ key: "pillar", label: t("plan.f.pillar"), options: vm.pillars.map((p) => ({ value: p.id, label: p.name })) }]}
        toggles={[{ key: "all", label: t("ck.allItems"), icon: "list-plus" }, { key: "mine", label: t("ck.onlyMine"), icon: "users" }]}
        count={t("ck.shown", { n: vis.length })}
        action={canEdit && queue[0] ? <Button variant="primary" onClick={() => ck.set({ form: queue[0]!.key })}>{t("ck.start")}</Button> : undefined} />}>
      <FeedList label={t("ck.box")} empty={t(f.all === "1" ? "ck.emptyAll" : "ck.empty")} rowKey={(r: Row) => r.key}
        groups={groups.map((g) => ({ key: g.p.id, title: <span className="flex items-center gap-2.5"><TypeChip type="pillar" label={t("plan.type.pillar")} /><button type="button" onClick={() => open(`pillar:${g.p.id}`)} className="hover:text-navy hover:underline">{g.p.name}</button><StatusPill status={g.p.status} dot label={t(`status.${g.p.status}`)} /><span className="text-[13px] text-navy">{g.p.progress}%</span></span>,
          aside: <span className="text-[13px] font-normal text-t2">{t("ck.groupAside", { n: vm.rows.filter((r) => r.pillarId === g.p.id && r.info.att).length, who: people[g.p.ownerId ?? ""]?.name ?? "" })}</span>, items: g.rows }))}
        renderRow={(r) => <CkRow r={r} vm={vm} canEdit={canEdit} openForm={formKey === r.key} onForm={(k) => ck.set({ form: k })} onSaved={(next) => (next ? startNext(r.key) : ck.set({ form: "" }))} slug={slug} />} />
      <section className="mt-6 flex flex-col gap-3 border-t border-bd-2 pt-5" data-testid="ck-changed">
        <div className="flex items-center gap-3"><h3 className="m-0 flex-1 text-[18px] font-bold text-navy">{t("ck.changed")}</h3>
          <span className="text-[13.5px] text-t2">{t("ck.changedSub", { n: vm.flow.checkIns, m: vm.flow.moves })}</span>
          <ViewSwitch label={t("ck.changed")} options={[{ value: "diagram", label: t("ck.diagram") }, { value: "board", label: t("ck.board") }]} value={chv} onChange={setChv} /></div>
        {chv === "diagram" ? <>
          <h4 className="kicker m-0">{t("ck.flowTitle", { n: vm.flow.rows.length })}</h4>
          <span className="flex gap-4 text-[12.5px] text-t2"><LegendItem color="var(--st-off-dot)" label={t("ck.mv.worse")} /><LegendItem color="var(--st-on-dot)" label={t("ck.mv.better")} /><LegendItem color="var(--flow-same)" label={t("ck.mv.same")} /></span>
          {vm.flow.rows.length ? <StatusFlow rows={vm.flow.rows.map((r) => ({ key: r.key, name: vm.names[r.key] ?? r.key, from: r.from, to: r.to, move: r.move, meta: people[r.last.by ?? ""]?.name ?? "" }))} onOpen={open} label={t("ck.flowLabel", { n: vm.flow.rows.length })}
            labels={{ lastWeek: t("ck.lastWeek"), thisWeek: t("ck.thisWeek"), status: (s: Status) => t(`status.${s}`), count: (n) => t("ck.lastWeekN", { n }), move: (r) => t(`ck.mvShort.${r.move}`) }} /> : <p className="m-0 text-[13.5px] text-t2">{t("ck.noWeek")}</p>}
          {vm.flow.slipped.length > 0 && <>
            <h4 className="kicker m-0 mt-3 text-[var(--st-risk-tx)]">{t("ck.slipTitle", { n: vm.flow.slipped.length })}</h4>
            <SlipTimeline rows={vm.flow.slipped.map((s) => ({ key: s.key, name: vm.names[s.key] ?? s.key, before: s.before, after: s.after }))} today={vm.today} onOpen={open} label={t("ck.slipLabel")}
              labels={{ today: t("ck.today"), days: (n) => t("ck.daysLater", { n }), month: (d) => d.toLocaleDateString("en-GB", { month: "short", timeZone: "UTC" }) + (d.getUTCMonth() === 0 ? ` ${d.getUTCFullYear()}` : "") }} />
          </>}
        </> : (
          <KanbanBoard label={t("ck.board")} itemKey={(c) => c.key} cardKey={(c) => c.key} column={(c) => c.col}
            columns={(["worse", "better", "slip", "same"] as const).map((k) => ({ value: k, label: t(`ck.mv.${k}`), tone: k === "worse" ? "off_track" : k === "better" ? "on_track" : k === "slip" ? "at_risk" : "not_started" }))}
            cards={vm.flow.rows.map((r) => ({ ...r, col: r.slip ? "slip" : r.move }))}
            renderCard={(c) => <span className="flex flex-col gap-1.5 text-[13px]"><b className="text-[14px]">{vm.names[c.key]}</b>
              {c.slip ? <span>{t("ck.dueMoved", { a: c.slip.before, b: c.slip.after })}</span> : <span className="flex items-center gap-1"><StatusPill status={c.from} label={t(`status.${c.from}`)} />→<StatusPill status={c.to} label={t(`status.${c.to}`)} /></span>}
              {c.last.note && <span className="text-t2">{c.last.note}</span>}{c.last.next && <span className="text-t2"><b>{t("ck.nextShort")}</b> {c.last.next}</span>}
              <span className="text-mut">{people[c.last.by ?? ""]?.name ?? ""}{c.last.confidence ? ` · ${t("ck.confShort", { c: t(`ck.conf.${c.last.confidence}`).toLowerCase() })}` : ""}</span></span>} />
        )}
      </section>
    </ContentBox>
  );
}

function CkRow({ r, vm, canEdit, openForm, onForm, onSaved, slug }: { r: Row; vm: CheckInsVM; canEdit: boolean; openForm: boolean; onForm: (k: string) => void; onSaved: (next: boolean) => void; slug: string }) {
  const t = useT();
  const { open, isSelected } = useItem();
  const p = r.ownerId ? vm.people[r.ownerId] : null;
  const L = r.info.last;
  return (
    <div data-ck={r.key} className={cn(openForm && "bg-[var(--bg)]")}>
      <div className="grid cursor-pointer grid-cols-[auto_minmax(200px,1.4fr)_minmax(170px,1fr)_minmax(170px,1.2fr)_auto_auto_44px_auto] items-center gap-3 px-3.5 py-2.5 hover:bg-[var(--bg)]"
        style={isSelected(r.key) ? { background: "var(--sel)", boxShadow: "inset 3px 0 0 var(--navy)" } : undefined}
        onClick={(e) => { if (!(e.target as HTMLElement).closest("button")) open(r.key); }}>
        <TypeChip type={r.type} label={t(`plan.type.${r.type}`)} />
        <span className="flex min-w-0 flex-col"><button type="button" onClick={() => open(r.key)} className="text-left text-[14px] font-semibold hover:text-navy hover:underline">{r.name}</button><span className="truncate text-[12.5px] text-t2">{r.parent}</span></span>
        <span className="flex flex-wrap gap-1.5">{r.info.flags.map((f) => <span key={f.flag} className="whitespace-nowrap rounded-md px-2 py-0.5 text-[11.5px] font-bold" style={{ background: `var(--st-${FLAG_TONE[f.flag]}-bg)`, color: `var(--st-${FLAG_TONE[f.flag]}-tx)` }}>{flagText(t, f)}</span>)}{!r.info.flags.length && <span className="rounded-md bg-[var(--st-on-bg)] px-2 py-0.5 text-[11.5px] font-bold text-[var(--st-on-tx)]">{t("ck.noFlags")}</span>}</span>
        <span className="flex min-w-0 flex-col text-[12.5px]">{L ? <><span className="text-t2">{L.at === vm.today ? t("ck.today") : t("ck.daysAgo", { n: r.info.age ?? 0 })} · {vm.people[L.by ?? ""]?.name ?? ""}</span><span className="truncate text-ink">{L.note}</span></> : <span className="text-t2">{t("ck.noCheckIn")}</span>}</span>
        {p ? <PersonAvatar initials={p.initials} color={p.color} size={28} /> : <span />}
        <StatusPill status={r.status} dot label={t(`status.${r.status}`)} />
        <b className="text-[13px] text-navy">{r.progress}%</b>
        {canEdit ? <Button variant={openForm || r.info.doneWk ? "outline" : "primary"} aria-label={`${t(openForm ? "common.close" : r.info.doneWk ? "ck.update" : "ck.checkIn")} ${r.name}`} onClick={() => onForm(openForm ? "" : r.key)}>{t(openForm ? "common.close" : r.info.doneWk ? "ck.update" : "ck.checkIn")}</Button> : <span />}
      </div>
      {openForm && <CkForm r={r} vm={vm} slug={slug} onCancel={() => onForm("")} onSaved={onSaved} />}
    </div>
  );
}

/** The inline check-in form (prototype ckForm): status, confidence, progress (initiatives) or key-result values (objectives), what changed, next step. */
function CkForm({ r, vm, slug, onCancel, onSaved }: { r: Row; vm: CheckInsVM; slug: string; onCancel: () => void; onSaved: (next: boolean) => void }) {
  const t = useT();
  const { run } = useWrite();
  const krs = r.type === "objective" ? vm.krs.filter((k) => k.objectiveId === r.id) : [];
  const [st, setSt] = useState<Status>(r.status === "not_started" ? "on_track" : r.status);
  const [conf, setConf] = useState(r.info.last?.confidence ?? 2);
  const [prog, setProg] = useState(String(r.progress));
  const [vals, setVals] = useState<Record<string, string>>(Object.fromEntries(krs.map((k) => [k.id, String(k.current)])));
  const [note, setNote] = useState(""); const [next, setNext] = useState("");
  const opts: Status[] = r.type === "initiative" ? ["on_track", "at_risk", "off_track", "completed"] : ["on_track", "at_risk", "off_track"];
  const save = async (andNext: boolean) => {
    const res = await run(() => checkInItem(slug, r.key, { status: st, confidence: conf, note, next, ...(r.type === "initiative" ? { progress: Number(prog) } : { krs: Object.fromEntries(Object.entries(vals).filter(([, v]) => v !== "").map(([k, v]) => [k, Number(v)])) }) }));
    if (res.ok) onSaved(andNext);
  };
  const seg = "inline-flex overflow-hidden rounded-btn border border-bd";
  const segBtn = (on: boolean) => cn("flex items-center gap-1.5 border-r border-bd px-3 py-1.5 text-[13.5px] font-semibold last:border-r-0", on ? "bg-navy text-white" : "bg-white text-t2 hover:text-navy");
  return (
    <div className="flex flex-col gap-3 border-t border-dashed border-bd px-3.5 pb-4 pt-3" data-testid="ck-form">
      <div className="flex flex-wrap items-center gap-3">
        <span className="kicker">{t("plan.col.status")}</span>
        <div role="radiogroup" aria-label={t("plan.col.status")} className={seg}>{opts.map((s) => <button key={s} type="button" role="radio" aria-checked={st === s} onClick={() => setSt(s)} className={segBtn(st === s)}><i aria-hidden className="h-2 w-2 rounded-full" style={{ background: `var(--st-${{ on_track: "on", at_risk: "risk", off_track: "off", completed: "done", not_started: "ns" }[s]}-dot)` }} />{t(`status.${s}`)}</button>)}</div>
        <span className="kicker ml-4">{t("ck.confidence")}</span>
        <div role="radiogroup" aria-label={t("ck.confidence")} className={seg}>{[1, 2, 3].map((c) => <button key={c} type="button" role="radio" aria-checked={conf === c} onClick={() => setConf(c)} className={segBtn(conf === c)}>{t(`ck.conf.${c}`)}</button>)}</div>
      </div>
      {r.type === "initiative" && <div className="flex items-center gap-3"><Field label={t("plan.col.progress")}><TextInput type="number" min={0} max={100} value={prog} onChange={(e) => setProg(e.target.value)} className="w-[110px]" /></Field><span className="mt-6 text-[12.5px] text-t2">{t("ck.expected", { n: r.info.expected })}</span></div>}
      {krs.length > 0 && <div className="flex flex-col gap-2"><span className="kicker">{t("drawer.level.key_result")}</span>
        {krs.map((k) => <label key={k.id} className="grid grid-cols-[minmax(200px,1fr)_auto_120px_50px] items-center gap-3 text-[14px]"><b className="font-semibold">{k.name}</b><span className="text-t2">{t("ck.nowTarget", { now: k.current, target: k.target })}</span>
          <TextInput type="number" step="any" aria-label={t("ck.newValue", { name: k.name })} value={vals[k.id] ?? ""} onChange={(e) => setVals({ ...vals, [k.id]: e.target.value })} /><span className="text-t2">{k.unitLabel}</span></label>)}</div>}
      <div className="grid grid-cols-2 gap-3">
        <Field label={t("ck.note")}><TextInput value={note} onChange={(e) => setNote(e.target.value)} placeholder={t("ck.notePh")} /></Field>
        <Field label={t("ck.next")}><TextInput value={next} onChange={(e) => setNext(e.target.value)} placeholder={t("ck.nextPh")} /></Field>
      </div>
      <div className="flex gap-2"><Button onClick={onCancel}>{t("common.cancel")}</Button><span className="flex-1" /><Button onClick={() => save(false)}>{t("common.save")}</Button><Button variant="primary" onClick={() => save(true)}>{t("ck.saveNext")}</Button></div>
    </div>
  );
}

