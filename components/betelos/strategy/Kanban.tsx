"use client";
import { useMemo, useState } from "react";
import { useApp } from "../Strings";
import { useWrite } from "../useWrite";
import { Modal } from "../Modal";
import { Button } from "../Button";
import { Field, TextInput } from "../Field";
import { checkIn } from "@/lib/db/okrActions";
import type { CheckinStatus } from "@/lib/domain/enums";
import { useT } from "../Strings";
import { ListBox, type ListFilter } from "../templates/ListBox";
import { ProgressBar } from "../ProgressBar";
import { Avatars } from "../home/Okr";
import { FollowUpCount } from "../home/FollowUps";
import { BOARD_COLUMNS, boardColumn } from "@/lib/domain/okr";
import type { KrRow } from "../home/types";
import { filterOptions } from "@/lib/domain/okrFilters";
import { useSearchParams } from "next/navigation";
import { Select } from "../Field";
import { ConfirmMove } from "./KanbanMove";
import { HandOverForm, ObjectiveSummary } from "../home/OkrEdit";
import { KANBAN_BY, kanbanBy, objectiveColumns, type KanbanBy } from "@/lib/domain/okr";
import type { ObjectiveRow } from "../home/types";

const STATUSES = ["on_track", "at_risk", "off_track", "none"] as const;

/** Execution › Kanban: the key results in scope by status. Cards open the key result drawer; search and team filter above. */
export function KrKanban({ krs: all, only, switcher, objectives = [] }: { krs: KrRow[]; only: string[]; switcher?: React.ReactNode; objectives?: ObjectiveRow[] }) {
  const t = useT();
  const sp = useSearchParams();
  // F2: columns by Status (key result cards) or by Team / Owner (objective cards); kept in the link (?by=).
  const [by, setByState] = useState<KanbanBy>(() => kanbanBy(sp.get("by")));
  const setBy = (v: string) => { const b = kanbanBy(v); setByState(b); const u = new URL(window.location.href); if (b === "status") u.searchParams.delete("by"); else u.searchParams.set("by", b); window.history.replaceState(window.history.state, "", u.href); };
  const picker = <label className="flex items-center gap-2 text-sm text-fg-2">{t("kanban.by")}<Select width="sm" value={by} onChange={setBy} options={KANBAN_BY.map((b) => ({ value: b, label: t(`kanban.by.${b}`) }))} data-kanban-by /></label>;
  const bar = <>{picker}{switcher}</>;
  const krs = useMemo(() => all.filter((k) => only.includes(k.id)), [all, only]);
  const { owners, teams } = useMemo(() => filterOptions(krs), [krs]);
  // AC26/AC41: the same search and Status, Owner and Team filters as Table (same keys), so switching views keeps them.
  const filters: ListFilter<KrRow>[] = [
    { key: "status", label: t("outline.status"), options: STATUSES.map((s) => ({ value: s, label: t(`okr.status.${s}`) })), test: (k, v) => (k.status ?? "none") === v },
    { key: "owner", label: t("outline.owner"), options: owners, test: (k, v) => k.owner?.id === v },
    { key: "team", label: t("kanban.team"), options: teams, test: (k, v) => k.unitId === v },
  ];
  const [move, setMove] = useState<{ kr: KrRow; to: CheckinStatus } | null>(null);
  if (by !== "status") return <ObjectiveKanban by={by} objectives={objectives} krs={all} toolbar={bar} />;
  return (<>
    <ListBox<KrRow> boxKey="execution.kanban" title={t("kanban.title")} sub={t(krs.length === 1 ? "home.tree.kr1" : "home.tree.krN", { n: krs.length })}
      rows={krs} rowKey={(k) => k.id} columns={[]} kind="kr" view="board" only toolbar={bar} linkable
      search={{ placeholder: t("outline.search"), text: (k) => `${k.title} ${k.objective} ${k.unitName}` }} filters={filters}
      board={{
        columns: BOARD_COLUMNS.map((c) => ({ value: c.value, tone: c.tone, label: t(`okr.status.${c.value}`) })),
        column: (k) => boardColumn(k.status),
        // AC27: dropping a card in another status column asks for the override reason; cancelling changes nothing.
        onMove: (k, to) => { if (to !== "none" && k.canCheckIn && k.value !== undefined) setMove({ kr: k, to: to as CheckinStatus }); },
        card: (k) => (
          <div className="flex flex-col gap-2" data-card={k.title}>
            <span className="text-xs text-fg-muted">{k.unitName}</span>
            <b className="text-sm font-semibold text-fg">{k.title}</b>
            <span className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold" style={{ color: `var(--st-${k.tone}-tx)` }}>{k.valueShort ?? k.valueText}</span>
              <span className="text-xs text-fg-muted">{k.lastCheckIn ?? "—"}</span>
            </span>
            <ProgressBar value={k.progress} status={k.status ?? "not_started"} width={200} label={t("okr.progressOf", { n: k.progress })} />
            <span className="flex items-center justify-between gap-2">
              <Avatars people={[...(k.owner ? [k.owner] : []), ...k.contributors]} size={24} />
              {k.follow && k.follow.asks + k.follow.actions > 0 && <FollowUpCount kr={k} />}
            </span>
          </div>
        ),
      }} />
    {move && <OverrideForm kr={move.kr} to={move.to} onClose={() => setMove(null)} />}
  </>);
}

