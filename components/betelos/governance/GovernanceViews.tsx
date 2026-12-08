"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ContentBox } from "../ContentBox";
import { FilterBar, type FilterValues } from "../FilterBar";
import { ViewSwitch } from "../ViewSwitch";
import { DataTable } from "../DataTable";
import { IconButton } from "../IconButton";
import { CardGrid, CardKicker, CardTitle, CardText, CardFooter } from "../CardGrid";
import { StrategyChip } from "../StrategyChip";
import { PersonAvatar } from "../PersonAvatar";
import { Button } from "../Button";
import { Modal, ConfirmDelete } from "../Modal";
import { Field, Select, TextInput, TextArea } from "../Field";
import { EmptyState } from "../EmptyState";
import { useApp, useT } from "../Strings";
import { useWrite } from "../useWrite";
import { addRisk, updateRisk, deleteRisk, saveCommittee, deleteCommittee, createPack, deleteReportTemplate, newInvestorUpdate, updateInvestorUpdate, publishInvestorUpdate, deleteInvestorUpdate } from "@/lib/db/governanceActions";
import { RISK_CATEGORIES } from "@/lib/domain/enums";
import { riskTone } from "@/lib/domain/governance";
import type { Status } from "@/lib/domain/enums";

export type People = Record<string, { name: string; initials: string; color: string; title?: string | null }>;
export const who = (people: People, id: string | null) => { const p = id ? people[id] : null; return p ? <span className="flex items-center gap-2"><PersonAvatar initials={p.initials} color={p.color} size={22} />{p.name}</span> : "—"; };
export const dateLabel = (d: string | null) => (d ? new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : "—");
const monthLabel = (m: string) => new Date(`${m}-01`).toLocaleDateString("en-GB", { month: "long", year: "numeric" });
const tk = (s: Status) => (s === "on_track" ? "on" : s === "at_risk" ? "risk" : s === "off_track" ? "off" : s === "completed" ? "done" : "ns");
const levels = [1, 2, 3, 4, 5].map((n) => ({ value: String(n), label: String(n) }));

/** Risk score badge, coloured by band. */
export function RiskScore({ score, tone, large = false }: { score: number; tone: Status; large?: boolean }) {
  return <span data-score={score} className={`inline-grid place-items-center rounded-md font-bold ${large ? "h-9 w-11 text-[16px]" : "h-7 w-9 text-[14px]"}`} style={{ background: `var(--st-${tk(tone)}-bg)`, color: `var(--st-${tk(tone)}-tx)` }}>{score}</span>;
}

/** 5 × 5 heat map: likelihood (rows, 5 at top) × impact (columns). */
export function RiskHeat({ risks, onOpen, small = false }: { risks: { id: string; name: string; likelihood: number; impact: number; score: number }[]; onOpen?: (id: string) => void; small?: boolean }) {
  const t = useT();
  const cell = small ? 34 : 64;
  return (
    <div className="flex items-center gap-2" role="group" aria-label={t("gov.heat")}>
      <span className="text-[12.5px] font-semibold text-mut [writing-mode:vertical-rl] rotate-180">{t("risk.likelihood")}</span>
      <div>
        <div className="grid gap-1" style={{ gridTemplateColumns: `repeat(5, ${cell}px)` }}>
          {[5, 4, 3, 2, 1].map((l) => [1, 2, 3, 4, 5].map((i) => {
            const here = risks.filter((r) => r.likelihood === l && r.impact === i);
            const k = tk(riskTone(l * i));
            return (
              <div key={`${l}-${i}`} data-cell={`${l}-${i}`} className="flex flex-wrap content-center justify-center gap-1 rounded-md" style={{ height: cell, background: `var(--st-${k}-bg)` }}>
                {here.map((r) => (
                  <button key={r.id} type="button" title={`${r.name} · ${r.score}`} aria-label={`${r.name} · ${r.score}`} onClick={() => onOpen?.(r.id)}
                    className="h-3.5 w-3.5 rounded-full ring-2 ring-white" style={{ background: `var(--st-${k}-dot)` }} />
                ))}
              </div>
            );
          }))}
        </div>
        <div className="mt-1 text-center text-[12.5px] font-semibold text-mut">{t("risk.impact")}</div>
      </div>
    </div>
  );
}

export type RiskRow = { id: string; name: string; category: string; ownerId: string | null; likelihood: number; impact: number; score: number; tone: Status; prevScore: number; trend: "rising" | "falling" | "stable"; mitigation: string; status: "open" | "mitigated" };

