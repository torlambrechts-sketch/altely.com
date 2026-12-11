"use client";
import { useState } from "react";
import { useApp, useT } from "../Strings";
import { useWrite } from "../useWrite";
import { publishTemplate } from "@/lib/db/templateActions";
import { Button } from "../Button";
import { ListBox, type ListFilter } from "../templates/ListBox";
import type { Column } from "../DataTable";
import { ObjectiveForm } from "../home/OkrEdit";
import { TEMPLATES, TEMPLATE_FUNCTIONS, TEMPLATE_PRIORITIES, type OkrTemplate } from "@/lib/domain/templates";
import type { OkrOptions } from "../home/types";

/** Execution › Library (F17): OKR templates by function and priority type; "Use template" starts a new objective with its key results. */
export function OkrLibrary({ options, ours = [], toolbar, usage = {} }: { toolbar?: React.ReactNode; options: OkrOptions; /** The organisation's own templates (F17). */ ours?: OkrTemplate[]; /** F17: times used and average final score per template. */ usage?: Record<string, { n: number; score: number | null }> }) {
  const t = useT();
  const { slug } = useApp();
  const { run } = useWrite();
  const all = [...ours, ...TEMPLATES];
  const publish = (x: OkrTemplate) => (x.canPublish ? <Button size="sm" variant="ghost" onClick={() => run(() => publishTemplate(slug, x.id.slice(4), !x.published))}>{t(x.published ? "library.unpublish" : "library.publish")}</Button> : null);
  const [using, setUsing] = useState<string | null>(null);
  const can = options.units.length > 0;
  const use = (x: OkrTemplate) => (can ? <Button size="sm" variant="outline" aria-label={`${t("library.use")}: ${x.title}`} onClick={() => setUsing(x.id)}>{t("library.use")}</Button> : null);
  const filters: ListFilter<OkrTemplate>[] = [
    { key: "fn", label: t("library.function"), options: TEMPLATE_FUNCTIONS.map((f) => ({ value: f, label: t(`library.fn.${f}`) })), test: (x, v) => x.fn === v },
    { key: "priority", label: t("library.priority"), options: TEMPLATE_PRIORITIES.map((f) => ({ value: f, label: t(`library.pr.${f}`) })), test: (x, v) => x.priority === v },
  ];
  const columns: Column<OkrTemplate>[] = [
    { key: "title", header: t("grade.col.objective"), sort: (x) => x.title, cell: (x) => <span className="flex flex-col py-1"><b className="text-sm text-fg">{x.title}</b><span className="text-xs text-fg-muted">{[t(`library.fn.${x.fn}`), x.priority ? t(`library.pr.${x.priority}`) : ""].filter(Boolean).join(" · ")}</span></span> },
    { key: "krs", header: t("okrEdit.keyResults"), cell: (x) => <span className="text-sm text-fg-2">{x.krs.map((k) => k.title).join(" · ")}</span> },
    { key: "act", header: "", align: "right", cell: use },
  ];
  return <>
    <ListBox<OkrTemplate> boxKey="execution.library" title={t("library.box")} sub={t("library.sub")} rows={all} rowKey={(x) => x.id} columns={columns} opens={() => false} view="cards" only toolbar={toolbar}
      filters={filters} search={{ placeholder: t("library.search"), text: (x) => `${x.title} ${x.krs.map((k) => k.title).join(" ")}` }}
      cards={(x) => <div className="flex h-full flex-col gap-3" data-template={x.id}>
        <span className="kicker">{[t(`library.fn.${x.fn}`), x.priority ? t(`library.pr.${x.priority}`) : ""].filter(Boolean).join(" · ")}</span>
        <h3 className="m-0 text-base font-bold text-fg">{x.title}</h3>
        <ul className="m-0 flex list-disc flex-col gap-1 pl-4 text-sm text-fg-2">{x.krs.map((k) => <li key={k.title}>{k.title}</li>)}</ul>
        {x.initiatives.length > 0 && <p className="m-0 text-xs text-fg-muted">{t("library.initiatives", { list: x.initiatives.join(" · ") })}</p>}
        <p className="m-0 text-xs text-fg-muted" data-template-usage>{usage[x.id] ? [t("library.used", { n: usage[x.id]!.n }), usage[x.id]!.score != null ? t("library.avgScore", { n: usage[x.id]!.score!.toFixed(1) }) : ""].filter(Boolean).join(" · ") : t("library.unused")}</p>
        {x.fn === "ours" && !x.published && <p className="m-0 text-xs font-semibold text-fg-2" data-template-draft>{t("library.draft")}</p>}
        <div className="mt-auto flex justify-end gap-2">{publish(x)}{use(x)}</div>
      </div>} />
    {using && <ObjectiveForm open onOpenChange={(o) => !o && setUsing(null)} options={options} templateId={using} templates={ours} />}
  </>;
}
