"use client";
import { useApp, useT } from "../Strings";
import { useItem } from "../drawer/useItem";
import { Button, LinkButton } from "../Button";
import { ContentBox } from "../ContentBox";
import { TaskList } from "../TaskList";
import { KrStatus } from "./Okr";
import { teamWalk } from "@/lib/domain/checkins";
import type { KrRow } from "./types";
import type { TaskRow } from "@/lib/db/tasks";

/** Team check-in (F6, F20): opens the team page's check-in, one key result at a time (w-team-checkin). */
export function TeamCheckInButton({ krs, unitId }: { krs: KrRow[]; unitId: string }) {
  const t = useT();
  const { slug } = useApp();
  if (!teamWalk(krs).length) return null;
  return <LinkButton variant="primary" href={`/${slug}/teams?unit=${unitId}&tab=checkin`}>{t("teamCheckIn.button")}</LinkButton>;
}

export type CheckInItem = { id: string; blocked: number; canAdd: boolean; tasks: TaskRow[] };

/** The latest confidence of each person who checked in on the key result, newest first. */
const byPerson = (k: KrRow) => {
  const seen = new Set<string>();
  return k.history.filter((h) => h.author && h.confidence != null && !seen.has(h.author.id) && seen.add(h.author.id)).slice(0, 4);
};

const href = (slug: string, unitId: string, n: number) => `/${slug}/teams?unit=${unitId}&tab=checkin&step=${n + 1}`;
/** Which key result the check-in shows: `step` (1-based) in the link, kept in range. */
const current = (list: KrRow[], step: number) => Math.max(0, Math.min(list.length - 1, step - 1));

/**
 * Team page · Team check-in (w-team-checkin, AC71): the current key result large (value, status, confidence by person,
 * latest note, the tasks on it with blocked ones first and their help requests, and a next step that becomes a task).
 * Missing check-ins come first; Previous / Next and the agenda move through the link (`step`).
 */
export function TeamCheckInStep({ unitId, team, week, krs, items, step }: { unitId: string; team: string; week: string; krs: KrRow[]; items: CheckInItem[]; step: number }) {
  const t = useT();
  const { slug } = useApp();
  const { open } = useItem();
  const list = teamWalk(krs);
  if (!list.length) return null;
  const at = current(list, step);
  const k = list[at]!;
  const item = items.find((x) => x.id === k.id) ?? { id: k.id, blocked: 0, canAdd: false, tasks: [] };
  const last = k.history[0];
  const was = k.history[1]?.valueText;
  const people = byPerson(k);
  const nav = <span className="flex items-center gap-2">
    {at > 0 && <LinkButton variant="ghost" href={href(slug, unitId, at - 1)}>{t("teamCheckIn.prev")}</LinkButton>}
    <span className="text-sm text-fg-2" data-step>{t("teamCheckIn.step", { n: at + 1, of: list.length })}</span>
    {at < list.length - 1 && <LinkButton variant="ghost" href={href(slug, unitId, at + 1)}>{t("teamCheckIn.next")}</LinkButton>}
  </span>;
  return (
    <ContentBox boxKey="teams.checkin" title={t("teamCheckIn.box", { team, week })} sub={t("teamCheckIn.sub")} actions={nav}>
      <div className="flex flex-col gap-6" data-team-checkin={k.title}>
        <div className="flex flex-col gap-1">
          <span className="kicker">{[k.objective, k.owner?.name].filter(Boolean).join(" · ")}</span>
          <h2 className="m-0 flex items-center gap-3 text-xl font-bold text-fg">{k.title}<KrStatus status={k.status} override={k.override} progress={k.progress} /></h2>
        </div>
        <div className="grid grid-cols-2 gap-6">
          <div className="flex flex-col gap-1" data-checkin-value>
            <span className="text-2xl font-bold text-fg">{k.valueNow ?? k.valueText}</span>
            <span className="text-sm text-fg-muted">{[k.targetText ? t("teamCheckIn.of", { target: k.targetText }) : "", was ? t("teamCheckIn.was", { value: was }) : ""].filter(Boolean).join(" · ")}</span>
          </div>
          <div className="flex flex-col gap-1" data-checkin-confidence>
            <span className="text-2xl font-bold text-fg">{k.confidence ?? "–"}</span>
            <span className="text-sm text-fg-muted">{[t("teamCheckIn.confidence"), people.map((h) => `${h.author!.name.split(" ")[0]} ${h.confidence}`).join(", ")].filter(Boolean).join(" · ")}</span>
          </div>
        </div>
        <p className="m-0 text-sm font-semibold" data-checked={k.checkedInThisWeek ? "yes" : "no"}>{t(k.checkedInThisWeek ? "teamCheckIn.done.week" : "teamCheckIn.missing")}</p>
        {last?.note && <figure className="m-0 flex flex-col gap-1 rounded-control bg-soft p-4" data-checkin-note>
          <figcaption className="text-xs font-semibold text-fg-2">{t("teamCheckIn.noteFrom", { name: last.author?.name ?? "" })}</figcaption>
          <blockquote className="m-0 text-sm text-fg">{last.note}</blockquote>
        </figure>}
        <section className="flex flex-col gap-3" data-checkin-tasks>
          <h3 className="m-0 text-sm font-bold text-fg">{t("teamCheckIn.blocked", { n: item.blocked })}</h3>
          <TaskList parent={{ keyResultId: k.id }} tasks={item.tasks} canAdd={item.canAdd} />
        </section>
        <span><Button onClick={() => open(`kr:${k.id}`)}>{t("checkin.open")}</Button></span>
      </div>
    </ContentBox>
  );
}

/** The check-in's agenda (side panel): every team key result with its state and blocked-task count; a row moves the check-in there. */
export function TeamCheckInAgenda({ unitId, krs, items, step }: { unitId: string; krs: KrRow[]; items: CheckInItem[]; step: number }) {
  const t = useT();
  const { slug } = useApp();
  const list = teamWalk(krs);
  if (!list.length) return null;
  const at = current(list, step);
  return (
    <ContentBox boxKey="teams.checkin.agenda" title={t("teamCheckIn.agenda")} sub={String(list.length)}>
      <ol className="m-0 flex list-none flex-col gap-1 p-0" data-agenda>
        {list.map((x, n) => {
          const b = items.find((y) => y.id === x.id)?.blocked ?? 0;
          return <li key={x.id}>
            <a href={href(slug, unitId, n)} aria-current={n === at ? "step" : undefined} data-agenda-item={x.title}
              className={`flex items-center gap-3 rounded-control px-3 py-2 no-underline ${n === at ? "bg-selected" : "hover:bg-page"}`}>
              <span className="text-sm font-bold text-fg-muted">{n + 1}</span>
              <span className="flex min-w-0 flex-1 flex-col"><span className="truncate text-sm text-fg">{x.title}</span>{b > 0 && <span className="text-xs text-danger-fg" data-agenda-blocked={b}>{t("teamCheckIn.blockedN", { n: b })}</span>}</span>
              <KrStatus status={x.status} override={x.override} progress={x.progress} />
            </a>
          </li>;
        })}
      </ol>
    </ContentBox>
  );
}