/** Risk register: Register (sorted by score) or Heat map. */
export function RiskRegister({ risks, people }: { risks: RiskRow[]; people: People }) {
  const t = useT();
  const { slug } = useApp();
  const { run } = useWrite();
  const [view, setView] = useState("list");
  const [q, setQ] = useState("");
  const [f, setF] = useState<FilterValues>({ status: "open" });
  const [add, setAdd] = useState<Record<string, string> | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const [del, setDel] = useState<RiskRow | null>(null);
  const list = risks.filter((r) => (!f.status || r.status === f.status) && (!f.category || r.category === f.category) && (!q || `${r.name} ${r.mitigation} ${people[r.ownerId ?? ""]?.name ?? ""}`.toLowerCase().includes(q.toLowerCase())));
  const cur = risks.find((r) => r.id === open);
  const trendColor = { rising: "var(--st-off-tx)", falling: "var(--st-on-tx)", stable: "var(--t2)" };
  return (
    <ContentBox boxKey="risks" title={t("gov.risks")} sub={t("plan.items", { n: list.length })}
      actions={<ViewSwitch label={t("gov.risks")} options={[{ value: "list", label: t("risk.view.list") }, { value: "heat", label: t("risk.view.heat") }]} value={view} onChange={setView} />}
      bar={<FilterBar filterSetId="risks" placeholder={t("risk.search")} q={q} onQ={setQ} values={f} onValues={setF} count={t("plan.items", { n: list.length })}
        inline={[{ key: "status", label: t("plan.f.status"), all: t("risk.allStatuses"), options: (["open", "mitigated"] as const).map((s) => ({ value: s, label: t(`risk.status.${s}`) })) }]}
        filters={[{ key: "category", label: t("risk.category"), options: RISK_CATEGORIES.map((c) => ({ value: c, label: t(`risk.cat.${c}`) })) }]}
        action={<Button variant="primary" onClick={() => setAdd({ name: "", category: "strategic", ownerId: "", likelihood: "3", impact: "3", mitigation: "" })}>{t("risk.add")}</Button>} />}>
      {view === "list" && (list.length ? <DataTable label={t("gov.risks")} rows={list} rowKey={(r) => r.id} columns={[
        { key: "n", header: t("risk.risk"), cell: (r) => <span className="flex flex-col"><button type="button" data-risk={r.name} onClick={() => setOpen(r.id)} className="text-left font-semibold text-ink hover:text-navy">{r.name}</button><span className="text-[13px] text-mut">{t(`risk.cat.${r.category}`)}{r.status !== "open" ? ` · ${t(`risk.status.${r.status}`)}` : ""}</span></span> },
        { key: "o", header: t("plan.col.owner"), cell: (r) => who(people, r.ownerId) },
        { key: "l", header: t("risk.likelihood"), align: "center", sort: (r) => r.likelihood, cell: (r) => r.likelihood },
        { key: "i", header: t("risk.impact"), align: "center", sort: (r) => r.impact, cell: (r) => r.impact },
        { key: "s", header: t("risk.score"), align: "center", sort: (r) => r.score, cell: (r) => <RiskScore score={r.score} tone={r.tone} /> },
        { key: "t", header: t("risk.trend"), cell: (r) => <span className="whitespace-nowrap" style={{ color: trendColor[r.trend] }}>{t(`risk.trend.${r.trend}`)}</span> },
        { key: "m", header: t("risk.mitigation"), cell: (r) => <span className="block max-w-[320px] text-[13.5px] text-t2">{r.mitigation}</span> },
      ]} /> : <EmptyState title={t("risk.empty")} />)}
      {view === "heat" && <div className="flex flex-col items-center gap-3 py-4"><RiskHeat risks={list} onOpen={setOpen} /><span className="text-[14px] text-t2">{t("risk.heatHint")}</span></div>}

      {add && (
        <Modal open onOpenChange={(o) => !o && setAdd(null)} title={t("risk.new")} actions={<><Button onClick={() => setAdd(null)}>{t("common.cancel")}</Button><Button variant="primary" onClick={async () => { const r = await run(() => addRisk(slug, { name: add.name ?? "", category: add.category as never, ownerId: add.ownerId || null, likelihood: Number(add.likelihood), impact: Number(add.impact), mitigation: add.mitigation ?? "" })); if (r.ok) setAdd(null); }}>{t("risk.addSave")}</Button></>}>
          <Field label={t("risk.risk")}><TextInput autoFocus value={add.name} onChange={(e) => setAdd({ ...add, name: e.target.value })} /></Field>
          <div className="grid grid-cols-4 gap-3">
            <Field label={t("risk.category")}><Select options={RISK_CATEGORIES.map((c) => ({ value: c, label: t(`risk.cat.${c}`) }))} value={add.category ?? ""} onChange={(v) => setAdd({ ...add, category: v })} /></Field>
            <Field label={t("plan.f.owner")}><Select options={Object.entries(people).map(([value, p]) => ({ value, label: p.name }))} placeholder={t("common.none")} value={add.ownerId ?? ""} onChange={(v) => setAdd({ ...add, ownerId: v })} /></Field>
            <Field label={t("risk.likelihood")}><Select options={levels} value={add.likelihood ?? "3"} onChange={(v) => setAdd({ ...add, likelihood: v })} /></Field>
            <Field label={t("risk.impact")}><Select options={levels} value={add.impact ?? "3"} onChange={(v) => setAdd({ ...add, impact: v })} /></Field>
          </div>
          <Field label={t("risk.mitigation")}><TextArea rows={2} value={add.mitigation} onChange={(e) => setAdd({ ...add, mitigation: e.target.value })} /></Field>
        </Modal>
      )}
      {cur && (
        <Modal open onOpenChange={(o) => !o && setOpen(null)} title={cur.name}
          actions={<><Button onClick={() => { setDel(cur); setOpen(null); }}>{t("common.delete")}</Button><Button onClick={() => run(() => updateRisk(slug, cur.id, { status: cur.status === "open" ? "mitigated" : "open" }))}>{t(cur.status === "open" ? "risk.markMitigated" : "risk.reopen")}</Button><Button variant="primary" onClick={() => setOpen(null)}>{t("common.close")}</Button></>}>
          <div className="grid grid-cols-3 items-end gap-3">
            <Field label={t("risk.likelihood")}><Select options={levels} value={String(cur.likelihood)} onChange={(v) => run(() => updateRisk(slug, cur.id, { likelihood: Number(v) }))} /></Field>
            <Field label={t("risk.impact")}><Select options={levels} value={String(cur.impact)} onChange={(v) => run(() => updateRisk(slug, cur.id, { impact: Number(v) }))} /></Field>
            <div className="flex flex-col gap-1.5"><span className="text-[13px] font-semibold text-mut">{t("risk.score")}</span><RiskScore score={cur.score} tone={cur.tone} large /></div>
          </div>
          <dl className="m-0 grid grid-cols-[140px_1fr] gap-y-1.5 text-[14px]">
            <dt className="text-mut">{t("risk.category")}</dt><dd className="m-0">{t(`risk.cat.${cur.category}`)}</dd>
            <dt className="text-mut">{t("plan.col.owner")}</dt><dd className="m-0">{who(people, cur.ownerId)}</dd>
            <dt className="text-mut">{t("plan.f.status")}</dt><dd className="m-0">{t(`risk.status.${cur.status}`)}</dd>
            <dt className="text-mut">{t("risk.previous")}</dt><dd className="m-0">{cur.prevScore}</dd>
          </dl>
          <Field label={t("risk.mitigation")}><TextArea key={cur.id} defaultValue={cur.mitigation} onBlur={(e) => e.target.value !== cur.mitigation && run(() => updateRisk(slug, cur.id, { mitigation: e.target.value }))} /></Field>
        </Modal>
      )}
      {del && <ConfirmDelete open onOpenChange={(o) => !o && setDel(null)} title={t("risk.delete")} body={del.name} onConfirm={async () => { await run(() => deleteRisk(slug, del.id)); setDel(null); }} />}
    </ContentBox>
  );
}

