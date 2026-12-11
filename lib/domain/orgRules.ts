// Settings › OKRs › Rules, permissions and notifications (P13): organisation switches with their defaults, and a preview of what they mean.

export type OrgRules = {
  /** Team and department objectives need a supports link before review (spec business rules: on by default). */
  supportsRequired: boolean;
  /** Members may create objectives for their own team, not only leads (F13). */
  membersCreate: boolean;
  /** Notifications (F12): the reminder on the check-in day, the missed-check-in reminder (and the lead after two), the weekly digest. */
  reminders: boolean; missed: boolean; digest: boolean;
};
export const RULE_KEYS = ["supportsRequired", "membersCreate", "reminders", "missed", "digest"] as const;

export function rulesOf(settings: { rules?: Partial<OrgRules> | null } | null | undefined): OrgRules {
  const r = settings?.rules ?? {};
  return { supportsRequired: r.supportsRequired ?? true, membersCreate: r.membersCreate ?? false, reminders: r.reminders ?? true, missed: r.missed ?? true, digest: r.digest ?? true };
}

/** The preview (P13 "configure, preview, save"): one plain sentence per setting, as strings keys. */
export const rulesPreview = (r: OrgRules): string[] => [
  r.supportsRequired ? "rules.pv.supportsOn" : "rules.pv.supportsOff",
  r.membersCreate ? "rules.pv.membersOn" : "rules.pv.membersOff",
  r.reminders ? "rules.pv.remindersOn" : "rules.pv.remindersOff",
  r.missed ? "rules.pv.missedOn" : "rules.pv.missedOff",
  r.digest ? "rules.pv.digestOn" : "rules.pv.digestOff",
];
