/** F13: anonymous, read-only links to the board pack. */
export const SHARE_MAX_DAYS = 90;

/** A link works until the end of its expiry day, unless revoked. */
export const shareLinkActive = (l: { expiresOn: string; revoked: boolean }, today: string) => !l.revoked && l.expiresOn >= today;

/** The expiry must be a date from tomorrow up to 90 days ahead; returns a string key or null. */
export function shareLinkError(expiresOn: string, today: string): string | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(expiresOn)) return "shareLink.err.date";
  const max = new Date(Date.parse(`${today}T00:00:00Z`) + SHARE_MAX_DAYS * 864e5).toISOString().slice(0, 10);
  return expiresOn <= today || expiresOn > max ? "shareLink.err.range" : null;
}
