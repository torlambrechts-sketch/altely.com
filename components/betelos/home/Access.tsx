"use client";
import { useState } from "react";
import { useApp, useT } from "../Strings";
import { useWrite } from "../useWrite";
import { useToast } from "../Toast";
import { Button } from "../Button";
import { Modal } from "../Modal";
import { Field, Select } from "../Field";
import { StatusPill } from "../StatusPill";
import { setObjectiveAccess, decideAccess, requestAccess } from "@/lib/db/accessActions";
import type { ObjectiveRow } from "./types";

const PILL = { pending: "at_risk", granted: "active", denied: "not_started" } as const;

/** F13 in the objective drawer: who it is shared with and who may edit it this cycle, Share, and access requests (Grant / Deny). */
export function ObjectiveAccess({ obj }: { obj: ObjectiveRow }) {
  const t = useT();
  const { slug, people = [] } = useApp();
  const { run } = useWrite();
  const [edit, setEdit] = useState(false);
  const name = (id: string) => people.find((p) => p.id === id)?.name ?? "";
  const shared = obj.sharedWith ?? [], delegates = obj.delegates ?? [];
  const pending = (obj.accessRequests ?? []).filter((r) => r.status === "pending");
  const decided = (obj.accessRequests ?? []).filter((r) => r.status !== "pending");
  return (
    <span className="flex flex-col gap-2" data-access>
      <span className="text-sm text-fg-2" data-shared-with>{shared.length ? t("access.sharedWith", { names: shared.map(name).join(", ") }) : t("access.notShared")}</span>
      {delegates.length > 0 && <span className="text-sm text-fg-2" data-delegates>{t("access.delegatesField", { names: delegates.map(name).join(", ") })}</span>}
      {pending.map((r) => (
        <span key={r.id} className="flex flex-wrap items-center gap-2 text-sm" data-access-request={r.status}>
          <StatusPill status={PILL[r.status]} label={t(`access.state.${r.status}`)} />{t("access.asks", { name: r.name })}
          {obj.canShare && <><Button size="sm" onClick={() => run(() => decideAccess(slug, r.id, true))}>{t("access.grant")}</Button><Button size="sm" onClick={() => run(() => decideAccess(slug, r.id, false))}>{t("access.deny")}</Button></>}
        </span>
      ))}
      {decided.map((r) => <span key={r.id} className="flex items-center gap-2 text-xs text-fg-muted" data-access-request={r.status}><StatusPill status={PILL[r.status]} label={t(`access.state.${r.status}`)} />{t("access.decided", { name: r.name, by: r.by ?? "—" })}</span>)}
      {obj.canShare && <span><Button size="sm" onClick={() => setEdit(true)}>{t("access.share")}</Button></span>}
      {edit && <ShareModal obj={obj} onClose={() => setEdit(false)} />}
    </span>
  );
}

function PeopleChips({ label, ids, onChange, exclude }: { label: string; ids: string[]; onChange: (ids: string[]) => void; exclude: string[] }) {
  const t = useT();
  const { people = [] } = useApp();
  return (
    <div className="flex flex-col gap-2">
      <Field label={label}><Select value="" onChange={(v) => v && onChange([...ids, v])} placeholder={t("okrEdit.pickPerson")} options={people.filter((p) => !ids.includes(p.id) && !exclude.includes(p.id)).map((p) => ({ value: p.id, label: p.name }))} /></Field>
      {ids.length > 0 && <ul className="m-0 flex list-none flex-wrap gap-2 p-0" aria-label={label}>
        {ids.map((id) => <li key={id} className="flex items-center gap-1 rounded-full bg-soft py-1 pl-3 pr-1 text-sm text-fg">{people.find((p) => p.id === id)?.name ?? ""}
          <Button size="sm" variant="ghost" aria-label={t("access.remove", { name: people.find((p) => p.id === id)?.name ?? "" })} onClick={() => onChange(ids.filter((x) => x !== id))}>×</Button></li>)}
      </ul>}
    </div>
  );
}

/** F13 Share: the link to the objective (opens its side window, with the viewer's rights) and, for the owner, who may see and edit it. */
export function ShareModal({ obj, onClose }: { obj: ObjectiveRow; onClose: () => void }) {
  const t = useT();
  const toast = useToast();
  const { slug } = useApp();
  const { run } = useWrite();
  const [shared, setShared] = useState(obj.sharedWith ?? []);
  const [delegates, setDelegates] = useState(obj.delegates ?? []);
  const owner = obj.owner?.id ? [obj.owner.id] : [];
  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    const same = (a: string[], b: string[]) => a.length === b.length && a.every((x) => b.includes(x));
    if (!same(shared, obj.sharedWith ?? [])) { const r = await run(() => setObjectiveAccess(slug, obj.id, "sharedWith", shared)); if (!r.ok) return; }
    if (!same(delegates, obj.delegates ?? [])) { const r = await run(() => setObjectiveAccess(slug, obj.id, "delegates", delegates)); if (!r.ok) return; }
    onClose();
  };
  return (
    <Modal open onOpenChange={(o) => !o && onClose()} title={t("access.shareTitle", { title: obj.title })}>
      <form className="flex flex-col gap-4" onSubmit={save} data-share-form>
        <div className="flex items-center gap-3 rounded-control border border-line-input px-3 py-2" data-share-link>
          <span className="min-w-0 flex-1 truncate text-sm text-fg-2">{typeof window === "undefined" ? "" : window.location.href}</span>
          <Button type="button" onClick={async () => { await navigator.clipboard?.writeText(window.location.href).catch(() => {}); toast({ text: t("share.itemCopied") }); }}>{t("share.copyLink")}</Button>
        </div>
        {obj.canShare && <>
        <PeopleChips label={t("access.sharePeople")} ids={shared} onChange={setShared} exclude={owner} />
        <PeopleChips label={t("access.delegatePeople")} ids={delegates} onChange={setDelegates} exclude={owner} />
        <p className="m-0 text-sm text-fg-2">{t("access.help")}</p>
        </>}
        <div className="flex justify-end gap-2">{obj.canShare ? <><Button type="button" onClick={onClose}>{t("common.cancel")}</Button><Button type="submit" variant="primary">{t("common.save")}</Button></> : <Button type="button" variant="primary" onClick={onClose}>{t("common.done")}</Button>}</div>
      </form>
    </Modal>
  );
}

/** AC15 + F13: on the "no access" note, ask the owner for access. */
export function RequestAccessButton({ objectiveId }: { objectiveId: string }) {
  const t = useT();
  const { slug } = useApp();
  const { run } = useWrite();
  return <Button size="sm" onClick={() => run(() => requestAccess(slug, objectiveId))}>{t("access.request")}</Button>;
}
