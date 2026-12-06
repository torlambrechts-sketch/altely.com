"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ContentBox } from "../ContentBox";
import { ViewSwitch } from "../ViewSwitch";
import { PageHeader } from "../PageHeader";
import { StatusPill } from "../StatusPill";
import { StrategyChip } from "../StrategyChip";
import { ProgressBar } from "../ProgressBar";
import { PersonAvatar } from "../PersonAvatar";
import { Button } from "../Button";
import { IconButton } from "../IconButton";
import { ConfirmDelete } from "../Modal";
import { Select, TextArea, TextInput } from "../Field";
import { useApp, useT } from "../Strings";
import { useWrite } from "../useWrite";
import { RiskHeat, RiskScore, dateLabel, who } from "./GovernanceViews";
import { updatePack, setPackStatus, markPackRead, deletePack, savePackAsTemplate } from "@/lib/db/governanceActions";
import { addMeetingDecision } from "@/lib/db/meetingActions";
import { PACK_SECTIONS } from "@/lib/domain/enums";
import type { PackVM } from "@/lib/db/governance";

type Section = PackVM["pack"]["sections"][number];
const th = "border-b border-bd px-2 py-2 text-left text-[13px] font-semibold text-mut";
const td = "border-b border-bd-2 px-2 py-2 align-top";