export type CommitteeRow = { id: string; name: string; isBoard: boolean; chairId: string | null; memberIds: string[]; cadence: string; charter: string; next: { id: string; date: string } | null };

/** Board of directors (people) and committee cards. */
export function CommitteesView({ committees, people, canManage }: { committees: CommitteeRow[]; people: People; canManage: boolean }) {
  const t = useT();
  const { slug } = useApp();
  const { run } = useWrite();
  const [q, setQ] = useState("");
  const [edit, setEdit] = useState<{ id: string | null; name: string; chairId: string; memberIds: string[]; cadence: string; charter: string } | null>(null);
  const [del, setDel] = useState<CommitteeRow | null>(null);
  const board = committees.find((c) => c.isBoard);
  const list = committees.filter((c) => !c.isBoard && (!q || `${c.name} ${c.charter}`.toLowerCase().includes(q.toLowerCase())));
  const avatars = (ids: string[]) => <span className="flex -space-x-1.5">{ids.map((id) => people[id] && <PersonAvatar key={id} initials={people[id]!.initials} color={people[id]!.color} size={24} className="ring-2 ring-white" />)}</span>;
  const open = (c: CommitteeRow) => setEdit({ id: c.id, name: c.name, chairId: c.chairId ?? "", memberIds: c.memberIds, cadence: c.cadence, charter: c.charter });
  return (
    <>
      {board && (
        <ContentBox boxKey="board" title={board.name} sub={board.charter} actions={canManage ? <Button onClick={() => open(board)}>{t("common.edit")}</Button> : undefined}>
          <ul className="m-0 flex list-none flex-wrap gap-3 p-0 pt-2" aria-label={board.name}>
            {board.memberIds.map((id) => people[id] && (
              <li key={id} data-director={people[id]!.name} className="flex items-center gap-3 rounded-box border border-bd px-4 py-3">
                <PersonAvatar initials={people[id]!.initials} color={people[id]!.color} size={40} />
                <span className="flex flex-col"><b className="font-semibold text-ink">{people[id]!.name}</b><span className="text-[13px] text-mut">{id === board.chairId ? t("gov.chair") : people[id]!.title}</span></span>
              </li>
            ))}
          </ul>
        </ContentBox>
      )}
      <ContentBox boxKey="committees" title={t("gov.committees")} sub={t("plan.items", { n: list.length })}
        bar={<FilterBar filterSetId="committees" placeholder={t("gov.searchCommittees")} q={q} onQ={setQ} count={t("plan.items", { n: list.length })}
          action={canManage ? <Button variant="primary" onClick={() => setEdit({ id: null, name: "", chairId: "", memberIds: [], cadence: "", charter: "" })}>{t("gov.addCommittee")}</Button> : undefined} />}>
        <CardGrid label={t("gov.committees")} cards={list} cardKey={(c) => c.id} dataAttr={(c) => c.name} accent={() => "var(--cat-6)"} renderCard={(c) => <>
          <CardKicker>{c.cadence}</CardKicker>
          <CardTitle>{c.name}</CardTitle>
          <CardText>{c.charter}</CardText>
          <div className="flex items-center gap-3 text-[13.5px] text-t2"><span>{t("gov.chairName", { name: people[c.chairId ?? ""]?.name ?? "—" })}</span>{avatars(c.memberIds)}</div>
          <span className="text-[13.5px] text-mut">{c.next ? t("gov.nextMeeting", { date: dateLabel(c.next.date) }) : t("gov.noMeeting")}</span>
          {canManage && <CardFooter><Button onClick={() => open(c)}>{t("common.edit")}</Button><Button onClick={() => setDel(c)}>{t("common.delete")}</Button></CardFooter>}
        </>} />
      </ContentBox>
      {edit && (
        <Modal open onOpenChange={(o) => !o && setEdit(null)} title={t(edit.id ? "gov.editCommittee" : "gov.addCommittee")}
          actions={<><Button onClick={() => setEdit(null)}>{t("common.cancel")}</Button><Button variant="primary" onClick={async () => { const r = await run(() => saveCommittee(slug, edit.id, { ...edit, chairId: edit.chairId || null })); if (r.ok) setEdit(null); }}>{t("common.save")}</Button></>}>
          <Field label={t("plan.f.name")}><TextInput autoFocus value={edit.name} onChange={(e) => setEdit({ ...edit, name: e.target.value })} /></Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label={t("gov.chair")}><Select options={Object.entries(people).map(([value, p]) => ({ value, label: p.name }))} placeholder={t("common.none")} value={edit.chairId} onChange={(v) => setEdit({ ...edit, chairId: v })} /></Field>
            <Field label={t("mtg.cadence")}><TextInput value={edit.cadence} onChange={(e) => setEdit({ ...edit, cadence: e.target.value })} /></Field>
          </div>
          <Field label={t("gov.charter")}><TextArea rows={2} value={edit.charter} onChange={(e) => setEdit({ ...edit, charter: e.target.value })} /></Field>
          <fieldset className="m-0 border-0 p-0"><legend className="pb-1.5 text-[13px] font-semibold text-mut">{t("gov.members")}</legend>
            <div className="grid grid-cols-3 gap-1.5">{Object.entries(people).map(([id, p]) => (
              <label key={id} className="flex items-center gap-2 text-[14px]"><input type="checkbox" checked={edit.memberIds.includes(id)} onChange={(e) => setEdit({ ...edit, memberIds: e.target.checked ? [...edit.memberIds, id] : edit.memberIds.filter((x) => x !== id) })} />{p.name}</label>
            ))}</div>
          </fieldset>
        </Modal>
      )}
      {del && <ConfirmDelete open onOpenChange={(o) => !o && setDel(null)} title={t("gov.deleteCommittee")} body={del.name} onConfirm={async () => { await run(() => deleteCommittee(slug, del.id)); setDel(null); }} />}
    </>
  );
}

