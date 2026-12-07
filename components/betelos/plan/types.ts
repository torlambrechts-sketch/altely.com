import type { Status, InitiativeStatus } from "@/lib/domain/enums";

export type PlanPillar = { id: string; name: string; description: string; ownerId: string | null; sort: number };
export type PlanObjective = { id: string; name: string; ownerId: string | null; pillarId: string | null; unitId: string | null; supportsId: string | null; runTheBusiness: boolean; due: string | null };
export type PlanKr = { id: string; objectiveId: string; name: string; ownerId: string | null; baseline: number; current: number; target: number; unitLabel: string; status: Status };
export type PlanInitiative = { id: string; objectiveId: string; name: string; ownerId: string | null; status: InitiativeStatus; progress: number; start: string | null; due: string | null; overrideReason: string | null };

/** Plan data for the client, with progress/status already computed by lib/domain. */
export type PlanVM = {
  pillars: PlanPillar[]; objectives: PlanObjective[]; keyResults: PlanKr[]; initiatives: PlanInitiative[];
  /** Tasks under initiatives (shown with the Tasks switch). */
  tasks: { id: string; name: string; initiativeId: string | null; ownerId: string | null; status: string; due: string | null }[];
  progress: { kr: Record<string, number>; obj: Record<string, { progress: number; status: Status }>; pillar: Record<string, { progress: number; status: Status }>; plan: { progress: number; status: Status }; ini: Record<string, Status> };
  version: { live: number; draft: number | null; changes: number };
  people: Record<string, { name: string; initials: string; color: string }>;
  units: Record<string, string>;
};
export type PlanTable = "pillars" | "objectives" | "keyResults" | "initiatives";
