"use client";
import { useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useApp, useT } from "../Strings";
import { useWrite } from "../useWrite";
import { Button } from "../Button";
import { Modal, ConfirmDelete } from "../Modal";
import { Field, TextInput } from "../Field";
import { ContentBox } from "../ContentBox";
import { type Column } from "../DataTable";
import { ListBox, type ListFilter } from "../templates/ListBox";
import { EmptyState } from "../EmptyState";
import { saveReport, shareReport, deleteReport, emailReport } from "@/lib/db/reportActions";
import type { SavedReport } from "@/lib/db/reports";

/** "Save report" (F11): keeps the open tab with its period and team filter, privately or shared with everyone. */
export function SaveReportButton() {
  const t = useT();
  const { slug } = useApp();
  const { run } = useWrite();
  const params = useSearchParams();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [shared, setShared] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const keep = new URLSearchParams([...params].filter(([k]) => ["tab", "period", "unit", "from", "to"].includes(k)));
  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) { setError(t("reports.err.name")); return; }
    const r = await run(() => saveReport(slug, { name, query: keep.toString(), shared }));
    if (r.ok) { setOpen(false); setName(""); setShared(false); } else setError(r.message);
  };
  return <>
    <Button onClick={() => setOpen(true)}>{t("reports.save")}</Button>
    <Modal open={open} onOpenChange={setOpen} title={t("reports.saveTitle")}>
      <form onSubmit={save} className="flex flex-col gap-4" data-save-report>
        <Field label={t("reports.name")}><TextInput maxLength={80} value={name} onChange={(e) => { setName(e.target.value); setError(null); }} /></Field>
        <label className="flex items-center gap-2 text-sm text-fg"><input type="checkbox" className="h-4 w-4 accent-accent" checked={shared} onChange={(e) => setShared(e.target.checked)} />{t("reports.shareOrg")}</label>
        {error && <p role="alert" className="m-0 text-sm text-danger-fg">{error}</p>}
        <div className="flex justify-end gap-2"><Button type="button" onClick={() => setOpen(false)}>{t("common.cancel")}</Button><Button type="submit" variant="primary">{t("common.save")}</Button></div>
      </form>
    </Modal>
  </>;
}

/** Reports › Saved: my saved reports and the shared ones; open, share or delete (owner). */
export function SavedReports({ rows }: { rows: SavedReport[] }) {
  const t = useT();
  const { slug } = useApp();
  const { run } = useWrite();
  const [del, setDel] = useState<SavedReport | null>(null);
  const columns: Column<SavedReport>[] = [
    { key: "name", header: t("reports.col.name"), cell: (r) => <Link prefetch={false} href={`/${slug}/reports?${r.query}`} className="font-semibold text-fg underline-offset-2 hover:underline">{r.name}</Link> },
    { key: "owner", header: t("reports.col.owner"), cell: (r) => r.owner },
    { key: "shared", header: t("reports.col.shared"), cell: (r) => t(r.shared ? "reports.sharedYes" : "reports.sharedNo") },
    { key: "email", header: t("reports.col.email"), cell: (r) => (r.mine ? t(r.emailWeekly ? "reports.emailWeekly" : "reports.emailNone") : "—") },
    { key: "act", header: "", align: "right", cell: (r) => r.mine ? <span className="flex justify-end gap-2">
      <Button size="sm" variant="ghost" onClick={() => run(() => emailReport(slug, r.id, !r.emailWeekly))} data-report-email={r.emailWeekly ? "on" : "off"}>{t(r.emailWeekly ? "reports.emailOff" : "reports.emailOn")}</Button>
      <Button size="sm" variant="ghost" onClick={() => run(() => shareReport(slug, r.id, !r.shared))}>{t(r.shared ? "reports.unshare" : "reports.share")}</Button>
      <Button size="sm" variant="ghost" aria-label={`${t("reports.delete")}: ${r.name}`} onClick={() => setDel(r)}>{t("common.delete")}</Button></span> : null },
  ];
  const filters: ListFilter<SavedReport>[] = [{ key: "shared", label: t("reports.col.shared"), options: [{ value: "yes", label: t("reports.sharedYes") }, { value: "no", label: t("reports.sharedNo") }], test: (r, v) => r.shared === (v === "yes") }];
  if (!rows.length) return <ContentBox boxKey="reports.saved" title={t("reports.saved")} sub={t("reports.savedSub")}><EmptyState title={t("reports.savedEmpty")} sub={t("reports.savedEmptySub")} /></ContentBox>;
  return (
    <ListBox<SavedReport> boxKey="reports.saved" title={t("reports.saved")} sub={t("reports.savedSub")} rows={rows} rowKey={(r) => r.id} columns={columns} pageBar filters={filters}
      search={{ placeholder: t("reports.savedSearch"), text: (r) => `${r.name} ${r.owner}` }}>
      {del && <ConfirmDelete open onOpenChange={(o) => !o && setDel(null)} title={t("reports.deleteTitle", { name: del.name })} body={t("reports.deleteBody")} onConfirm={() => { run(() => deleteReport(slug, del.id)); setDel(null); }} />}
    </ListBox>
  );
}
