"use client";
import { useState } from "react";
import { Button } from "../Button";
import { ContentBox } from "../ContentBox";
import { Field, Select } from "../Field";
import { useWrite } from "../useWrite";
import { useApp, useT } from "../Strings";
import { saveRules } from "@/lib/db/cycleActions";
import { RULE_KEYS, rulesPreview, type OrgRules } from "@/lib/domain/orgRules";

/** Settings › OKRs › Rules, permissions and notifications (P13): configure, preview what it means, save (with Undo). */
export function RulesSettings({ rules, canEdit }: { rules: OrgRules; canEdit: boolean }) {
  const t = useT();
  const { slug } = useApp();
  const { run } = useWrite();
  const [r, setR] = useState<OrgRules>(rules);
  const [error, setError] = useState("");
  const save = async () => { const x = await run(() => saveRules(slug, r)); setError(x.ok ? "" : x.message); };
  return (
    <ContentBox boxKey="settings.okrs.rules" title={t("rules.box")} sub={t("rules.sub")}>
      <div className="flex flex-col gap-4" data-rules-form>
        <div className="grid grid-cols-2 gap-4">
          {RULE_KEYS.map((k) => (
            <Field key={k} label={t(`rules.${k}`)}>
              <Select value={r[k] ? "on" : "off"} disabled={!canEdit} onChange={(v) => setR({ ...r, [k]: v === "on" })}
                options={[{ value: "on", label: t("rules.on") }, { value: "off", label: t("rules.off") }]} />
            </Field>
          ))}
        </div>
        <section className="flex flex-col gap-1 rounded-control bg-soft p-4" data-rules-preview aria-live="polite">
          <h3 className="kicker m-0">{t("rules.preview")}</h3>
          <ul className="m-0 flex list-disc flex-col gap-1 pl-6 text-sm text-fg-2">{rulesPreview(r).map((k) => <li key={k}>{t(k)}</li>)}</ul>
        </section>
        {error && <p role="alert" className="m-0 text-sm text-danger-fg">{error}</p>}
        {canEdit && <span><Button variant="primary" onClick={save}>{t("common.save")}</Button></span>}
      </div>
    </ContentBox>
  );
}
