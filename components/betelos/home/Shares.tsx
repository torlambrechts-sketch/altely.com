"use client";
import { SpreadBand } from "../overview/Charts";
import { useEffect, useState } from "react";
import { useApp, useT } from "../Strings";
import { useWrite } from "../useWrite";
import { Button } from "../Button";
import { Select, TextInput } from "../Field";
import { sharesOf, setShares, shareCheckIn } from "@/lib/db/shareActions";
import type { KrRow } from "./types";

type S = Awaited<ReturnType<typeof sharesOf>>;
const CONF = Array.from({ length: 10 }, (_, i) => ({ value: String(i + 1), label: String(i + 1) }));

/** Shared key result (F3, AC22): each team's share with its own check-in; the key result rolls up the sum and shows the confidence spread. */
export function KrShares({ kr }: { kr: KrRow }) {
  const t = useT();
  const { slug } = useApp();
  const { run } = useWrite();
  const [d, setD] = useState<S | null>(null);
  const [edit, setEdit] = useState<{ unitId: string; target: string }[] | null>(null);
  const [ci, setCi] = useState<{ id: string; value: string; confidence: string; note: string } | null>(null);
  const load = () => sharesOf(slug, kr.id).then(setD);
  useEffect(() => { setD(null); setEdit(null); setCi(null); load(); }, [kr.id]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { const on = () => { load(); }; window.addEventListener("bt-write", on); return () => window.removeEventListener("bt-write", on); }, [kr.id]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!d || (!d.shares.length && !d.canEdit)) return null;
  const save = async () => { if (!edit) return; const r = await run(() => setShares(slug, kr.id, edit.filter((e) => e.unitId).map((e) => ({ unitId: e.unitId, target: Number(e.target) })))); if (r.ok) setEdit(null); };
  const send = async () => { if (!ci) return; const r = await run(() => shareCheckIn(slug, ci.id, { value: Number(ci.value), confidence: Number(ci.confidence), note: ci.note })); if (r.ok) setCi(null); };
  return (
    <section className="flex flex-col gap-2" data-kr-shares>
      <div className="flex items-center gap-3">
        <h3 className="m-0 flex-1 text-base font-bold text-fg">{t("share.title")}</h3>
        {d.spread && <span className="text-xs text-fg-muted" data-share-spread>{t("share.spread", { low: d.spread.low, high: d.spread.high })}</span>}
        {d.shares.length > 0 && <span className="text-xs text-fg-muted" data-share-total>{t("share.total", { v: d.total })}</span>}
      </div>
      {!edit && d.history.length > 0 && <div data-share-history><p className="m-0 text-xs font-semibold text-fg-muted">{t("share.history")}</p><SpreadBand label={t("share.history")} points={d.history} /></div>}
      {!edit && (d.shares.length ? <ul className="m-0 flex list-none flex-col gap-2 p-0">{d.shares.map((s) => (
        <li key={s.id} className="flex flex-col gap-2 rounded-box bg-page p-3" data-share={s.unitName}>
          <span className="flex items-center gap-3 text-sm">
            <span className="flex min-w-0 flex-1 flex-col gap-1">
              <span className="font-semibold text-fg">{s.unitName}</span>
              <span className="text-xs text-fg-muted">{t("share.line", { v: s.valueText, target: s.targetText })}{s.confidence !== null ? ` · ${t("share.conf", { n: s.confidence })}` : ""}{s.by ? ` · ${s.by}` : ""}</span>
            </span>
            {s.canCheckIn && ci?.id !== s.id && <Button onClick={() => setCi({ id: s.id, value: s.value === null ? "" : String(s.value), confidence: String(s.confidence ?? 7), note: "" })}>{t("share.checkIn")}</Button>}
          </span>
          {ci?.id === s.id && <span className="flex items-center gap-2" data-share-form>
            <TextInput aria-label={t("share.valueFor", { team: s.unitName })} inputMode="decimal" value={ci.value} onChange={(e) => setCi({ ...ci, value: e.target.value })} />
            <Select aria-label={t("share.confFor", { team: s.unitName })} width="sm" value={ci.confidence} onChange={(v) => setCi({ ...ci, confidence: v })} options={CONF} />
            <TextInput aria-label={t("checkin.note")} maxLength={280} placeholder={t("checkin.note")} value={ci.note} onChange={(e) => setCi({ ...ci, note: e.target.value })} />
            <Button variant="primary" onClick={send}>{t("common.save")}</Button><Button onClick={() => setCi(null)}>{t("common.cancel")}</Button>
          </span>}
        </li>))}</ul> : <p className="m-0 text-sm text-fg-muted">{t("share.none")}</p>)}
      {edit && <div className="flex flex-col gap-2" data-share-edit>
        {edit.map((e, i) => <span key={i} className="flex items-center gap-2">
          <Select aria-label={t("share.team", { n: i + 1 })} value={e.unitId} onChange={(v) => setEdit(edit.map((x, j) => j === i ? { ...x, unitId: v } : x))} placeholder={t("share.pickTeam")} options={d.units} />
          <TextInput aria-label={t("share.targetFor", { n: i + 1 })} inputMode="decimal" placeholder={t("share.target")} value={e.target} onChange={(ev) => setEdit(edit.map((x, j) => j === i ? { ...x, target: ev.target.value } : x))} />
          <Button variant="ghost" onClick={() => setEdit(edit.filter((_, j) => j !== i))}>{t("share.remove")}</Button>
        </span>)}
        <span className="flex gap-2"><Button onClick={() => setEdit([...edit, { unitId: "", target: "" }])}>{t("share.add")}</Button><span className="flex-1" />
          <Button variant="primary" onClick={save}>{t("common.save")}</Button><Button onClick={() => setEdit(null)}>{t("common.cancel")}</Button></span>
      </div>}
      {d.canEdit && !edit && <span className="flex"><Button variant="ghost" onClick={() => setEdit(d.shares.map((s) => ({ unitId: s.unitId, target: String(s.target) })))}>{t("share.edit")}</Button></span>}
    </section>
  );
}
