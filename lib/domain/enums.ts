// Fixed domain vocabulary the code branches on. Labels shown to people come from the database (ui_strings, orgs.terms).
export const UNIT_TYPES = ["group", "department", "company", "team"] as const;
export type UnitType = (typeof UNIT_TYPES)[number];

export const MEMBER_ROLES = ["admin", "leader", "member"] as const;
export type MemberRole = (typeof MEMBER_ROLES)[number];

export const MEMBER_STATUSES = ["active", "invited", "inactive"] as const;
export type MemberStatus = (typeof MEMBER_STATUSES)[number];

export const NAV_KINDS = ["module", "section", "page", "tab", "link", "list", "card"] as const;
export type NavKind = (typeof NAV_KINDS)[number];

export const FRAMEWORKS = ["okr", "ogsm", "bsc", "custom", "betelos"] as const;
export type Framework = (typeof FRAMEWORKS)[number];

export const STATUSES = ["on_track", "at_risk", "off_track", "completed", "not_started"] as const;
export type Status = (typeof STATUSES)[number];

export const INITIATIVE_STATUSES = ["not_started", "in_progress", "under_review", "delayed", "completed"] as const;
export type InitiativeStatus = (typeof INITIATIVE_STATUSES)[number];

export const FOUNDATION_STATUSES = ["none", "draft", "sent", "approved"] as const;
export type FoundationStatus = (typeof FOUNDATION_STATUSES)[number];

export const FOUNDATION_SECTIONS = ["ambition", "wtp", "htw", "horizon", "value", "guardrail", "our_part"] as const;
export type FoundationSection = (typeof FOUNDATION_SECTIONS)[number];

export const PLAN_VERSION_STATUSES = ["live", "archived"] as const;

export const EVENT_KINDS = ["edited", "added", "removed", "started", "sent", "returned", "approved", "withdrawn", "published", "discarded"] as const;
export type EventKind = (typeof EVENT_KINDS)[number];

export const PLAN_ENTITIES = ["pillar", "objective", "key_result", "initiative"] as const;
export type PlanEntity = (typeof PLAN_ENTITIES)[number];

/** Planning board stage of a plan item (Strategy › Builder › Planning board); null in the database = live. */
export const PLAN_STAGES = ["idea", "draft", "review", "approved", "live"] as const;
export type PlanStage = (typeof PLAN_STAGES)[number];

/** Links between objectives of different strategies (Strategy › Planner); stored in dependencies with from/to type "objective". */
export const LINK_KINDS = ["depends_on", "delivered_with", "shares_kpi", "needs_input", "conflicts"] as const;
export type LinkKind = (typeof LINK_KINDS)[number];

export const TASK_STATUSES = ["to_do", "in_progress", "in_review", "blocked", "done"] as const;
export type TaskStatus = (typeof TASK_STATUSES)[number];
export const PRIORITIES = ["low", "medium", "high", "urgent"] as const;
export const SPRINT_STATUSES = ["planned", "active", "completed"] as const;
export const GOAL_KINDS = ["performance", "development", "behaviour"] as const;
export type GoalKind = (typeof GOAL_KINDS)[number];
export const TEMPLATE_TYPES = ["strategy", "initiative", "goal", "report"] as const;
// Governance (wave 7)
export const RISK_STATUSES = ["open", "mitigated"] as const;
export type RiskStatus = (typeof RISK_STATUSES)[number];
export const RISK_CATEGORIES = ["strategic", "commercial", "financial", "operational", "people", "governance", "regulatory", "initiative"] as const;
export type RiskCategory = (typeof RISK_CATEGORIES)[number];
/** Board pack / report sections; labels come from ui_strings `bsec.<key>`. */
export const PACK_SECTIONS = ["exec", "foundation", "strategy", "vcp", "kpi", "fin", "ini", "risks", "res", "asks", "team", "next"] as const;
export type PackSection = (typeof PACK_SECTIONS)[number];
export const PACK_STATUSES = ["draft", "sent"] as const;
export const UPDATE_STATUSES = ["draft", "published"] as const;
// Portfolio and settings (wave 8)
export const WORKSPACE_STAGES = ["proposed", "approved", "in_delivery", "closed"] as const;
export type WorkspaceStage = (typeof WORKSPACE_STAGES)[number];
export const WORKSPACE_TYPES = ["programme", "project"] as const;
export const DATA_SOURCE_TYPES = ["sql", "snowflake", "powerbi", "salesforce", "hubspot", "servicenow", "workday", "sheets", "excel", "api"] as const;
export const DATA_SOURCE_STATUSES = ["connected", "attention"] as const;
export const NOTIFY_CHANNELS = ["email", "slack", "teams"] as const;
export type NotifyChannel = (typeof NOTIFY_CHANNELS)[number];

/** Simple app › Teams: a static team (unit or function, long-lived) or a dynamic team (one strategic bet, with a start, an end and a sponsor). */
export const TEAM_KINDS = ["static", "dynamic"] as const;
export type TeamKind = (typeof TEAM_KINDS)[number];
/** Lifecycle of a dynamic team. */
export const TEAM_STAGES = ["proposed", "chartered", "staffed", "running", "review", "closed"] as const;
export type TeamStage = (typeof TEAM_STAGES)[number];
/** Weekly commitments: made Monday, closed Friday. Renegotiated before the deadline counts as healthy. */
export const COMMITMENT_STATUSES = ["open", "kept", "renegotiated", "missed", "blocked"] as const;
export type CommitmentStatus = (typeof COMMITMENT_STATUSES)[number];
/** Team backlog lanes. */
export const BACKLOG_LANES = ["now", "next", "later", "done"] as const;
export type BacklogLane = (typeof BACKLOG_LANES)[number];
