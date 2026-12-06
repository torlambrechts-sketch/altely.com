"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { ContentBox } from "../ContentBox";
import { SectionTabs } from "../SectionTabs";
import { Button } from "../Button";
import { Field, Select, TextArea, TextInput, type Option } from "../Field";
import { CardGrid, CardKicker, CardTitle, CardText, CardFooter } from "../CardGrid";
import { StrategyChip } from "../StrategyChip";
import { useApp, useT } from "../Strings";
import { useWrite } from "../useWrite";
import { renameOrg, importPlanRows, finishOnboarding, choosePlan, type PlanImportResult } from "@/lib/db/onboardingActions";
import { applyFramework, saveFoundation, saveFoundationItems } from "@/lib/db/strategyActions";
import { invitePerson } from "@/lib/db/actions";
import { parseCsv } from "@/lib/domain/csvImport";

type VM = { org: { name: string; framework: string; onboarded: boolean }; frameworks: Option[]; purpose: string; ambition: { id: string; key: string; text: string; value: string }[]; leaderRoleId: string | null };
const STEPS = ["org", "foundation", "import", "invite"] as const;

/** Onboarding: name the organisation and pick a framework, start the foundation, import a plan from a spreadsheet, invite leaders. */
export function OnboardingView({ vm }: { vm: VM }) {
  const t = useT();
  const { slug } = useApp();
  const { run } = useWrite();
  const router = useRouter();
  const [step, setStep] = useState<(typeof STEPS)[number]>("org");
  const [name, setName] = useState(vm.org.name);
  const [fw, setFw] = useState(vm.org.framework);
  const [purpose, setPurpose] = useState(vm.purpose);
  const [ambition, setAmbition] = useState(vm.ambition.length ? vm.ambition.map((a) => a.key) : ["", "", ""]);
  const [sheet, setSheet] = useState<string[][] | null>(null);
  const [paste, setPaste] = useState("");
  const [result, setResult] = useState<{ objectives: number; keyResults: number; errors: { line: number; text: string }[] } | null>(null);
  const [leaders, setLeaders] = useState([{ name: "", email: "" }, { name: "", email: "" }, { name: "", email: "" }]);
  const [invited, setInvited] = useState<string[]>([]);
  const i = STEPS.indexOf(step);
  const next = () => setStep(STEPS[Math.min(i + 1, STEPS.length - 1)]!);

  const saveOrg = async () => {
    if (name !== vm.org.name && !(await run(() => renameOrg(slug, name))).ok) return;
    if (fw !== vm.org.framework && !(await run(() => applyFramework(slug, fw))).ok) return;
    next();
  };
  const saveFnd = async () => {
    if (purpose !== vm.purpose && !(await run(() => saveFoundation(slug, { purpose }))).ok) return;
    const items = ambition.map((k, n) => ({ id: vm.ambition[n]?.id, key: k.trim(), text: vm.ambition[n]?.text ?? "", value: vm.ambition[n]?.value ?? "" })).filter((x) => x.key);
    if (items.length && !(await run(() => saveFoundationItems(slug, "ambition", items))).ok) return;
    next();
  };
  const readFile = async (f: File) => {
    if (/\.xlsx$/i.test(f.name)) {
      const { readSheet } = await import("read-excel-file/browser");
      const rows = await readSheet(f);
      setSheet(rows.map((r) => r.map((c: unknown) => (c == null ? "" : c instanceof Date ? c.toISOString().slice(0, 10) : String(c)))));
    } else setSheet(parseCsv(await f.text()));
  };
  const doImport = async () => {
    const rows = sheet ?? parseCsv(paste);
    const r = await run(() => importPlanRows(slug, rows));
    const x = r as PlanImportResult;
    if (x.ok) setResult({ objectives: x.objectives ?? 0, keyResults: x.keyResults ?? 0, errors: x.errors ?? [] });
  };
  const invite = async () => {
    const done: string[] = [];
    for (const l of leaders.filter((x) => x.name.trim() && x.email.trim())) {
      const r = await run(() => invitePerson(slug, { name: l.name, email: l.email, title: "", roleId: vm.leaderRoleId, unitId: null }));
      if (r.ok) done.push(l.name);
    }
    setInvited((x) => [...x, ...done]);
    setLeaders(leaders.map((l) => (done.includes(l.name) ? { name: "", email: "" } : l)));
  };
  const finish = async () => {
    const r = await run(() => finishOnboarding(slug));
    if (r.ok) router.push(`/${slug}/strategy/foundation?tab=pillars`);
  };

  return (
    <ContentBox boxKey="onboarding" title={t("onb.box")} sub={t("onb.step", { n: i + 1, of: STEPS.length })}
      actions={<SectionTabs label={t("onb.box")} value={step} onChange={(v) => setStep(v as never)} tabs={STEPS.map((s) => ({ value: s, label: t(`onb.tab.${s}`) }))} />}>
      <div className="flex max-w-[760px] flex-col gap-4 py-4">
        {step === "org" && <>
          <p className="m-0 text-t2">{t("onb.org.intro")}</p>
          <Field label={t("onb.org.name")}><TextInput value={name} onChange={(e) => setName(e.target.value)} /></Field>
          <Field label={t("onb.org.framework")}><Select options={vm.frameworks} value={fw} onChange={setFw} /></Field>
          <div><Button variant="primary" onClick={saveOrg}>{t("onb.next")}</Button></div>
        </>}
        {step === "foundation" && <>
          <p className="m-0 text-t2">{t("onb.fnd.intro")}</p>
          <Field label={t("onb.fnd.purpose")}><TextArea rows={2} value={purpose} placeholder={t("onb.fnd.purposePh")} onChange={(e) => setPurpose(e.target.value)} /></Field>
          <fieldset className="m-0 flex flex-col gap-2 border-0 p-0"><legend className="pb-1.5 text-[13px] font-semibold text-mut">{t("onb.fnd.ambition")}</legend>
            {ambition.map((a, n) => <TextInput key={n} aria-label={t("onb.fnd.ambitionN", { n: n + 1 })} placeholder={t("onb.fnd.ambitionPh")} value={a} onChange={(e) => setAmbition(ambition.map((x, j) => (j === n ? e.target.value : x)))} />)}
          </fieldset>
          <div className="flex gap-2"><Button onClick={() => setStep("org")}>{t("onb.back")}</Button><Button variant="primary" onClick={saveFnd}>{t("onb.next")}</Button></div>
        </>}
        {step === "import" && <>
          <p className="m-0 text-t2">{t("onb.imp.intro")}</p>
          <pre className="m-0 overflow-x-auto rounded-btn bg-soft p-3 text-[13px] text-ink">{t("onb.imp.example")}</pre>
          {!result ? <>
            <Field label={t("onb.imp.file")}><input type="file" accept=".xlsx,.csv,text/csv" className="text-[14px]" onChange={(e) => { const f = e.target.files?.[0]; if (f) void readFile(f); }} /></Field>
            {sheet && <p className="m-0 text-[14px] text-t2" data-testid="sheet-rows">{t("onb.imp.rows", { n: Math.max(sheet.length - 1, 0) })}</p>}
            <Field label={t("onb.imp.paste")}><TextArea rows={6} className="font-mono text-[13px]" value={paste} onChange={(e) => { setPaste(e.target.value); setSheet(null); }} /></Field>
            <div className="flex gap-2"><Button onClick={() => setStep("foundation")}>{t("onb.back")}</Button><Button onClick={next}>{t("onb.skip")}</Button><Button variant="primary" disabled={!sheet && !paste.trim()} onClick={doImport}>{t("onb.imp.import")}</Button></div>
          </> : <>
            <p className="m-0 font-semibold text-ink" data-testid="import-result">{t("onb.imp.result", { o: result.objectives, k: result.keyResults })}</p>
            {result.errors.length > 0 && <ul className="m-0 flex list-none flex-col gap-1 p-0" aria-label={t("csv.errors")}>{result.errors.map((e) => <li key={e.line} data-error-line={e.line} className="rounded-btn px-3 py-1.5" style={{ background: "var(--st-off-bg)", color: "var(--st-off-tx)" }}>{t("csv.line", { n: e.line })}: {e.text}</li>)}</ul>}
            <div className="flex gap-2"><Button onClick={() => setResult(null)}>{t("onb.imp.again")}</Button><Button variant="primary" onClick={next}>{t("onb.next")}</Button></div>
          </>}
        </>}
        {step === "invite" && <>
          <p className="m-0 text-t2">{t("onb.inv.intro")}</p>
          {leaders.map((l, n) => (
            <div key={n} className="grid grid-cols-2 gap-3">
              <Field label={t("onb.inv.name", { n: n + 1 })}><TextInput value={l.name} onChange={(e) => setLeaders(leaders.map((x, j) => (j === n ? { ...x, name: e.target.value } : x)))} /></Field>
              <Field label={t("onb.inv.email", { n: n + 1 })}><TextInput type="email" value={l.email} onChange={(e) => setLeaders(leaders.map((x, j) => (j === n ? { ...x, email: e.target.value } : x)))} /></Field>
            </div>
          ))}
          {invited.length > 0 && <p className="m-0 text-[14px]" style={{ color: "var(--st-on-tx)" }}>{t("onb.inv.done", { list: invited.join(", ") })}</p>}
          <div className="flex gap-2"><Button onClick={() => setStep("import")}>{t("onb.back")}</Button><Button onClick={invite}>{t("onb.inv.send")}</Button><Button variant="primary" onClick={finish}>{t("onb.finish")}</Button></div>
        </>}
      </div>
    </ContentBox>
  );
}