export type ReportTemplate = { id: string; name: string; kind: string; description: string; sections: string[]; system: boolean };
export type BoardMeeting = { id: string; name: string; date: string };

/** New board pack or report: template + board meeting. Opens the pack after creating it. */
export function NewPackModal({ templates, meetings, initial, onClose }: { templates: ReportTemplate[]; meetings: BoardMeeting[]; initial: { templateId?: string; meetingId?: string }; onClose: () => void }) {
  const t = useT();
  const { slug } = useApp();
  const { run } = useWrite();
  const router = useRouter();
  const [v, setV] = useState({ templateId: initial.templateId ?? templates[0]?.id ?? "", meetingId: initial.meetingId ?? "" });
  return (
    <Modal open onOpenChange={(o) => !o && onClose()} title={t("gov.newPack")}
      actions={<><Button onClick={onClose}>{t("common.cancel")}</Button><Button variant="primary" onClick={async () => { const r = await run(() => createPack(slug, v.templateId, v.meetingId || null)); if (r.ok && "id" in r && r.id) { onClose(); router.push(`/${slug}/meetings/board-packs/${r.id}`); } }}>{t("gov.create")}</Button></>}>
      <Field label={t("gov.template")}><Select options={templates.map((x) => ({ value: x.id, label: x.system ? x.name : `${x.name} (${t("tpl.company")})` }))} value={v.templateId} onChange={(x) => setV({ ...v, templateId: x })} /></Field>
      <Field label={t("gov.boardMeeting")}><Select options={meetings.map((m) => ({ value: m.id, label: `${m.name} · ${dateLabel(m.date)}` }))} placeholder={t("gov.noBoardMeeting")} value={v.meetingId} onChange={(x) => setV({ ...v, meetingId: x })} /></Field>
    </Modal>
  );
}

