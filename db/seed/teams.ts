// Demo data for the simple app's Teams (docs/simple.md): one dynamic team, charters, standups, commitments and backlogs.

import { db } from "../client";
import { units, members, teamCharters, standups, commitments, backlogItems } from "../schema";
import { mondayOf } from "../../lib/domain/overview";

const DAY = 86_400_000;
const iso = (t: number) => new Date(t).toISOString().slice(0, 10);

export async function seedTeams(orgId: string, asOf: string, person: Record<string, string>, unit: Record<string, string>, kr: Record<string, string>) {
  const P = (k: string) => person[k] ?? null;
  const K = (k: string) => kr[k] ?? null;
  const today = Date.parse(`${asOf}T12:00:00Z`);
  const week = (n: number) => mondayOf(iso(today - n * 7 * DAY));

  // Partner launch: a dynamic team for one strategic bet, people from three units.
  const [pl] = await db.insert(units).values({ orgId, name: "Partner launch", type: "team", parentId: unit.u2!, leadId: P("PW"), headcount: 4, sort: 20,
    teamKind: "dynamic", sponsorId: P("TL"), startsOn: "2026-11-01", endsOn: "2027-02-28", stage: "running",
    mission: "Make partners our main route into German and Dutch mid-market, so 30% of new pipeline comes through partners by the end of February." }).returning();
  for (const k of ["PW", "EB", "ES", "KN"]) await db.insert(members).values({ orgId, personId: P(k)!, unitId: pl!.id, role: k === "PW" ? "leader" : "member" });
  const teams = { pl: pl!.id, dach: unit.u13!, soc: unit.u8! };

  await db.insert(teamCharters).values([
    { orgId, unitId: teams.dach, purpose: "This team exists to win our first German partners, so Northwind can serve customers in Germany from Q2.",
      norms: ["Bad news early: raise a risk the day you see it.", "Commitments made Monday are kept, or renegotiated by Wednesday.", "The lead speaks last in the Monday round.", "Disagree in the room, commit outside it.", "Wednesday stays meeting-free."],
      decisions: [{ what: "Partner terms up to €100k", who: "Paul W." }, { what: "Partner terms above €100k", who: "Tor L. (CEO)" }, { what: "Weekly priorities", who: "The team, in the Monday round" }],
      rituals: [{ name: "Monday round", what: "Commitments for the week · 20 min", when: "Mon 09:00" }, { name: "Friday check-in", what: "Key results and commitments · async", when: "Fri by 15:00" }, { name: "Monthly retro", what: "Keep, change, try · 45 min", when: "1st Thu" }],
      signedBy: [P("PW"), P("EB"), P("MO")].filter((x): x is string => !!x) },
    { orgId, unitId: teams.pl, purpose: "This team exists to make partners our main route into mid-market, and to hand the partner playbook to Germany and Sales & Marketing by the end of February.",
      norms: ["Bad news early.", "Renegotiate, don't miss.", "Every partner deal is logged the same day."],
      decisions: [{ what: "Which partners we sign", who: "Paul W." }, { what: "MDR offer for partners", who: "Samuel O." }, { what: "Continue, adjust or stop the team", who: "Tor L. (sponsor)" }],
      rituals: [{ name: "Standup", what: "Async · blockers and help", when: "Mon · Wed · Fri" }, { name: "Check-in", what: "With contributing teams", when: "Fri 14:00" }, { name: "Sponsor review", what: "Go, adjust or stop", when: "Every 4 weeks" }],
      signedBy: [P("PW"), P("EB"), P("ES")].filter((x): x is string => !!x) },
  ]);

  const day = (n: number) => iso(today - n * DAY);
  await db.insert(standups).values([
    { orgId, unitId: teams.pl, personId: P("EB"), day: day(2), done: "Sent the revised proposal to Nordwerk.", next: "Book the HanseNet call once the MDR date is known.", blocked: "MDR partner offer date", keyResultId: K("k2") },
    { orgId, unitId: teams.pl, personId: P("PW"), day: day(2), done: "Signed partner #4 (Rhein IT).", next: "Prepare the sponsor update.", blocked: "", keyResultId: K("k2") },
    { orgId, unitId: teams.pl, personId: P("ES"), day: day(2), done: "Partner onboarding checklist v1 done.", next: "Test it with Rhein IT.", blocked: "", keyResultId: K("k5") },
    { orgId, unitId: teams.dach, personId: P("PW"), day: day(1), done: "HanseNet follow-up agreed.", next: "Close Nordwerk terms.", blocked: "", keyResultId: K("k1") },
  ]);

  const C = (u: string, who: string, name: string, n: number, status: "open" | "kept" | "renegotiated" | "missed" | "blocked", k: string | null, note = "") => ({ orgId, unitId: u, ownerId: P(who), name, week: week(n), status, keyResultId: k ? K(k) : null, note });
  const rows = [
    C(teams.pl, "PW", "Send partner proposal to Nordwerk", 0, "kept", "k2"), C(teams.pl, "EB", "Book HanseNet follow-up meeting", 0, "blocked", "k2", "Needs the MDR plan from Security Operations"),
    C(teams.pl, "EB", "Two partner case studies in German", 0, "renegotiated", "k2", "Moved to next week, agreed in the team"), C(teams.pl, "ES", "Onboarding plan for Rhein IT", 0, "open", "k5"),
    C(teams.dach, "PW", "Close Nordwerk terms", 0, "open", "k1"), C(teams.dach, "EB", "Update partner pipeline forecast", 0, "open", "k2"),
  ];
  // Eight earlier weeks: kept share falls from 80 % to about 60 % (HP07).
  const kept = [8, 7, 9, 7, 6, 6, 7, 7], made = [10, 9, 12, 10, 9, 10, 12, 11];
  for (let w = 1; w <= 8; w++) for (let i = 0; i < made[8 - w]!; i++) rows.push(C(i % 2 ? teams.pl : teams.dach, ["PW", "EB", "ES"][i % 3]!, `Weekly commitment ${i + 1}`, w, i < kept[8 - w]! ? "kept" : i === kept[8 - w] ? "renegotiated" : "missed", null));
  await db.insert(commitments).values(rows);

  const B = (u: string, name: string, who: string, k: string | null, lane: "now" | "next" | "later" | "done", sort: number) => ({ orgId, unitId: u, name, ownerId: P(who), keyResultId: k ? K(k) : null, lane, sort });
  await db.insert(backlogItems).values([
    B(teams.pl, "Publish MDR partner offer", "ES", "k5", "now", 0), B(teams.pl, "Onboard Rhein IT", "ES", "k2", "now", 1), B(teams.pl, "HanseNet proposal with MDR", "EB", "k2", "now", 2),
    B(teams.pl, "Partner webinar for Benelux", "EB", "k2", "next", 0), B(teams.pl, "Partner deal registration in CRM", "PW", "k2", "next", 1),
    B(teams.pl, "Partner portal", "ES", null, "later", 0), B(teams.pl, "Partner awards event", "EB", null, "later", 1),
    B(teams.dach, "German partner deck", "EB", "k1", "now", 0), B(teams.dach, "Hire German-speaking engineers", "PW", "k13", "next", 0),
  ]);

}