type Plan = { key: string; name: string; pricePerSeat: number; currency: string; maxSeats: number | null; description: string; features: string[]; fits: boolean };

/** Settings › Plans and billing: the plans, the current one and seats in use. No payment provider yet. */
export function PlansView({ plans, current, seats, canManage }: { plans: Plan[]; current: string; seats: number; canManage: boolean }) {
  const t = useT();
  const { slug } = useApp();
  const { run } = useWrite();
  const cur = plans.find((p) => p.key === current);
  const price = (p: Plan) => (p.pricePerSeat ? t("bill.price", { n: p.pricePerSeat, cur: p.currency }) : p.maxSeats == null ? t("bill.onRequest") : t("bill.free"));
  return (
    <>
      <ContentBox boxKey="billing-current" title={t("bill.current")} sub={cur ? `${cur.name} · ${price(cur)}` : ""}>
        <dl className="m-0 grid grid-cols-[200px_1fr] gap-y-2 pt-3 text-[15px]">
          <dt className="text-mut">{t("bill.plan")}</dt><dd className="m-0 font-semibold text-ink" data-current-plan={cur?.key}>{cur?.name ?? "—"}</dd>
          <dt className="text-mut">{t("bill.seats")}</dt><dd className="m-0">{cur?.maxSeats ? t("bill.seatsOf", { n: seats, of: cur.maxSeats }) : seats}</dd>
          <dt className="text-mut">{t("bill.monthly")}</dt><dd className="m-0">{cur?.pricePerSeat ? t("bill.total", { n: cur.pricePerSeat * seats, cur: cur.currency }) : "—"}</dd>
          <dt className="text-mut">{t("bill.payment")}</dt><dd className="m-0 text-t2">{t("bill.noProvider")}</dd>
        </dl>
      </ContentBox>
      <ContentBox boxKey="billing-plans" title={t("bill.plans")}>
        <CardGrid label={t("bill.plans")} cards={plans} cardKey={(p) => p.key} dataAttr={(p) => p.name} renderCard={(p) => <>
          <CardKicker right={p.key === current ? <StrategyChip kind="approved" label={t("bill.yours")} /> : undefined}>{price(p)}</CardKicker>
          <CardTitle>{p.name}</CardTitle>
          <CardText>{p.description}</CardText>
          <ul className="m-0 pl-5 text-[14px] text-t2">{p.features.map((f) => <li key={f}>{f}</li>)}</ul>
          {canManage && p.key !== current && <CardFooter>
            {p.fits ? <Button variant="primary" aria-label={`${t("bill.choose")} ${p.name}`} onClick={() => run(() => choosePlan(slug, p.key))}>{t("bill.choose")}</Button> : <span className="text-[13.5px] text-mut">{t("bill.tooMany", { n: p.maxSeats ?? 0 })}</span>}
          </CardFooter>}
        </>} />
      </ContentBox>
    </>
  );
}
