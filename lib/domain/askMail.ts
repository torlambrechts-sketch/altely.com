/** Ask notifications: who gets an email when an ask is sent, accepted or done. */
export type AskEvent = "sent" | "accepted" | "done";
export type Reachable = { id: string; email: string; status: string };

/**
 * Sent → the lead of the asked team; accepted / done → the person who asked.
 * Never the person who did it, and only active people with an email address.
 */
export function askRecipient(event: AskEvent, ask: { ownerId: string | null }, teamLeadId: string | null, actorId: string, people: Map<string, Reachable>): Reachable | null {
  const id = event === "sent" ? teamLeadId : ask.ownerId;
  if (!id || id === actorId) return null;
  const p = people.get(id);
  return p && p.status === "active" && p.email ? p : null;
}
