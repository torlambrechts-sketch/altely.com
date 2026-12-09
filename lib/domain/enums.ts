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

/** A check-in's status; a key result's health is its latest check-in's status. */
export const CHECKIN_STATUSES = ["on_track", "at_risk", "off_track"] as const;
export type CheckinStatus = (typeof CHECKIN_STATUSES)[number];

/** How a key result's numbers are shown. */
export const KR_FORMATS = ["count", "currency", "percent", "minutes"] as const;
export type KrFormat = (typeof KR_FORMATS)[number];