/** The board pack document: every ticked section, in order, with live numbers. */
function PackDoc({ vm, mode, company }: { vm: PackVM; mode: "edit" | "pre" | "dir"; company: string }) {
  const t = useT();
  const { slug } = useApp();
  const { run } = useWrite();
  const { pack, data: d, people, meeting } = vm;
  const [ask, setAsk] = useState("");
  const [res, setRes] = useState("");
  const secs = pack.sections.filter((s) => s.on);
  const kpiTable = (rows: PackVM["data"]["kpi"], fin: boolean) => (
    <table className="w-full border-collapse text-[14px]"><thead><tr><th className={th}>{t(fin ? "bsec.measure" : "bsec.kpi.col")}</th><th className={`${th} text-right`}>{t("bsec.now")}</th><th className={`${th} text-right`}>{t("bsec.last")}</th><th className={`${th} text-right`}>{t("plan.col.target")}</th><th className={th}>{t("plan.col.status")}</th></tr></thead>
      <tbody>{rows.length ? rows.map((k) => <tr key={k.id}><td className={td}>{k.name}</td><td className={`${td} text-right font-semibold`}>{k.value} {k.unitLabel}</td><td className={`${td} text-right`}>{k.previous ?? "—"}</td><td className={`${td} text-right`}>{k.target} {k.unitLabel}</td><td className={td}><StatusPill status={k.status} label={t(`status.${k.status}`)} /></td></tr>) : <tr><td className={td} colSpan={5}>{t("bsec.noFin")}</td></tr>}</tbody></table>
  );
  const body = (s: Section) => {
    switch (s.key) {
      case "exec": return <ul className="m-0 pl-5"><li>{t("bsec.exec.krs", { on: d.exec.on, n: d.exec.krs, risk: d.exec.atRisk, off: d.exec.off })}</li><li>{t("bsec.exec.lowest", { list: d.exec.lowest.map((o) => `${o.name} (${o.progress} %)`).join("; ") })}</li><li>{t("bsec.exec.res", { n: d.exec.resolutions, high: d.exec.highRisks })}</li></ul>;
      case "foundation": return <div className="grid grid-cols-3 gap-4"><div><b>{t("bsec.purpose")}</b><p className="m-0">{d.foundation.purpose}</p></div><div><b>{t("bsec.ambition")}</b><ul className="m-0 pl-5">{d.foundation.ambition.map((a) => <li key={a}>{a}</li>)}</ul></div><div><b>{t("bsec.values")}</b><p className="m-0">{d.foundation.values.join(" · ")}</p></div></div>;
      case "strategy": case "vcp": return (
        <table className="w-full border-collapse text-[14px]"><thead><tr><th className={th}>{t(s.key === "vcp" ? "bsec.lever" : "bsec.pillar")}</th><th className={`${th} text-right`}>{t("bsec.objectives")}</th><th className={th}>{t("plan.col.progress")}</th><th className={`${th} text-right`}>{t("status.on_track")}</th><th className={`${th} text-right`}>{t("status.at_risk")}</th><th className={`${th} text-right`}>{t("status.off_track")}</th></tr></thead>
          <tbody>{d.strategy.map((g) => <tr key={g.id}><td className={`${td} font-semibold`}>{g.name}</td><td className={`${td} text-right`}>{g.objectives}</td><td className={td}><ProgressBar value={g.progress} status="on_track" width={110} label={g.name} /></td><td className={`${td} text-right`}>{g.on}</td><td className={`${td} text-right`}>{g.atRisk}</td><td className={`${td} text-right`}>{g.off}</td></tr>)}</tbody></table>
      );
      case "kpi": return kpiTable(d.kpi, false);
      case "fin": return kpiTable(d.fin, true);
      case "ini": return (
        <table className="w-full border-collapse text-[14px]"><thead><tr><th className={th}>{t("bsec.initiative")}</th><th className={th}>{t("plan.col.owner")}</th><th className={th}>{t("plan.col.status")}</th><th className={`${th} text-right`}>{t("bsec.done")}</th><th className={th}>{t("plan.f.due")}</th></tr></thead>
          <tbody>{d.ini.map((i) => <tr key={i.id}><td className={td}>{i.name}</td><td className={td}>{who(people, i.ownerId)}</td><td className={td}><StatusPill status={i.tone} label={t(`iniStatus.${i.status}`)} /></td><td className={`${td} text-right`}>{i.progress} %</td><td className={td}>{dateLabel(i.due)}</td></tr>)}</tbody></table>
      );
      case "risks": return (
        <div className="grid grid-cols-[auto_1fr] items-start gap-5"><RiskHeat risks={d.heat} small />
          <table className="w-full border-collapse text-[14px]"><thead><tr><th className={th}>{t("risk.risk")}</th><th className={th}>{t("plan.col.owner")}</th><th className={`${th} text-center`}>{t("risk.score")}</th><th className={th}>{t("risk.trend")}</th></tr></thead>
            <tbody>{d.risks.map((r) => <tr key={r.id}><td className={td}><b>{r.name}</b><div className="text-[13px] text-t2">{r.mitigation}</div></td><td className={td}>{who(people, r.ownerId)}</td><td className={`${td} text-center`}><RiskScore score={r.score} tone={r.tone} /></td><td className={`${td} whitespace-nowrap`}>{t(`risk.trend.${r.trend}`)}</td></tr>)}</tbody></table></div>
      );
      case "res": return (
        <div className="flex flex-col gap-2">
          {d.res.length ? d.res.map((x) => {
            const v = Object.values(x.votes);
            return <div key={x.id} data-resolution={x.title} className="flex items-center justify-between gap-3 rounded-btn border border-bd px-3 py-2"><b className="font-semibold">{x.title}</b><span className="flex items-center gap-3 text-[13.5px] text-t2">{t("bsec.votes", { f: v.filter((y) => y === "for").length, a: v.filter((y) => y === "against").length })}<StrategyChip kind={x.status === "approved" ? "approved" : x.status === "rejected" ? "looser" : "sent"} label={t(`decision.${x.status}`)} /></span></div>;
          }) : <p className="m-0 text-t2">{t("bsec.noRes")}</p>}
          {mode === "edit" && meeting && (
            <form className="flex gap-2" onSubmit={async (e) => { e.preventDefault(); const r = await run(() => addMeetingDecision(slug, meeting.id, res)); if (r.ok) setRes(""); }}>
              <TextInput aria-label={t("bsec.resolution")} placeholder={t("bsec.resolutionPh")} value={res} onChange={(e) => setRes(e.target.value)} /><Button type="submit" variant="primary">{t("common.add")}</Button>
            </form>
          )}
        </div>
      );
      case "asks": return (
        <div className="flex flex-col gap-2">
          <ol className="m-0 pl-5">{pack.asks.map((a, i) => <li key={i} data-ask={a}>{a}{mode === "edit" && <IconButton icon="x" label={`${t("common.delete")} ${a}`} onClick={() => run(() => updatePack(slug, pack.id, { asks: pack.asks.filter((_, j) => j !== i) }))} />}</li>)}</ol>
          {mode === "edit" && (
            <form className="flex gap-2" onSubmit={async (e) => { e.preventDefault(); if (!ask.trim()) return; const r = await run(() => updatePack(slug, pack.id, { asks: [...pack.asks, ask] })); if (r.ok) setAsk(""); }}>
              <TextInput aria-label={t("bsec.ask")} placeholder={t("bsec.askPh")} value={ask} onChange={(e) => setAsk(e.target.value)} /><Button type="submit" variant="primary">{t("common.add")}</Button>
            </form>
          )}
        </div>
      );
      case "team": return (
        <table className="w-full border-collapse text-[14px]"><thead><tr><th className={th}>{t("bsec.department")}</th><th className={th}>{t("bsec.lead")}</th><th className={`${th} text-right`}>{t("bsec.people")}</th></tr></thead>
          <tbody>{d.team.units.map((u) => <tr key={u.id}><td className={td}>{u.name}</td><td className={td}>{who(people, u.leadId)}</td><td className={`${td} text-right`}>{u.headcount}</td></tr>)}<tr><td className={`${td} font-bold`}>{t("bsec.total")}</td><td className={td} /><td className={`${td} text-right font-bold`}>{d.team.total}</td></tr></tbody></table>
      );
      case "next": return <ul className="m-0 pl-5">{d.next.map((m) => <li key={m.id}>{dateLabel(m.date)} — {m.name}</li>)}</ul>;
    }
  };
  return (
    <article aria-label={pack.name} className="flex flex-col gap-6 rounded-box border border-bd bg-white p-8 text-[14.5px] text-t2">
      <header className="flex flex-col gap-1 border-b border-bd pb-4">
        <span className="kicker">{t("bsec.board", { company })}</span>
        <h2 className="m-0 text-[24px] font-bold text-ink">{pack.name}</h2>
        <span>{meeting ? `${dateLabel(meeting.date)} ${meeting.time} · ` : ""}{t("bsec.prepared", { name: people[pack.preparedBy ?? ""]?.name ?? "—" })}{pack.sentAt ? ` · ${t("bsec.sent", { date: dateLabel(pack.sentAt) })}` : ` · ${t("gov.packStatus.draft")}`}</span>
        <ol className="m-0 mt-2 columns-2 pl-5">{secs.map((s) => <li key={s.key}>{t(`bsec.${s.key}`)}</li>)}</ol>
      </header>
      {secs.map((s, i) => (
        <section key={s.key} data-section={s.key} className="flex flex-col gap-2">
          <h3 className="m-0 flex items-center gap-2 text-[18px] font-bold text-ink"><span className="grid h-6 w-6 place-items-center rounded-full bg-navy text-[13px] text-white">{i + 1}</span>{t(`bsec.${s.key}`)}</h3>
          {s.note && <p className="m-0 whitespace-pre-line text-ink">{s.note}</p>}
          {body(s)}
        </section>
      ))}
      <footer className="border-t border-bd pt-3 text-[13px] text-mut">{t("bsec.footer", { company })}</footer>
    </article>
  );
}

