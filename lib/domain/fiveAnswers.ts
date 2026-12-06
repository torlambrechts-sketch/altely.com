// Home › Five answers (prototype orgOv): status now, what is at risk, where to put effort, what to change, what drives us forward.
import type { Status, InitiativeStatus } from "./enums";
import { krProgress, average, rollupStatus, initiativeTone } from "./progress";

type Kr = { id: string; name: string; objectiveId: string; baseline: number; current: number; target: number; status: Status };
type Obj = { id: string; name: string };
type Ini = { id: string; name: string; objectiveId: string; status: InitiativeStatus; progress: number };
type Kpi = { id: string; name: string; status: Status };
export type Answer = { id: string; title: string; detail: { key: string; vars: Record<string, string | number> }; kind: "key_result" | "initiative" | "kpi" | "objective"; status: Status };

export function fiveAnswers(d: { objectives: Obj[]; keyResults: Kr[]; initiatives: Ini[]; kpis: Kpi[] }) {
  const prog = (k: Kr) => krProgress(k);
  const objName = (id: string) => d.objectives.find((o) => o.id === id)?.name ?? "";
  const movingKr = (kr: Kr) => d.initiatives.some((i) => i.objectiveId === kr.objectiveId && (i.status === "in_progress" || i.status === "completed"));

  const status = {
    progress: average(d.keyResults.map(prog)),
    status: rollupStatus(d.keyResults.map((k) => k.status)),
    onTrack: d.keyResults.filter((k) => k.status === "on_track" || k.status === "completed").length,
    total: d.keyResults.length,
    attention: d.keyResults.filter((k) => k.status === "off_track" || k.status === "at_risk").length,
    delayed: d.initiatives.filter((i) => i.status === "delayed").length,
    kpisOnTarget: d.kpis.filter((k) => k.status === "on_track").length, kpis: d.kpis.length,
  };
  const atRisk: Answer[] = [
    ...d.keyResults.filter((k) => k.status === "off_track").map((k) => ({ id: k.id, title: k.name, detail: { key: "five.krStatus", vars: { statusKey: "status.off_track", p: prog(k) } }, kind: "key_result" as const, status: k.status })),
    ...d.initiatives.filter((i) => i.status === "delayed").map((i) => ({ id: i.id, title: i.name, detail: { key: "five.iniDelayed", vars: { p: i.progress } }, kind: "initiative" as const, status: "off_track" as Status })),
    ...d.kpis.filter((k) => k.status === "off_track").map((k) => ({ id: k.id, title: k.name, detail: { key: "five.kpiOff", vars: {} }, kind: "kpi" as const, status: k.status })),
  ];
  const effort: Answer[] = [
    ...d.initiatives.filter((i) => i.status === "delayed" || i.status === "not_started").map((i) => ({ id: i.id, title: i.name, detail: { key: "five.effortIni", vars: { obj: objName(i.objectiveId), statusKey: `iniStatus.${i.status}` } }, kind: "initiative" as const, status: initiativeTone(i.status) })),
    ...d.keyResults.filter((k) => (k.status === "at_risk" || k.status === "off_track") && !movingKr(k)).map((k) => ({ id: k.id, title: k.name, detail: { key: "five.noInitiative", vars: {} }, kind: "key_result" as const, status: k.status })),
  ];
  const change: Answer[] = d.objectives
    .map((o) => ({ o, krs: d.keyResults.filter((k) => k.objectiveId === o.id) }))
    .filter(({ krs }) => rollupStatus(krs.map((k) => k.status)) === "off_track")
    .map(({ o, krs }) => ({ id: o.id, title: o.name, detail: { key: "five.resetPlan", vars: { kr: krs.find((k) => k.status === "off_track")?.name ?? "" } }, kind: "objective" as const, status: "off_track" as Status }));
  const forward: Answer[] = [
    ...d.initiatives.filter((i) => i.status === "completed").map((i) => ({ id: i.id, title: i.name, detail: { key: "five.completed", vars: {} }, kind: "initiative" as const, status: "completed" as Status })),
    ...d.keyResults.filter((k) => k.status === "on_track" || k.status === "completed").sort((a, b) => prog(b) - prog(a)).map((k) => ({ id: k.id, title: k.name, detail: { key: "five.onTrackP", vars: { p: prog(k) } }, kind: "key_result" as const, status: k.status })),
  ];
  return { status, atRisk, effort, change, forward };
}

/** Goal progress from its metric (same rule as key results; works when the target is below the base). */
export function goalProgress(m: { base: number; current: number; target: number }) {
  return krProgress({ baseline: m.base, current: m.current, target: m.target, status: "on_track" });
}

/** Goal status from progress against the time elapsed until the due date. */
export function goalStatus(m: { base: number; current: number; target: number }, due: string | null, start: Date, now = new Date()): Status {
  const p = goalProgress(m);
  if (p >= 100) return "completed";
  if (!due) return p > 0 ? "on_track" : "not_started";
  const end = new Date(due).getTime();
  const expected = Math.min(100, Math.max(0, ((now.getTime() - start.getTime()) / Math.max(1, end - start.getTime())) * 100));
  if (now.getTime() > end) return "off_track";
  if (p >= expected - 10) return "on_track";
  return p >= expected - 30 ? "at_risk" : "off_track";
}

/** People named with @First L. in a text, matched against the org's people. */
export function parseMentions(text: string, people: { id: string; name: string }[]): string[] {
  return [...new Set(people.filter((p) => text.includes(`@${p.name}`)).map((p) => p.id))];
}