/** Report templates: board packs and reports, each an ordered list of sections. */
export function ReportTemplatesView({ templates, meetings }: { templates: ReportTemplate[]; meetings: BoardMeeting[] }) {
  const t = useT();
  const { slug } = useApp();
  const { run } = useWrite();
  const [q, setQ] = useState("");
  const [f, setF] = useState<FilterValues>({});
  const [use, setUse] = useState<string | null>(null);
  const [del, setDel] = useState<ReportTemplate | null>(null);
  const list = templates.filter((x) => (!f.kind || x.kind === f.kind) && (!q || `${x.name} ${x.description}`.toLowerCase().includes(q.toLowerCase())));
  return (
    <ContentBox boxKey="report-templates" title={t("gov.reportTemplates")} sub={t("plan.items", { n: list.length })}
      bar={<FilterBar filterSetId="report-templates" placeholder={t("gov.searchTemplates")} q={q} onQ={setQ} values={f} onValues={setF} count={t("plan.items", { n: list.length })}
        inline={[{ key: "kind", label: t("gov.kind"), all: t("gov.allKinds"), options: [{ value: "board", label: t("gov.kind.board") }, { value: "report", label: t("gov.kind.report") }] }]}
        action={<Button variant="primary" onClick={() => setUse("")}>{t("gov.newPack")}</Button>} />}>
      <CardGrid label={t("gov.reportTemplates")} cards={list} cardKey={(x) => x.id} dataAttr={(x) => x.name} accent={(x) => (x.kind === "board" ? "var(--cat-6)" : "var(--cat-2)")} renderCard={(x) => <>
        <CardKicker>{t(`gov.kind.${x.kind}`)}{x.system ? "" : ` · ${t("tpl.company")}`}</CardKicker>
        <CardTitle>{x.name}</CardTitle>
        {x.description && <CardText>{x.description}</CardText>}
        <ol className="m-0 list-decimal pl-5 text-[13.5px] text-t2">{x.sections.map((s) => <li key={s}>{t(`bsec.${s}`)}</li>)}</ol>
        <CardFooter>
          {!x.system && <Button onClick={() => setDel(x)}>{t("common.delete")}</Button>}
          <Button variant="primary" aria-label={`${t("gov.useTemplate")} ${x.name}`} onClick={() => setUse(x.id)}>{t("gov.useTemplate")}</Button>
        </CardFooter>
      </>} />
      {use !== null && <NewPackModal templates={templates} meetings={meetings} initial={{ templateId: use || undefined }} onClose={() => setUse(null)} />}
      {del && <ConfirmDelete open onOpenChange={(o) => !o && setDel(null)} title={t("gov.deleteTemplate")} body={del.name} onConfirm={async () => { await run(() => deleteReportTemplate(slug, del.id)); setDel(null); }} />}
    </ContentBox>
  );
}