/** Board pack: Editor, Pre-read, Director view. Opening the Director view of a sent pack records the director's read. */
export function PackView({ vm, company, kicker, helpLabel, help }: { vm: PackVM; company: string; kicker: string; helpLabel: string; help?: string | null }) {
  const t = useT();
  const { slug } = useApp();
  const { run } = useWrite();
  const router = useRouter();
  const [mode, setMode] = useState<"edit" | "pre" | "dir">("edit");
  const [del, setDel] = useState(false);
  const { pack, meeting, reads, people } = vm;
  const mustRecord = mode === "dir" && vm.isDirector && pack.status === "sent" && !vm.readByMe;
  useEffect(() => {
    if (mustRecord) markPackRead(slug, pack.id).then(() => router.refresh());
  }, [mustRecord, pack.id, slug, router]);
  const sections = pack.sections;
  const save = (next: Section[]) => run(() => updatePack(slug, pack.id, { sections: next }));
  const move = (i: number, d: number) => { const n = [...sections]; const [x] = n.splice(i, 1); n.splice(i + d, 0, x!); return save(n); };
  const read = reads.filter((r) => r.readAt).length;
  return (
    <>
      <Link href={`/${slug}/meetings/board-packs`} className="text-[14px] font-semibold text-navy">‹ {t("gov.allPacks")}</Link>
      <PageHeader kicker={kicker} title={pack.name} help={help} helpLabel={helpLabel}
        actions={<>
          <ViewSwitch label={t("gov.packView")} options={[{ value: "edit", label: t("gov.mode.edit") }, { value: "pre", label: t("gov.mode.pre") }, { value: "dir", label: t("gov.mode.dir") }]} value={mode} onChange={(v) => setMode(v as never)} />
          <Button onClick={() => run(() => savePackAsTemplate(slug, pack.id))}>{t("gov.saveTemplate")}</Button>
          <Button onClick={() => setDel(true)}>{t("common.delete")}</Button>
          {pack.status === "sent" ? <Button onClick={() => run(() => setPackStatus(slug, pack.id, "draft"))}>{t("gov.backToDraft")}</Button> : <Button variant="primary" onClick={() => run(() => setPackStatus(slug, pack.id, "sent"))}>{t("gov.send")}</Button>}
        </>} />
      <div className="grid grid-cols-5 gap-4 rounded-box border border-bd bg-white px-6 py-4 text-[14px]">
        <div><div className="text-mut">{t("plan.f.status")}</div><b data-pack-status={pack.status} className="text-ink">{t(`gov.packStatus.${pack.status}`)}{pack.sentAt ? ` · ${dateLabel(pack.sentAt)}` : ""}</b></div>
        <div><div className="text-mut">{t("gov.boardMeeting")}</div>{meeting ? <Link href={`/${slug}/meetings/${meeting.id}`} className="font-semibold text-navy">{dateLabel(meeting.date)}</Link> : "—"}</div>
        <div><div className="text-mut">{t("gov.preReadDueLabel")}</div><b className="text-ink">{meeting ? dateLabel(meeting.due) : "—"}</b></div>
        <div><div className="text-mut">{t("gov.directorsRead", { n: read, of: reads.length })}</div>
          <ul className="m-0 flex list-none gap-1 p-0" aria-label={t("gov.directorsRead", { n: read, of: reads.length })}>
            {reads.map((r) => people[r.id] && <li key={r.id} data-reader={people[r.id]!.name} data-read={!!r.readAt} title={`${people[r.id]!.name} · ${r.readAt ? t("gov.readOn", { date: dateLabel(r.readAt) }) : t("gov.notRead")}`} className={r.readAt ? "" : "rounded-full outline-dashed outline-2 outline-offset-1 outline-[var(--mut)]"}><PersonAvatar initials={people[r.id]!.initials} color={r.readAt ? people[r.id]!.color : "var(--mut)"} size={26} /></li>)}
          </ul>
        </div>
        <div><div className="text-mut">{t("gov.resolutionsLabel")}</div><b className="text-ink">{vm.data.res.length}</b></div>
      </div>
      {mode === "edit" ? (
        <div className="grid grid-cols-[380px_1fr] items-start gap-6">
          <ContentBox boxKey="pack-sections" title={t("gov.sections")} sub={t("gov.sectionsSub")}>
            <ul className="m-0 flex list-none flex-col gap-2 p-0 pt-2">
              {sections.map((s, i) => (
                <li key={s.key} data-edit-section={s.key} className={`flex flex-col gap-2 rounded-btn border border-bd p-3 ${s.on ? "" : "opacity-60"}`}>
                  <div className="flex items-center gap-2">
                    <label className="flex flex-1 items-center gap-2 font-semibold text-ink"><input type="checkbox" checked={s.on} onChange={(e) => save(sections.map((x, j) => (j === i ? { ...x, on: e.target.checked } : x)))} />{t(`bsec.${s.key}`)}</label>
                    <IconButton icon="chevron-up" label={`${t("gov.moveUp")} ${t(`bsec.${s.key}`)}`} disabled={i === 0} onClick={() => move(i, -1)} />
                    <IconButton icon="chevron-down" label={`${t("gov.moveDown")} ${t(`bsec.${s.key}`)}`} disabled={i === sections.length - 1} onClick={() => move(i, 1)} />
                  </div>
                  {s.on && <TextArea key={`${s.key}-${s.note}`} rows={2} aria-label={t("gov.commentary", { name: t(`bsec.${s.key}`) })} placeholder={t(s.key === "exec" ? "gov.execPh" : "gov.notePh")} defaultValue={s.note} onBlur={(e) => e.target.value !== s.note && save(sections.map((x, j) => (j === i ? { ...x, note: e.target.value } : x)))} />}
                </li>
              ))}
            </ul>
            <div className="pt-3"><Select aria-label={t("gov.addSection")} placeholder={t("gov.addSection")} options={PACK_SECTIONS.filter((k) => !sections.some((s) => s.key === k)).map((k) => ({ value: k, label: t(`bsec.${k}`) }))} value="" onChange={(v) => v && save([...sections, { key: v as Section["key"], on: true, note: "" }])} /></div>
          </ContentBox>
          <PackDoc vm={vm} mode="edit" company={company} />
        </div>
      ) : (
        <div className="mx-auto w-full max-w-[960px]"><PackDoc vm={vm} mode={mode} company={company} /></div>
      )}
      <ConfirmDelete open={del} onOpenChange={setDel} title={t("gov.deletePack")} body={pack.name} onConfirm={async () => { const r = await run(() => deletePack(slug, pack.id)); if (r.ok) router.push(`/${slug}/meetings/board-packs`); }} />
    </>
  );
}
