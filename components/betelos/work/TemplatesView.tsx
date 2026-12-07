"use client";
import { useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { CardGrid, CardKicker, CardTitle, CardText, CardFooter } from "../CardGrid";
import { ContentBox } from "../ContentBox";
import { FilterBar, type FilterValues } from "../FilterBar";
import { ViewSwitch } from "../ViewSwitch";
import { DataTable } from "../DataTable";
import { KanbanBoard } from "../KanbanBoard";
import { StrategyChip } from "../StrategyChip";
import { Button } from "../Button";
import { IconButton } from "../IconButton";
import { Modal, ConfirmDelete } from "../Modal";
import { Field, Select, TextInput } from "../Field";
import { useApp, useT } from "../Strings";
import { useWrite } from "../useWrite";
import { addTemplate, publishTemplate, deleteTemplate } from "@/lib/db/peopleActions";
import { TEMPLATE_TYPES } from "@/lib/domain/enums";

export type TemplateRow = { id: string; type: (typeof TEMPLATE_TYPES)[number]; name: string; category: string; description: string; source: string; published: boolean };

/** Central library: Cards, List, Kanban (by type) on the shared list components. Company templates: anyone drafts, admins publish. */
export function TemplatesView({ rows, isAdmin }: { rows: TemplateRow[]; isAdmin: boolean }) {
  const t = useT();
  const { slug } = useApp();
  const { run } = useWrite();
  const [view, setView] = useState("cards");
  const [q, setQ] = useState("");
  // ?type=goal (from Goals "Suggest a template") preselects the type filter.
  const typeParam = useSearchParams().get("type");
  const [f, setF] = useState<FilterValues>(typeParam ? { type: typeParam } : {});
  const [add, setAdd] = useState<Record<string, string> | null>(null);
  const [del, setDel] = useState<TemplateRow | null>(null);
  const list = useMemo(() => rows.filter((r) => (!q || `${r.name} ${r.category} ${r.description}`.toLowerCase().includes(q.toLowerCase())) && (!f.type || r.type === f.type) && (!f.source || r.source === f.source)), [rows, q, f]);
  const state = (r: TemplateRow) => <StrategyChip kind={r.source === "company" ? (r.published ? "approved" : "draft") : "same"} label={t(r.source === "company" ? (r.published ? "tpl.published" : "tpl.draft") : "tpl.betelos")} />;
  const actions = (r: TemplateRow) => r.source === "company" ? <span className="flex items-center gap-1">
    {isAdmin && <Button variant="ghost" onClick={() => run(() => publishTemplate(slug, r.id, !r.published))}>{t(r.published ? "tpl.unpublish" : "tpl.publish")}</Button>}
    {(isAdmin || !r.published) && <IconButton icon="trash" danger label={`${t("common.delete")} ${r.name}`} onClick={() => setDel(r)} />}
  </span> : null;
  return (
    <ContentBox boxKey="templates" title={t("tpl.box")} sub={t("plan.items", { n: list.length })}
      actions={<ViewSwitch label={t("tpl.box")} options={["cards", "list", "kanban"].map((v) => ({ value: v, label: t(`tpl.view.${v}`) }))} value={view} onChange={setView} />}
      bar={<FilterBar filterSetId="templates" placeholder={t("tpl.search")} q={q} onQ={setQ} values={f} onValues={setF} count={t("plan.items", { n: list.length })}
        filters={[{ key: "type", label: t("inbox.type"), options: TEMPLATE_TYPES.map((x) => ({ value: x, label: t(`tpl.type.${x}`) })) }, { key: "source", label: t("tpl.source"), options: [{ value: "betelos", label: t("tpl.betelos") }, { value: "company", label: t("tpl.company") }] }]}
        action={<Button variant="primary" onClick={() => setAdd({ type: "initiative", name: "", category: "", description: "" })}>{t("tpl.add")}</Button>} />}>
      {view === "cards" && (
        <CardGrid label={t("tpl.box")} cards={list} cardKey={(r) => r.id} dataAttr={(r) => r.name} renderCard={(r) => <>
          <CardKicker right={state(r)}>{t(`tpl.type.${r.type}`)} · {r.category}</CardKicker>
          <CardTitle>{r.name}</CardTitle>
          <CardText>{r.description}</CardText>
          <CardFooter>{actions(r)}</CardFooter>
        </>} />
      )}
      {view === "list" && <DataTable label={t("tpl.box")} rows={list} rowKey={(r) => r.id} groupPill={(r) => <span className="rounded bg-soft px-1.5 py-0.5 text-[12px] font-bold uppercase tracking-[.06em] text-t2">{t(`tpl.type.${r.type}`)}</span>}
        columns={[
          { key: "n", header: t("plan.f.name"), sort: (r) => r.name, cell: (r) => <b className="font-semibold">{r.name}</b> },
          { key: "c", header: t("tpl.category"), sort: (r) => r.category, cell: (r) => r.category },
          { key: "d", header: t("plan.f.description"), cell: (r) => <span className="line-clamp-1 text-t2">{r.description}</span> },
          { key: "s", header: t("tpl.source"), cell: state },
          { key: "x", header: "", cell: (r) => actions(r) },
        ]} />}
      {view === "kanban" && <KanbanBoard label={t("tpl.box")} cards={list} cardKey={(r) => r.id} column={(r) => r.type} columns={TEMPLATE_TYPES.map((x) => ({ value: x, label: t(`tpl.type.${x}`) }))}
        renderCard={(r) => <div className="flex flex-col gap-1"><b className="text-[14.5px] font-semibold">{r.name}</b><span className="text-[13px] text-mut">{r.category}</span>{state(r)}</div>} />}
      {add && (
        <Modal open onOpenChange={(o) => !o && setAdd(null)} title={t("tpl.addTitle")}
          actions={<><Button onClick={() => setAdd(null)}>{t("common.cancel")}</Button><Button variant="primary" onClick={async () => { const r = await run(() => addTemplate(slug, { type: add.type as TemplateRow["type"], name: add.name!, category: add.category, description: add.description })); if (r.ok) setAdd(null); }}>{t("common.save")}</Button></>}>
          <div className="grid grid-cols-2 gap-4">
            <Field label={t("plan.f.name")}><TextInput autoFocus value={add.name} onChange={(e) => setAdd({ ...add, name: e.target.value })} /></Field>
            <Field label={t("inbox.type")}><Select options={TEMPLATE_TYPES.map((x) => ({ value: x, label: t(`tpl.type.${x}`) }))} value={add.type!} onChange={(v) => setAdd({ ...add, type: v })} /></Field>
            <Field label={t("tpl.category")}><TextInput value={add.category} onChange={(e) => setAdd({ ...add, category: e.target.value })} /></Field>
          </div>
          <Field label={t("plan.f.description")}><TextInput value={add.description} onChange={(e) => setAdd({ ...add, description: e.target.value })} /></Field>
        </Modal>
      )}
      {del && <ConfirmDelete open onOpenChange={(o) => !o && setDel(null)} title={t("plan.deleteTitle", { name: del.name })} body={t("plan.deleteBody", { name: del.name })} onConfirm={() => run(() => deleteTemplate(slug, del.id))} />}
    </ContentBox>
  );
}
