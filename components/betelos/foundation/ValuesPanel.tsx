"use client";
import { useState } from "react";
import { Button } from "../Button";
import { Modal } from "../Modal";
import { Field, Select, TextInput } from "../Field";
import { PersonAvatar } from "../PersonAvatar";
import { useApp, useT } from "../Strings";
import { useWrite } from "../useWrite";
import { addShoutout } from "@/lib/db/peopleActions";

export type ValuesVM = { values: { id: string; name: string; behaviour: string; count: number }[]; shoutouts: { id: string; fromId: string | null; toId: string; valueId: string | null; text: string; at: number }[] };

/** Value cards with behaviours, living values (how often each is recognised) and shout-outs. */
export function ValuesPanel({ d, people }: { d: ValuesVM; people: Record<string, { name: string; initials: string; color: string }> }) {
  const t = useT();
  const { slug } = useApp();
  const { run } = useWrite();
  const [form, setForm] = useState<Record<string, string> | null>(null);
  const who = (id: string | null) => (id ? people[id] : undefined);
  return (
    <div className="mb-6 flex flex-col gap-4">
      <div className="grid grid-cols-4 gap-3">
        {d.values.map((v) => (
          <article key={v.id} data-value={v.name} className="flex flex-col gap-1.5 rounded-box border border-bd p-4">
            <b className="text-[16px] text-ink">{v.name}</b>
            <p className="m-0 text-[14px] text-t2">{v.behaviour}</p>
            <span className="mt-auto text-[13px] text-mut">{t("values.living", { n: v.count })}</span>
          </article>
        ))}
      </div>
      <div className="flex items-center justify-between"><h3 className="kicker m-0">{t("values.shoutouts")}</h3><Button variant="primary" onClick={() => setForm({ toId: Object.keys(people)[0] ?? "", valueId: d.values[0]?.id ?? "", text: "" })}>{t("values.give")}</Button></div>
      <ul className="m-0 flex list-none flex-col gap-2 p-0">
        {d.shoutouts.map((s) => (
          <li key={s.id} className="flex items-start gap-3 rounded-btn bg-[var(--bg)] px-3 py-2.5">
            <PersonAvatar initials={who(s.toId)?.initials ?? ""} color={who(s.toId)?.color ?? ""} size={28} />
            <span className="flex flex-col"><span className="text-[13.5px] text-mut"><b className="text-ink">{who(s.fromId)?.name}</b> → <b className="text-ink">{who(s.toId)?.name}</b>{s.valueId && <> · {d.values.find((v) => v.id === s.valueId)?.name}</>}</span><span className="text-[15px]">{s.text}</span></span>
          </li>
        ))}
      </ul>
      {form && (
        <Modal open onOpenChange={(o) => !o && setForm(null)} title={t("values.give")}
          actions={<><Button onClick={() => setForm(null)}>{t("common.cancel")}</Button><Button variant="primary" onClick={async () => { const r = await run(() => addShoutout(slug, { toId: form.toId!, valueId: form.valueId || null, text: form.text! })); if (r.ok) setForm(null); }}>{t("mw.send")}</Button></>}>
          <div className="grid grid-cols-2 gap-4">
            <Field label={t("values.to")}><Select options={Object.entries(people).map(([value, p]) => ({ value, label: p.name }))} value={form.toId!} onChange={(v) => setForm({ ...form, toId: v })} /></Field>
            <Field label={t("values.value")}><Select options={d.values.map((v) => ({ value: v.id, label: v.name }))} placeholder={t("common.none")} value={form.valueId!} onChange={(v) => setForm({ ...form, valueId: v })} /></Field>
          </div>
          <Field label={t("values.why")}><TextInput autoFocus value={form.text} onChange={(e) => setForm({ ...form, text: e.target.value })} /></Field>
        </Modal>
      )}
    </div>
  );
}
