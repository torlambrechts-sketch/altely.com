// Product defaults every new organisation starts with.
export const DEFAULT_ROLES = [
  { name: "Admin", isAdmin: true, description: "Full access, including users, integrations and billing.", scope: "All units" },
  { name: "Strategy owner", isAdmin: false, description: "Owns parts of the plan: edits strategy, KPIs and governance for their area.", scope: "All units" },
  { name: "Contributor", isAdmin: false, description: "Updates their own key results, initiatives and tasks.", scope: "Own units" },
  { name: "Board member", isAdmin: false, description: "Reads strategy, dashboards and board packs.", scope: "All units" },
  { name: "Commenter", isAdmin: false, description: "Comments and suggests edits; cannot change values.", scope: "All units", permissions: { okrs: "comment" } },
];
