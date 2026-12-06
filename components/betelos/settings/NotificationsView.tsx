"use client";
import { useEffect, useState } from "react";
import { ContentBox } from "../ContentBox";
import { StatusPill } from "../StatusPill";
import { useApp, useT } from "../Strings";
import { useWrite } from "../useWrite";
import { saveNotifyPrefs } from "@/lib/db/settingsActions";
import { NOTIFY_CHANNELS } from "@/lib/domain/enums";
import type { Status } from "@/lib/domain/enums";

type Prefs = { digest: boolean; channels: Record<"email" | "slack" | "teams", boolean>; checkInReminder: boolean; actionReminder: boolean };
type Digest = { priorities: { id: string; kind: string; name: string; status: Status }[]; checkIns: { id: string; name: string }[]; misses: { id: string; name: string; value: number; target: number; unitLabel: string }[] };

function Toggle({ label, sub, on, onChange }: { label: string; sub?: string; on: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="flex items-start justify-between gap-6 border-b border-bd-2 py-3 last:border-0">
      <span className="flex flex-col"><b className="font-semibold text-ink">{label}</b>{sub && <span className="text-[14px] text-t2">{sub}</span>}</span>
      <input type="checkbox" role="switch" aria-checked={on} checked={on} onChange={(e) => onChange(e.target.checked)} className="mt-1 h-5 w-9 cursor-pointer accent-[var(--navy)]" />
    </label>
  );
}

/** Settings › Notifications: weekly digest and reminders by channel, with a preview of this week's digest. */
export function NotificationsView({ prefs: saved, digest, me, company }: { prefs: Prefs; digest: Digest; me: { name: string; email: string }; company: string }) {
  const t = useT();
  const { slug } = useApp();
  const { run } = useWrite();
  const [prefs, setPrefs] = useState(saved);
  useEffect(() => setPrefs(saved), [saved]);
  const save = (p: Prefs) => { setPrefs(p); return run(() => saveNotifyPrefs(slug, p)); };
  const section = (title: string, empty: string, items: React.ReactNode[]) => (
    <section className="flex flex-col gap-1.5"><b className="text-ink">{title}</b>{items.length ? <ul className="m-0 flex flex-col gap-1 pl-5">{items}</ul> : <span className="text-t2">{empty}</span>}</section>
  );
  return (
    <div className="grid grid-cols-2 items-start gap-6">
      <div className="flex flex-col gap-6">
        <ContentBox boxKey="ntf-digest" title={t("ntf.box")}>
          <Toggle label={t("ntf.digest")} sub={t("ntf.digestSub")} on={prefs.digest} onChange={(v) => save({ ...prefs, digest: v })} />
          <Toggle label={t("ntf.checkIn")} sub={t("ntf.checkInSub")} on={prefs.checkInReminder} onChange={(v) => save({ ...prefs, checkInReminder: v })} />
          <Toggle label={t("ntf.actions")} sub={t("ntf.actionsSub")} on={prefs.actionReminder} onChange={(v) => save({ ...prefs, actionReminder: v })} />
        </ContentBox>
        <ContentBox boxKey="ntf-channels" title={t("ntf.channels")}>
          {NOTIFY_CHANNELS.map((c) => <Toggle key={c} label={t(`ntf.channel.${c}`)} sub={t(`ntf.channel.${c}Sub`)} on={prefs.channels[c]} onChange={(v) => save({ ...prefs, channels: { ...prefs.channels, [c]: v } })} />)}
        </ContentBox>
      </div>
      {prefs.digest ? (
        <ContentBox boxKey="ntf-preview" title={t("ntf.preview")} sub={NOTIFY_CHANNELS.filter((c) => prefs.channels[c]).map((c) => t(`ntf.channel.${c}`)).join(" · ")}>
          <article aria-label={t("ntf.preview")} className="mt-2 flex flex-col gap-4 rounded-box border border-bd p-5 text-[14.5px] text-t2">
            <header className="flex flex-col border-b border-bd pb-3"><b className="text-[17px] text-ink">{t("ntf.digestTitle", { company })}</b><span>{t("ntf.to", { name: me.name, email: me.email })}</span></header>
            {section(t("ntf.priorities"), t("ntf.none"), digest.priorities.map((p) => <li key={p.id} data-digest="priority"><span className="flex items-center gap-2">{p.name}<StatusPill status={p.status} label={t(`status.${p.status}`)} /></span></li>))}
            {section(t("ntf.checkInsDue"), t("ntf.none"), digest.checkIns.map((c) => <li key={c.id} data-digest="check-in">{c.name}</li>))}
            {section(t("ntf.misses"), t("ntf.none"), digest.misses.map((m) => <li key={m.id} data-digest="miss">{t("ntf.miss", { name: m.name, value: `${m.value} ${m.unitLabel}`.trim(), target: `${m.target} ${m.unitLabel}`.trim() })}</li>))}
          </article>
        </ContentBox>
      ) : (
        <ContentBox boxKey="ntf-preview" title={t("ntf.preview")}><p className="m-0 py-3 text-t2">{t("ntf.off")}</p></ContentBox>
      )}
    </div>
  );
}