/** The status override from the board: reason required; it is saved as this week's check-in with the same value and confidence. */
function OverrideForm({ kr, to, onClose }: { kr: KrRow; to: CheckinStatus; onClose: () => void }) {
  const t = useT();
  const { slug } = useApp();
  const { run } = useWrite();
  const [reason, setReason] = useState(""); const [error, setError] = useState<string | null>(null);
  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (reason.trim().length < 3) { setError(t("checkin.err.overrideReason")); return; }
    const r = await run(() => checkIn(slug, kr.id, { value: kr.value ?? 0, confidence: kr.confidence ?? 5, override: to, overrideReason: reason, note: kr.history[0]?.note ?? "" }));
    if (r.ok) onClose(); else setError(r.message);
  };
  return (
    <Modal open onOpenChange={(o) => !o && onClose()} title={t("kanban.overrideTitle", { kr: kr.title, status: t(`okr.status.${to}`) })}>
      <form onSubmit={save} className="flex flex-col gap-4" data-override-form>
        <p className="m-0 text-sm text-fg-2">{t("kanban.overrideSub")}</p>
        <Field label={t("checkin.overrideReason")}><TextInput maxLength={200} value={reason} onChange={(e) => { setReason(e.target.value); setError(null); }} /></Field>
        {error && <p role="alert" className="m-0 text-sm text-danger-fg">{error}</p>}
        <div className="flex justify-end gap-2"><Button type="button" onClick={onClose}>{t("common.cancel")}</Button><Button type="submit" variant="primary">{t("kanban.overrideSave")}</Button></div>
      </form>
    </Modal>
  );
}

/** F2: objective cards in a column per team or per owner. Dropping on another team moves the objective after a confirm; on another owner, it opens the hand-over with that person picked. */
function ObjectiveKanban({ by, objectives, krs, toolbar }: { by: "team" | "owner"; objectives: ObjectiveRow[]; krs: KrRow[]; toolbar: React.ReactNode }) {
  const t = useT();
  const cols = useMemo(() => objectiveColumns(objectives, by).map((c) => ({ ...c, label: c.value === "none" ? t("kanban.noOwner") : c.label })), [objectives, by, t]);
  const [move, setMove] = useState<{ obj: ObjectiveRow; to: string } | null>(null);
  const krsOf = (o: ObjectiveRow) => krs.filter((k) => o.krIds.includes(k.id));
  return (<>
    <ListBox<ObjectiveRow> boxKey={`execution.kanban.${by}`} title={t(`kanban.title.${by}`)} sub={t("kanban.objectivesN", { n: objectives.length })}
      rows={objectives} rowKey={(o) => o.id} columns={[]} kind="obj" view="board" only toolbar={toolbar} linkable
      search={{ placeholder: t("outline.search"), text: (o) => `${o.title} ${o.unitName ?? ""} ${o.owner?.name ?? ""}` }}
      board={{
        columns: cols,
        column: (o) => (by === "team" ? o.unitId ?? "" : o.owner?.id ?? "none"),
        onMove: (o, to) => { if (o.canEdit && to !== "none") setMove({ obj: o, to }); },
        card: (o) => (
          <div className="flex flex-col gap-2" data-objective-card={o.title}>
            <span className="text-xs text-fg-muted">{by === "team" ? o.owner?.name ?? t("kanban.noOwner") : o.unitName}</span>
            <b className="text-sm font-semibold text-fg">{o.title}</b>
            <ObjectiveSummary krs={krsOf(o)} />
          </div>
        ),
      }} />
    {move && by === "team" && <ConfirmMove obj={move.obj} unitId={move.to} unitName={cols.find((c) => c.value === move.to)?.label ?? ""} onClose={() => setMove(null)} />}
    {move && by === "owner" && <HandOverForm obj={move.obj} initialTo={move.to} onDone={() => setMove(null)} />}
  </>);
}
