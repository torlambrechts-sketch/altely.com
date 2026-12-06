"use client";
import { useMemo, useState } from "react";
import Link from "next/link";
import { ContentBox } from "../ContentBox";
import { FilterBar, type FilterValues } from "../FilterBar";
import { ViewSwitch } from "../ViewSwitch";
import { DataTable } from "../DataTable";
import { KanbanBoard } from "../KanbanBoard";
import { PersonAvatar } from "../PersonAvatar";
import { useT } from "../Strings";
import { INBOX_TYPES } from "@/lib/domain/enums";
import type { InboxItem } from "@/lib/db/people";

export function InboxView({ items, people, me }: { items: InboxItem[]; people: Record<string, { name: string; initials: string; color: string }>; me: string }) {
  const t = useT();
  const [view, setView] = useState("list");
  const [q, setQ] = useState("");
  const [f, setF] = useState<FilterValues>({ assignee: me });
  const list = useMemo(() => items.filter((i) => (!q || `${i.title} ${i.context}`.toLowerCase().includes(q.toLowerCase())) && (!f.type || i.type === f.type) && (!f.assignee || i.assigneeId === f.assignee)), [items, q, f]);
  const who = (id: string) => { const p = people[id]; return p ? <span className="flex items-center gap-2"><PersonAvatar initials={p.initials} color={p.color} size={22} />{p.name}</span> : "—"; };
  const open = (i: InboxItem) => <Link href={i.href} className="font-semibold text-ink hover:text-navy">{i.title}</Link>;
  return (
    <ContentBox boxKey="inbox" title={t("inbox.box")} sub={t("plan.items", { n: list.length })}
      actions={<ViewSwitch label={t("inbox.box")} options={[{ value: "list", label: t("inbox.list") }, { value: "board", label: t("inbox.board") }]} value={view} onChange={setView} />}
      bar={<FilterBar filterSetId="inbox" placeholder={t("inbox.search")} q={q} onQ={setQ} values={f} onValues={setF} count={t("plan.items", { n: list.length })}
        filters={[{ key: "type", label: t("inbox.type"), options: INBOX_TYPES.map((x) => ({ value: x, label: t(`inbox.t.${x}`) })) }, { key: "assignee", label: t("inbox.assignee"), options: Object.entries(people).map(([value, p]) => ({ value, label: p.name })) }]} />}>
      {view === "list" && <DataTable label={t("inbox.box")} rows={list} rowKey={(i) => i.id} groupPill={(i) => <span className="rounded bg-soft px-1.5 py-0.5 text-[12px] font-bold uppercase tracking-[.06em] text-t2">{t(`inbox.t.${i.type}`)}</span>}
        columns={[
          { key: "t", header: t("inbox.item"), cell: open },
          { key: "c", header: t("inbox.context"), cell: (i) => <span className="text-t2">{i.context}</span> },
          { key: "a", header: t("inbox.assignee"), cell: (i) => who(i.assigneeId) },
        ]} />}
      {view === "board" && <KanbanBoard label={t("inbox.box")} cards={list} cardKey={(i) => i.id} column={(i) => i.type} columns={INBOX_TYPES.map((x) => ({ value: x, label: t(`inbox.t.${x}`) }))}
        renderCard={(i) => <div className="flex flex-col gap-1.5 text-[14px]">{open(i)}<span className="text-[13px] text-mut">{i.context}</span>{who(i.assigneeId)}</div>} />}
    </ContentBox>
  );
}