export type PackCard = { id: string; name: string; status: "draft" | "sent"; date: string | null; template: string; sections: string[]; read: number; readers: number; resolutions: number };
export type NextBoard = { id: string; name: string; date: string; time: string; due: string; packId: string | null; checks: { drafted: boolean; sent: boolean; resolutions: boolean; allRead: boolean } } | null;

/** Board packs: the next board meeting with its checklist, then every pack. */
export function BoardPacksView({ packs, next, templates, meetings }: { packs: PackCard[]; next: NextBoard; templates: ReportTemplate[]; meetings: BoardMeeting[] }) {
  const t = useT();
  const { slug } = useApp();
  const [q, setQ] = useState("");
  const [create, setCreate] = useState<{ meetingId?: string } | null>(null);
  const list = packs.filter((p) => !q || p.name.toLowerCase().includes(q.toLowerCase()));
  return (
    <>
      <ContentBox boxKey="board-packs" title={t("gov.boardPacks")} sub={t("plan.items", { n: list.length })}
        bar={<FilterBar filterSetId="board-packs" placeholder={t("gov.searchPacks")} q={q} onQ={setQ} count={t("gov.packsN", { n: list.length })} action={<Button variant="primary" onClick={() => setCreate({})}>{t("gov.newPack")}</Button>} />}>
        {next && (
          <section aria-label={t("gov.nextBoard")} data-testid="next-board" className="grid grid-cols-[minmax(0,1fr)_auto_auto] items-start gap-6 border-b border-bd-2 py-4">
            <div className="flex flex-col gap-1"><span className="kicker">{t("gov.nextBoard")}</span><b className="text-[18px] text-ink">{next.name}</b>
              <span className="text-[13.5px] text-t2">{dateLabel(next.date)}{next.time ? ` ${next.time}` : ""} · {t("gov.preReadDue", { date: dateLabel(next.due) })}</span></div>
            <ul className="m-0 flex list-none flex-col gap-1.5 p-0" aria-label={t("gov.checklist")}>
              {(["drafted", "sent", "resolutions", "allRead"] as const).map((k) => (
                <li key={k} data-check={k} data-done={next.checks[k]} className="flex items-center gap-2 text-[14px]" style={{ color: next.checks[k] ? "var(--st-on-tx)" : "var(--t2)" }}>
                  <span aria-hidden className="grid h-5 w-5 place-items-center rounded-full border" style={{ borderColor: "currentColor" }}>{next.checks[k] ? "✓" : ""}</span>
                  {t(`gov.check.${k}`, { date: dateLabel(next.due) })}
                </li>
              ))}
            </ul>
            <div className="flex gap-2">{next.packId ? <Link href={`/${slug}/meetings/board-packs/${next.packId}`} className="inline-flex h-9 items-center rounded-btn bg-navy px-4 text-[14.5px] font-semibold text-white">{t("gov.openPack")}</Link> : <Button variant="primary" onClick={() => setCreate({ meetingId: next.id })}>{t("gov.createPack")}</Button>}
              <Link href={`/${slug}/meetings/${next.id}`} className="inline-flex h-9 items-center rounded-btn border border-navy px-4 text-[14.5px] font-semibold text-navy hover:bg-sel">{t("gov.meeting")}</Link></div>
          </section>
        )}
        {list.length ? <CardGrid label={t("gov.boardPacks")} cards={list} cardKey={(p) => p.id} dataAttr={(p) => p.name} accent={(p) => (p.status === "sent" ? "var(--st-on-dot)" : "var(--cat-6)")} renderCard={(p) => <>
          <CardKicker right={<StrategyChip kind={p.status === "sent" ? "approved" : "draft"} label={t(`gov.packStatus.${p.status}`)} />}>{p.date ? `${dateLabel(p.date)} · ` : ""}{p.template}</CardKicker>
          <Link href={`/${slug}/meetings/board-packs/${p.id}`} className="text-[16px] font-semibold text-ink hover:text-navy">{p.name}</Link>
          <CardText>{p.sections.map((s) => t(`bsec.${s}`)).join(" · ")}</CardText>
          <CardFooter><span className="text-[13.5px] text-t2">{p.status === "sent" ? t("gov.readBy", { n: p.read, of: p.readers }) : ""}</span><span className="ml-auto text-[13.5px] text-t2">{t("gov.resolutions", { n: p.resolutions })}</span></CardFooter>
        </>} /> : <EmptyState title={t("gov.noPacks")} />}
      </ContentBox>
      {create && <NewPackModal templates={templates} meetings={meetings} initial={create} onClose={() => setCreate(null)} />}
    </>
  );
}

