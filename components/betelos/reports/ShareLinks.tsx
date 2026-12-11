"use client";
import { useState } from "react";
import { useApp, useT } from "../Strings";
import { useWrite } from "../useWrite";
import { Button } from "../Button";
import { Field, TextInput } from "../Field";
import { ContentBox } from "../ContentBox";
import { DataTable, type Column } from "../DataTable";
import { EmptyState } from "../EmptyState";
import { createShareLink, revokeShareLink } from "@/lib/db/shareLinkActions";
import type { ShareLinkRow } from "@/lib/db/shareLinks";

/** F13 Reports › Board (admins): anonymous, read-only links to the board pack that stop on a date; revoke at once. */
export function ShareLinksBox({ rows }: { rows: ShareLinkRow[] }) {
  const t = useT();
  const { slug } = useApp();
  const { run } = useWrite();
  const [expiresOn, setExpiresOn] = useState("");
  const [label, setLabel] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [url, setUrl] = useState<string | null>(null);
  const create = async (e: React.FormEvent) => {
    e.preventDefault();
    let made: string | undefined;
    const r = await run(async () => { const x = await createShareLink(slug, { expiresOn, label }); made = x.ok ? x.url : undefined; return x; });
    if (r.ok) { setUrl(made ?? null); setError(null); setLabel(""); } else setError(r.message);
  };
  const columns: Column<ShareLinkRow>[] = [
    { key: "label", header: t("shareLink.col.label"), cell: (r) => r.label || "—" },
    { key: "by", header: t("shareLink.col.by"), cell: (r) => r.createdBy },
    { key: "expires", header: t("shareLink.col.expires"), cell: (r) => <span data-share-state={r.active ? "active" : "expired"}>{t(r.active ? "shareLink.until" : "shareLink.expired", { date: r.expiresOn })}</span> },
    { key: "act", header: "", align: "right", cell: (r) => <Button size="sm" variant="ghost" aria-label={`${t("shareLink.revoke")}: ${r.label || r.expiresOn}`} onClick={() => run(() => revokeShareLink(slug, r.id))}>{t("shareLink.revoke")}</Button> },
  ];
  return (
    <ContentBox boxKey="reports.board.share" title={t("shareLink.title")} sub={t("shareLink.sub")}>
      <div className="flex flex-col gap-4 p-4">
        <form onSubmit={create} className="flex flex-wrap items-end gap-3" data-share-form>
          <Field label={t("shareLink.expiresOn")}><TextInput type="date" value={expiresOn} onChange={(e) => { setExpiresOn(e.target.value); setError(null); }} /></Field>
          <Field label={t("shareLink.label")}><TextInput value={label} maxLength={80} placeholder={t("shareLink.labelHint")} onChange={(e) => setLabel(e.target.value)} /></Field>
          <Button type="submit" variant="primary">{t("shareLink.create")}</Button>
          {error && <p role="alert" className="m-0 w-full text-sm text-danger-fg">{error}</p>}
        </form>
        {url && <div className="flex flex-col gap-2 rounded-box bg-soft p-3" data-share-url>
          <Field label={t("shareLink.copy")}><TextInput readOnly value={url} onFocus={(e) => e.currentTarget.select()} /></Field>
          <p className="m-0 text-xs text-fg-muted">{t("shareLink.once")}</p>
        </div>}
      </div>
      {rows.length ? <DataTable label={t("shareLink.title")} columns={columns} rows={rows} rowKey={(r) => r.id} /> : <EmptyState title={t("shareLink.empty")} />}
    </ContentBox>
  );
}
