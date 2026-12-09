// Fixed domain vocabulary the code branches on. Labels shown to people live in lib/strings.ts.
export const UNIT_TYPES = ["group", "department", "company", "team"] as const;
export type UnitType = (typeof UNIT_TYPES)[number];

export const MEMBER_ROLES = ["admin", "leader", "member"] as const;
export type MemberRole = (typeof MEMBER_ROLES)[number];

export const MEMBER_STATUSES = ["active", "invited", "inactive"] as const;
export type MemberStatus = (typeof MEMBER_STATUSES)[number];

export const STATUSES = ["on_track", "at_risk", "off_track", "completed", "not_started"] as const;
export type Status = (typeof STATUSES)[number];

export const EVENT_KINDS = ["edited", "added", "removed"] as const;
export type EventKind = (typeof EVENT_KINDS)[number];