export type InvestorUpdate = { id: string; month: string; status: "draft" | "published"; publishedAt: string | null; highlights: string; lowlights: string; asks: string; thanks: string; kpiIds: string[]; recipients: number; opened: number };
export type UpdateKpi = { id: string; name: string; unitLabel: string; value: number; previous: number | null; direction: "up" | "down" };

/** Investor updates: months list, the editor and a preview of the email. */
export function InvestorUpdatesView({ updates, kpis, company }: { updates: InvestorUpdate[]; kpis: UpdateKpi[]; company: string }) {
  const t = useT();
  const { slug } = useApp();
  const { run } = useWrite();
  const [q, setQ] = useState("");
  const [f, setF] = useState<FilterValues>({});
  const [sel, setSel] = useState<string | null>(null);
  const [del, setDel] = useState<InvestorUpdate | null>(null);
  const list = updates.filter((u) => (!f.status || u.status === f.status) && (!q || `${monthLabel(u.month)} ${u.highlights} ${u.lowlights} ${u.asks}`.toLowerCase().includes(q.toLowerCase())));
  const u = list.find((x) => x.id === sel) ?? list[0];
  const edit = u?.status === "draft";
  const fields = ["highlights", "lowlights", "asks", "thanks"] as const;
  const fmt = (v: number, unit: string) => `${v.toLocaleString("en-GB")}${unit ? ` ${unit}` : ""}`;
  return (
    <>
      <ContentBox boxKey="investor-updates" title={t("gov.investorUpdates")} sub={t("plan.items", { n: list.length })}
        bar={<FilterBar filterSetId="investor-updates" placeholder={t("gov.searchUpdates")} q={q} onQ={setQ} values={f} onValues={setF} count={t("gov.updatesN", { n: list.length })}
          inline={[{ key: "status", label: t("plan.f.status"), all: t("gov.allUpdates"), options: (["draft", "published"] as const).map((s) => ({ value: s, label: t(`gov.updStatus.${s}`) })) }]}
          action={<Button variant="primary" onClick={() => run(() => newInvestorUpdate(slug))}>{t("gov.newUpdate")}</Button>} />}>
        <div className="grid grid-cols-[200px_minmax(0,1fr)_minmax(0,1fr)] items-start gap-4 pt-3">
          <nav aria-label={t("gov.investorUpdates")} className="flex flex-col overflow-hidden rounded-box border border-bd">
            {list.map((x) => (
              <div key={x.id} className={`flex items-start gap-1 border-b border-bd-2 ${x.id === u?.id ? "bg-sel" : ""}`} style={x.id === u?.id ? { boxShadow: "inset 3px 0 0 var(--navy)" } : undefined}>
                <button type="button" data-update={monthLabel(x.month)} aria-pressed={x.id === u?.id} onClick={() => setSel(x.id)} className="flex flex-1 flex-col px-3 py-2.5 text-left hover:bg-soft">
                  <b className="text-[14.5px] text-ink">{monthLabel(x.month)}</b>
                  <span className="text-[12.5px] text-t2">{x.status === "published" ? t("gov.sentOpened", { date: x.publishedAt ? dateLabel(x.publishedAt) : "", n: x.opened, of: x.recipients }) : t("gov.updStatus.draft")}</span>
                </button>
                <IconButton icon="trash" label={`${t("common.delete")} ${monthLabel(x.month)}`} onClick={() => setDel(x)} />
              </div>
            ))}
            {!list.length && <p className="m-0 p-3 text-mut">{t("gov.noUpdates")}</p>}
          </nav>
          {u && (
            <section aria-label={t("gov.writeUpdate", { month: monthLabel(u.month) })} className="flex flex-col gap-3 rounded-box border border-bd p-4">
              <div className="flex items-center justify-between gap-2"><h3 className="m-0 text-[17px] font-bold">{edit ? t("gov.write") : t("gov.publishedUpdate", { month: monthLabel(u.month) })}</h3>
                {edit && <Button variant="primary" onClick={() => run(() => publishInvestorUpdate(slug, u.id))}>{t("gov.publish", { n: u.recipients })}</Button>}</div>
              <fieldset className="m-0 border-0 p-0"><legend className="pb-1.5 text-[13px] font-semibold text-mut">{t("gov.metrics")}</legend>
                <div className="grid grid-cols-2 gap-1.5">{kpis.map((k) => (
                  <label key={k.id} className="flex items-center gap-2 text-[14px]"><input type="checkbox" disabled={!edit} checked={u.kpiIds.includes(k.id)} onChange={(e) => run(() => updateInvestorUpdate(slug, u.id, { kpiIds: e.target.checked ? [...u.kpiIds, k.id] : u.kpiIds.filter((x) => x !== k.id) }))} />{k.name}</label>
                ))}</div>
              </fieldset>
              {fields.map((k) => (
                <Field key={`${u.id}-${k}`} label={t(`gov.upd.${k}`)}><TextArea disabled={!edit} placeholder={t(`gov.upd.${k}Ph`)} defaultValue={u[k]} onBlur={(e) => e.target.value !== u[k] && run(() => updateInvestorUpdate(slug, u.id, { [k]: e.target.value }))} /></Field>
              ))}
            </section>
          )}
          {u && (
            <section aria-label={t("gov.preview")} className="flex flex-col gap-3 rounded-box border border-bd bg-[var(--bg)] p-4">
              <h3 className="m-0 text-[17px] font-bold">{t("gov.preview")}</h3>
              <article className="flex flex-col gap-4 rounded-box border border-bd bg-white p-4 text-[14.5px]">
                <header className="flex flex-col border-b-2 border-navy pb-3"><b className="text-[17px] text-navy">{company}</b><span className="text-t2">{t("gov.updateTitle", { month: monthLabel(u.month) })}</span></header>
                <div className="grid grid-cols-2 gap-3">{kpis.filter((k) => u.kpiIds.includes(k.id)).map((k) => {
                  const d = k.previous != null ? Math.round((k.value - k.previous) * 100) / 100 : null;
                  const good = d == null ? true : k.direction === "down" ? d <= 0 : d >= 0;
                  return <div key={k.id} className="flex flex-col rounded-btn bg-soft p-3"><span className="text-[12.5px] text-mut">{k.name}</span><b className="text-[18px] text-ink">{fmt(k.value, k.unitLabel)}</b>{d != null && <em className="text-[12.5px] not-italic" style={{ color: good ? "var(--st-on-tx)" : "var(--st-off-tx)" }}>{d >= 0 ? "▲" : "▼"} {fmt(Math.abs(d), k.unitLabel)} {t("gov.vsLastMonth")}</em>}</div>;
                })}</div>
                {fields.map((k) => u[k].trim() && (
                  <section key={k}><b className="text-ink">{t(`gov.upd.${k}`)}</b><ul className="m-0 mt-1 pl-5 text-t2">{u[k].split("\n").filter(Boolean).map((l, i) => <li key={i}>{l}</li>)}</ul></section>
                ))}
                <span className="border-t border-bd-2 pt-2 text-[13px] text-t2">{t("gov.sentWith")}</span>
              </article>
            </section>
          )}
        </div>
      </ContentBox>
      {del && <ConfirmDelete open onOpenChange={(o) => !o && setDel(null)} title={t("gov.deleteUpdate")} body={monthLabel(del.month)} onConfirm={async () => { await run(() => deleteInvestorUpdate(slug, del.id)); setDel(null); }} />}
    </>
  );
}

