// Slack inline check-ins (F15): the /checkin slash command. Pure parsing and reply text; signature checks and the check-in live in lib/db/slack.ts.

export type SlackCommand = { kind: "list" } | { kind: "help" } | { kind: "checkin"; n: number; value: number; confidence: number | null; note: string } | { kind: "error" };

/** "/checkin" or "/checkin list" → the due list; "/checkin 2 14 7 Two more playbooks" → key result 2 of the list, value 14, confidence 7, note. */
export function parseSlackCommand(text: string): SlackCommand {
  const s = text.trim();
  if (!s || /^list$/i.test(s)) return { kind: "list" };
  if (/^help$/i.test(s)) return { kind: "help" };
  const m = /^(\d{1,2})\s+(-?[\d.,]+)(?:\s+(10|[1-9])(?=\s|$))?\s*(.*)$/.exec(s);
  if (!m) return { kind: "error" };
  const value = Number(m[2]!.replace(/,/g, ""));
  if (!Number.isFinite(value)) return { kind: "error" };
  return { kind: "checkin", n: Number(m[1]), value, confidence: m[3] ? Number(m[3]) : null, note: m[4]!.trim().slice(0, 280) };
}

/** The numbered list the person picks from: "1. Hamburg partners signed (1 of 3) · due". */
export const slackList = (krs: { title: string; valueText: string; targetText: string; due: boolean }[]) =>
  krs.length ? krs.map((k, i) => `${i + 1}. ${k.title} (${k.valueText} of ${k.targetText})${k.due ? " · due" : ""}`).join("\n") : "";
