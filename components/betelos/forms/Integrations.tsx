"use client";
import { useState } from "react";
import { Button } from "../Button";
import { ContentBox } from "../ContentBox";
import { EmptyState } from "../EmptyState";
import { Field, Select, TextInput, TextArea } from "../Field";
import { Modal, ConfirmDelete } from "../Modal";
import { useWrite } from "../useWrite";
import { useApp, useT } from "../Strings";
import { addWebhook, deleteWebhook, testWebhook, createApiKey, revokeApiKey } from "@/lib/db/integrationActions";
import { WEBHOOK_KINDS, type WebhookKind } from "@/lib/domain/integrations";

type Hook = { id: string; kind: string; url: string; events: string[]; lastStatus: number | null; lastAt: string | null };
type Key = { id: string; name: string; prefix: string; lastUsedAt: string | null; createdAt: string };
const day = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short" }) : "—");

/** Settings › Integrations (F15, F12): Slack, Teams and JSON webhooks; API keys for the public API. */
export function Integrations({ hooks, keys, canEdit, origin }: { hooks: Hook[]; keys: Key[]; canEdit: boolean; origin: string }) {
  const t = useT();
  const { slug } = useApp();
  const { run } = useWrite();
  const [kind, setKind] = useState<WebhookKind>("slack");
  const [url, setUrl] = useState("");
  const [only, setOnly] = useState("all");
  const [err, setErr] = useState("");
  const [name, setName] = useState("");
  const [shown, setShown] = useState<string | null>(null);
  const [del, setDel] = useState<{ id: string; what: "hook" | "key"; label: string } | null>(null);
  const add = async () => { const r = await run(() => addWebhook(slug, { kind, url, events: only === "all" ? [] : ["status.worsened"] })); setErr(r.ok ? "" : r.message); if (r.ok) setUrl(""); };
  const mkKey = async () => { const r = await run(() => createApiKey(slug, name)); if (r.ok) { setShown((r as { key?: string }).key ?? null); setName(""); } };
  const li = "flex items-center gap-3 border-b border-line-subtle py-3 text-sm last:border-b-0";
  return (
    <>
      <ContentBox boxKey="settings.integrations.hooks" title={t("integrations.hooks")} sub={t("integrations.hooksSub")}>
        <div className="flex flex-col gap-4">
          {hooks.length ? (
            <ul className="m-0 list-none p-0" aria-label={t("integrations.hooks")}>
              {hooks.map((h) => (
                <li key={h.id} className={li} data-hook={h.kind}>
                  <b className="w-24 text-fg">{t(`integrations.kind.${h.kind}`)}</b>
                  <span className="flex-1 truncate font-mono text-xs text-fg-2">{h.url}</span>
                  <span className="text-fg-2">{t(h.events.length ? "integrations.onlyWorse" : "integrations.allEvents")}</span>
                  <span className="text-fg-muted" data-last-status>{h.lastAt ? t("integrations.last", { status: h.lastStatus ?? 0, date: day(h.lastAt) }) : t("integrations.never")}</span>
                  {canEdit && <><Button size="sm" variant="ghost" aria-label={`${t("integrations.test")}: ${t(`integrations.kind.${h.kind}`)}`} onClick={() => run(() => testWebhook(slug, h.id))}>{t("integrations.test")}</Button>
                    <Button size="sm" variant="ghost" aria-label={`${t("integrations.remove")}: ${t(`integrations.kind.${h.kind}`)}`} onClick={() => setDel({ id: h.id, what: "hook", label: t(`integrations.kind.${h.kind}`) })}>{t("integrations.remove")}</Button></>}
                </li>
              ))}
            </ul>
          ) : <EmptyState title={t("integrations.noHooks")} />}
          {canEdit && (
            <div className="grid grid-cols-4 items-end gap-3" data-hook-form>
              <Field label={t("integrations.kind")}><Select value={kind} onChange={(v) => setKind(v as WebhookKind)} options={WEBHOOK_KINDS.map((k) => ({ value: k, label: t(`integrations.kind.${k}`) }))} /></Field>
              <span className="col-span-2"><Field label={t("integrations.url")}><TextInput value={url} placeholder={t(`integrations.placeholder.${kind}`)} onChange={(e) => setUrl(e.target.value)} /></Field></span>
              <Field label={t("integrations.events")}><Select value={only} onChange={setOnly} options={[{ value: "all", label: t("integrations.allEvents") }, { value: "worse", label: t("integrations.onlyWorse") }]} /></Field>
              {err && <p role="alert" className="col-span-4 m-0 text-sm text-danger-fg">{err}</p>}
              <span><Button variant="primary" disabled={!url.trim()} onClick={add}>{t("integrations.connect")}</Button></span>
            </div>
          )}
        </div>
      </ContentBox>

      <ContentBox boxKey="settings.integrations.keys" title={t("integrations.keys")} sub={t("integrations.keysSub")}>
        <div className="flex flex-col gap-4">
          {keys.length ? (
            <ul className="m-0 list-none p-0" aria-label={t("integrations.keys")}>
              {keys.map((k) => (
                <li key={k.id} className={li} data-key={k.name}>
                  <b className="flex-1 text-fg">{k.name}</b>
                  <span className="font-mono text-xs text-fg-2">{k.prefix}…</span>
                  <span className="text-fg-muted">{t("integrations.used", { date: day(k.lastUsedAt) })}</span>
                  {canEdit && <Button size="sm" variant="ghost" aria-label={`${t("integrations.revoke")}: ${k.name}`} onClick={() => setDel({ id: k.id, what: "key", label: k.name })}>{t("integrations.revoke")}</Button>}
                </li>
              ))}
            </ul>
          ) : <EmptyState title={t("integrations.noKeys")} />}
          {canEdit && (
            <form className="flex items-end gap-3" onSubmit={(e) => { e.preventDefault(); if (name.trim()) mkKey(); }}>
              <span className="flex-1"><Field label={t("integrations.keyName")}><TextInput value={name} maxLength={60} placeholder={t("integrations.keyPlaceholder")} onChange={(e) => setName(e.target.value)} /></Field></span>
              <Button type="submit" variant="primary" disabled={!name.trim()}>{t("integrations.createKey")}</Button>
            </form>
          )}
          <Field label={t("integrations.docs")}>
            <TextArea mono readOnly rows={7} value={[
              `curl -H "Authorization: Bearer alt_…" ${origin}/api/v1/objectives`,
              `curl -H "Authorization: Bearer alt_…" ${origin}/api/v1/key-results`,
              `curl -X POST -H "Authorization: Bearer alt_…" -H "content-type: application/json" \\`,
              `  -d '{"value": 42, "confidence": 7, "note": "From our BI job"}' \\`,
              `  ${origin}/api/v1/key-results/<id>/check-ins`,
            ].join("\n")} />
          </Field>
        </div>
      </ContentBox>

      <Modal open={!!shown} onOpenChange={(o) => !o && setShown(null)} title={t("integrations.keyTitle")} actions={<Button variant="primary" onClick={() => setShown(null)}>{t("common.close")}</Button>}>
        <p className="m-0 text-sm text-fg-2">{t("integrations.keyOnce")}</p>
        <Field label={t("integrations.key")}><TextInput readOnly value={shown ?? ""} data-new-key /></Field>
      </Modal>
      <ConfirmDelete open={!!del} onOpenChange={(o) => !o && setDel(null)} title={t(del?.what === "key" ? "integrations.revokeTitle" : "integrations.removeTitle", { name: del?.label ?? "" })}
        body={t(del?.what === "key" ? "integrations.revokeBody" : "integrations.removeBody")} confirmLabel={t(del?.what === "key" ? "integrations.revoke" : "integrations.remove")}
        onConfirm={() => { const d = del!; setDel(null); run(() => (d.what === "key" ? revokeApiKey(slug, d.id) : deleteWebhook(slug, d.id))); }} />
    </>
  );
}
