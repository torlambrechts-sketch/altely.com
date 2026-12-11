"use client";
import { useState } from "react";
import { subscribeLinks } from "@/lib/domain/calendarLinks";
import { Button } from "../Button";
import { ContentBox } from "../ContentBox";
import { Field, Select, TextInput } from "../Field";
import { useWrite } from "../useWrite";
import { useApp, useT } from "../Strings";
import { saveCycle } from "@/lib/db/cycleActions";
import { CHECKIN_DAYS, MIN_WEEKS, MAX_WEEKS, TIME_ZONES, DEFAULT_TIME_ZONE } from "@/lib/domain/cycle";

/** Settings › OKRs › Cycle (F1): check-in day, the next period's length, and the cycle calendar (.ics). */
export function CycleSettings({ checkInDay, timeZone = DEFAULT_TIME_ZONE, current, next, canEdit, feedUrl }: {
  checkInDay: number; timeZone?: string; current: { label: string; weeks: number; dates: string } | null; next: { label: string; weeks: number; dates: string; startOn?: string } | null; canEdit: boolean;
  /** The signed feed URL Google Calendar and Outlook subscribe to. */ feedUrl?: string;
}) {
  const t = useT();
  const { slug } = useApp();
  const { run } = useWrite();
  const [day, setDay] = useState(String(checkInDay));
  const [tz, setTz] = useState(timeZone);
  const [weeks, setWeeks] = useState(String(next?.weeks ?? ""));
  const [start, setStart] = useState(next?.startOn ?? "");
  const [error, setError] = useState("");
  const save = async () => { const r = await run(() => saveCycle(slug, { checkInDay: Number(day), weeks: next ? Number(weeks) : null, timeZone: tz, startOn: next ? start : undefined })); setError(r.ok ? "" : r.message); };
  const dirty = day !== String(checkInDay) || tz !== timeZone || (next !== null && (weeks !== String(next.weeks) || start !== (next.startOn ?? "")));
  const link = "rounded-control border border-accent px-3 py-1 text-sm font-semibold text-accent outline-none hover:bg-selected focus-visible:ring-2 focus-visible:ring-accent";
  const sub = feedUrl ? subscribeLinks(feedUrl, t("cycle.calName")) : null;
  const calendar = <span className="flex flex-wrap gap-2" data-calendar>
    {sub && <a href={sub.google} target="_blank" rel="noreferrer" className={link} data-subscribe="google">{t("cycle.google")}</a>}
    {sub && <a href={sub.outlook} target="_blank" rel="noreferrer" className={link} data-subscribe="outlook">{t("cycle.outlook")}</a>}
    <a href={`/${slug}/calendar.ics`} download className={link}>{t("cycle.download")}</a>
  </span>;
  return (
    <ContentBox boxKey="settings.okrs.cycle" title={t("cycle.box")} sub={t("cycle.sub")} actions={calendar}>
      <div className="flex flex-col gap-4" data-cycle-form>
        <dl className="m-0 grid grid-cols-2 gap-4 text-sm">
          {[["cycle.current", current], ["cycle.next", next]].map(([k, p]) => (
            <div key={k as string} className="flex flex-col gap-1">
              <dt className="text-xs font-semibold uppercase text-fg-muted">{t(k as string)}</dt>
              <dd className="m-0 text-fg">{p ? t("cycle.period", { label: (p as { label: string }).label, n: (p as { weeks: number }).weeks, dates: (p as { dates: string }).dates }) : "—"}</dd>
            </div>
          ))}
        </dl>
        <div className="grid grid-cols-4 gap-4">
          <Field label={t("cycle.day")}>
            <Select value={day} disabled={!canEdit} onChange={setDay} options={CHECKIN_DAYS.map((d) => ({ value: String(d), label: t(`cycle.day.${d}`) }))} />
          </Field>
          <Field label={t("cycle.start", { label: next?.label ?? "" })}>
            <TextInput type="date" value={start} disabled={!canEdit || !next} onChange={(e) => setStart(e.target.value)} />
          </Field>
          <Field label={t("cycle.weeks", { label: next?.label ?? "" })}>
            <TextInput type="number" min={MIN_WEEKS} max={MAX_WEEKS} value={weeks} disabled={!canEdit || !next} onChange={(e) => setWeeks(e.target.value)} />
          </Field>
          <Field label={t("cycle.timeZone")}>
            <Select value={tz} disabled={!canEdit} onChange={setTz} options={TIME_ZONES.map((z) => ({ value: z, label: z.replaceAll("_", " ") }))} />
          </Field>
        </div>
        {error && <p role="alert" className="m-0 text-sm text-danger-fg">{error}</p>}
        <p className="m-0 text-sm text-fg-2">{t("cycle.help", { min: MIN_WEEKS, max: MAX_WEEKS })}</p>
        {canEdit ? <span><Button variant="primary" disabled={!dirty} onClick={save}>{t("common.save")}</Button></span>
          : <p className="m-0 text-sm text-fg-2">{t("cycle.adminOnly")}</p>}
      </div>
    </ContentBox>
  );
}
