"use client";
import { useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { ContentBox } from "../ContentBox";
import { SectionTabs } from "../SectionTabs";
import { DataTable } from "../DataTable";
import { ListEditor, type EditRow, type EditField } from "../ListEditor";
import { Button } from "../Button";
import { Field, TextInput } from "../Field";
import { IconButton } from "../IconButton";
import { ProgressBar } from "../ProgressBar";
import { PersonAvatar } from "../PersonAvatar";
import { StatusPill } from "../StatusPill";
import { useApp, useT } from "../Strings";
import { useWrite } from "../useWrite";
import { PlanItemModal, type ItemTarget } from "../plan/PlanItemModal";
import { DeletePillarModal } from "../plan/DeletePillarModal";
import { saveFoundation, saveFoundationItems } from "@/lib/db/strategyActions";
import type { Status, FoundationSection } from "@/lib/domain/enums";

type Item = { id: string; section: FoundationSection; key: string; text: string; value: string; extra: Record<string, unknown> };
export type FoundationVM = {
  title: string; purpose: string; vision: string; mission: string; items: Item[];
  pillars: { id: string; name: string; description: string; ownerId: string | null; progress: number; status: Status; objectives: number }[];
  people: Record<string, { name: string; initials: string; color: string }>;
  events: { id: string; at: number; actor: string; kind: string; entityType: string; section: string | null; field: string | null; before: unknown; after: unknown }[];
};

const TABS = ["overview", "pillars", "wtp", "htw", "horizons", "values", "history"] as const;
type Tab = (typeof TABS)[number];
/** Which item sections each tab edits, and the columns shown. */
const SECTIONS: Partial<Record<Tab, { section: FoundationSection; title: string; fields: EditField["name"][] }[]>> = {
  wtp: [{ section: "wtp", title: "fnd.tab.wtp", fields: ["key", "text"] }],
  htw: [{ section: "htw", title: "fnd.tab.htw", fields: ["key", "text"] }],
  horizons: [{ section: "ambition", title: "fnd.ambition", fields: ["key", "value"] }, { section: "horizon", title: "fnd.horizons", fields: ["key", "text", "value"] }],
  values: [{ section: "value", title: "fnd.values", fields: ["key", "text"] }, { section: "guardrail", title: "fnd.guardrails", fields: ["key", "value"] }],
};
const COL: Record<FoundationSection, Partial<Record<EditField["name"], string>>> = {
  wtp: { key: "fnd.col.choice", text: "fnd.col.text" }, htw: { key: "fnd.col.choice", text: "fnd.col.text" },
  ambition: { key: "fnd.col.name", value: "fnd.col.value" }, horizon: { key: "fnd.col.name", text: "fnd.col.focus", value: "fnd.col.budget" },
  value: { key: "fnd.col.name", text: "fnd.col.behaviour" }, guardrail: { key: "fnd.col.name", value: "fnd.col.value" }, our_part: { key: "fnd.col.name", text: "fnd.col.text" },
};

export function FoundationView({ f, canEdit }: { f: FoundationVM; canEdit: boolean }) {
  const t = useT();
  const { slug } = useApp();
  const { run } = useWrite();
  const router = useRouter();
  const path = usePathname();
  const params = useSearchParams();
  const tab: Tab = (TABS as readonly string[]).includes(params.get("tab") ?? "") ? (params.get("tab") as Tab) : "overview";
  const setTab = (v: string) => { const q = new URLSearchParams(params); q.set("tab", v); router.replace(`${path}?${q}`); };
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<Record<string, EditRow[]>>({});
  const [over, setOver] = useState({ title: f.title, vision: f.vision, purpose: f.purpose, mission: f.mission });
  const [pillarEdit, setPillarEdit] = useState<ItemTarget | null>(null);
  const [pillarDel, setPillarDel] = useState<{ id: string; name: string } | null>(null);
  const rows = (s: FoundationSection) => f.items.filter((i) => i.section === s);
  const peopleOpts = Object.entries(f.people).map(([value, p]) => ({ value, label: p.name }));
  const editable = canEdit && tab !== "history";

  const startEdit = () => {
    setDraft(Object.fromEntries((SECTIONS[tab] ?? []).map((s) => [s.section, rows(s.section).map((r) => ({ id: r.id, key: r.key, text: r.text, value: r.value }))])));
    setOver({ title: f.title, vision: f.vision, purpose: f.purpose, mission: f.mission });
    setEditing(true);
  };
  const save = async () => {
    if (tab === "overview") await run(() => saveFoundation(slug, over));
    for (const s of SECTIONS[tab] ?? []) await run(() => saveFoundationItems(slug, s.section, draft[s.section] ?? []));
    setEditing(false);
  };

  const sectionTable = (s: { section: FoundationSection; title: string; fields: EditField["name"][] }) => (
    <div key={s.section} className="mb-6">
      {(SECTIONS[tab]?.length ?? 0) > 1 && <h3 className="kicker mb-2 mt-2">{t(s.title)}</h3>}
      {editing
        ? <ListEditor label={t(s.title)} rows={draft[s.section] ?? []} onChange={(r) => setDraft((d) => ({ ...d, [s.section]: r }))} fields={s.fields.map((n) => ({ name: n, label: t(COL[s.section][n] ?? ""), width: n === "key" ? "1fr" : n === "value" ? "200px" : "2fr" }))} />
        : <DataTable label={t(s.title)} rows={rows(s.section)} rowKey={(r) => r.id}
            columns={s.fields.map((n) => ({ key: n, header: t(COL[s.section][n] ?? ""), cell: (r: Item) => n === "key" ? <b className="font-semibold">{r.key}</b> : <span className="text-t2">{r[n]}</span> }))} />}
    </div>
  );

  return (
    <ContentBox boxKey="foundation" title={t("fnd.box")}
      actions={editable && tab !== "pillars" ? (editing
        ? <><Button onClick={() => setEditing(false)}>{t("common.cancel")}</Button><Button variant="primary" onClick={save}>{t("common.save")}</Button></>
        : <Button onClick={startEdit}>{t("common.edit")}</Button>)
        : tab === "pillars" && canEdit ? <Button onClick={() => setPillarEdit({ table: "pillars", values: { name: "", description: "", ownerId: "" } })}>{t("fnd.addPillar")}</Button> : undefined}
      bar={<div className="py-2"><SectionTabs label={t("fnd.tabs")} tabs={TABS.map((x) => ({ value: x, label: t(`fnd.tab.${x}`) }))} value={tab} onChange={setTab} disabled={editing} /></div>}>
      <div className="pt-3">
        {tab === "overview" && (editing
          ? <div className="flex max-w-[860px] flex-col gap-4">
              {(["title", "vision", "purpose", "mission"] as const).map((k) => <Field key={k} label={t(k === "title" ? "fnd.strategyTitle" : `fnd.${k}`)}><TextInput value={over[k]} onChange={(e) => setOver({ ...over, [k]: e.target.value })} /></Field>)}
            </div>
          : <dl className="m-0 grid max-w-[980px] grid-cols-[160px_1fr] gap-x-6 gap-y-4 text-[15.5px]">
              {(["vision", "purpose", "mission"] as const).map((k) => <div key={k} className="contents"><dt className="kicker pt-1">{t(`fnd.${k}`)}</dt><dd className="m-0 text-ink">{f[k]}</dd></div>)}
              <dt className="kicker pt-1">{t("fnd.tab.pillars")}</dt><dd className="m-0 flex flex-wrap gap-2">{f.pillars.map((p) => <StatusPill key={p.id} status={p.status} dot label={`${p.name} · ${p.progress} %`} />)}</dd>
            </dl>)}

        {tab === "pillars" && (
          <DataTable label={t("fnd.tab.pillars")} rows={f.pillars} rowKey={(p) => p.id} columns={[
            { key: "name", header: t("fnd.col.name"), sort: (p) => p.name, cell: (p) => <span className="flex flex-col"><b className="font-semibold">{p.name}</b><span className="text-[13px] text-mut">{p.description}</span></span> },
            { key: "owner", header: t("plan.col.owner"), cell: (p) => { const o = p.ownerId ? f.people[p.ownerId] : null; return o ? <span className="flex items-center gap-2"><PersonAvatar initials={o.initials} color={o.color} size={22} />{o.name}</span> : "—"; } },
            { key: "objs", header: t("fnd.col.objectives"), align: "right", sort: (p) => p.objectives, cell: (p) => p.objectives },
            { key: "progress", header: t("plan.col.progress"), sort: (p) => p.progress, cell: (p) => <span className="flex items-center gap-3"><ProgressBar value={p.progress} status={p.status} width={120} /><b className="text-navy">{p.progress} %</b></span> },
            ...(canEdit ? [{ key: "x", header: "", width: "80px", cell: (p: FoundationVM["pillars"][number]) => <span className="flex">
              <IconButton icon="pencil" label={`${t("common.edit")} ${p.name}`} onClick={() => setPillarEdit({ table: "pillars", id: p.id, values: { name: p.name, description: p.description, ownerId: p.ownerId ?? "" } })} />
              <IconButton icon="trash" danger label={`${t("common.delete")} ${p.name}`} onClick={() => setPillarDel(p)} />
            </span> }] : []),
          ]} />
        )}

        {SECTIONS[tab]?.map(sectionTable)}

        {tab === "history" && (
          <DataTable label={t("fnd.tab.history")} rows={f.events} rowKey={(e) => e.id} columns={[
            { key: "at", header: t("fnd.history.when"), sort: (e) => -e.at, cell: (e) => <span className="whitespace-nowrap text-t2">{new Date(e.at).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}</span> },
            { key: "who", header: t("fnd.history.who"), cell: (e) => e.actor },
            { key: "what", header: t("fnd.history.what"), cell: (e) => <span>{t(`event.${e.kind}`)} {t(`entity.${e.entityType}`)}{e.field ? ` · ${e.field}` : ""}</span> },
            { key: "change", header: t("fnd.history.change"), cell: (e) => <span className="flex flex-wrap items-center gap-2">
              {e.before != null && <s className="text-[var(--st-off-tx)]">{String(e.before)}</s>}{e.before != null && e.after != null && "→"}
              {e.after != null && <span className="text-[var(--st-on-tx)]">{String(e.after)}</span>}</span> },
          ]} />
        )}
      </div>
      {pillarEdit && <PlanItemModal target={pillarEdit} onClose={() => setPillarEdit(null)} people={peopleOpts} pillars={[]} />}
      {pillarDel && <DeletePillarModal pillar={pillarDel} onClose={() => setPillarDel(null)} objectiveCount={f.pillars.find((p) => p.id === pillarDel.id)?.objectives ?? 0}
        others={f.pillars.filter((p) => p.id !== pillarDel.id).map((p) => ({ value: p.id, label: p.name }))} />}
    </ContentBox>
  );
}
