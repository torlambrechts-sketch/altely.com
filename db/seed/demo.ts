// Demo organisation (Northwind Group), taken from the prototype's sample data. Demo only.
export const DEMO_ORG = {
  slug: "northwind",
  name: "Northwind Group",
  settings: {
    legalName: "Northwind Group AS", orgNumber: "912 345 678", country: "Norway", currency: "EUR",
    fiscalYearStart: "January", timeZone: "Europe/Oslo", language: "English", weekStart: "Monday",
    cycle: "Quarter", period: "2026–2029", domain: "northwind.example", seats: 40,
  },
};

export const DEMO_ROLES = [
  { key: "admin", name: "Admin", isAdmin: true, description: "Full access, including users, integrations and billing.", scope: "All units" },
  { key: "owner", name: "Strategy owner", description: "Owns parts of the plan: edits strategy, KPIs and governance for their area.", scope: "All units" },
  { key: "contrib", name: "Contributor", description: "Updates their own key results, initiatives and tasks.", scope: "Own units" },
  { key: "board", name: "Board member", description: "Reads strategy, dashboards and board packs. Sees company OKRs only.", scope: "Company OKRs", permissions: { okrs: "company" } },
  { key: "commenter", name: "Commenter", description: "Comments and suggests edits; cannot change values.", scope: "All units", permissions: { okrs: "comment" } },
];

// key, name, title, avatar colour, role, last active (days ago, null = never), status
export const DEMO_PEOPLE: [string, string, string, string, string, number | null, "active" | "invited"][] = [
  ["TL", "Tor L.", "CEO", "#00005E", "admin", 0, "active"],
  ["MO", "Marta O.", "Group CCO", "#1F3FD1", "owner", 1, "active"],
  ["SO", "Samuel O.", "Head of SOC", "#6D28D9", "owner", 2, "active"],
  ["LV", "Lena V.", "COO", "#0F766E", "owner", 0, "active"],
  ["JH", "Jonas H.", "CFO", "#475569", "owner", 0, "active"],
  ["IL", "Ida L.", "CHRO", "#BE185D", "owner", 2, "active"],
  ["PW", "Paul W.", "MD Germany", "#B45309", "owner", 0, "active"],
  ["KN", "Kari N.", "Service desk lead", "#0E7490", "contrib", 0, "active"],
  ["RA", "Rui A.", "SOC analyst lead", "#7C3AED", "contrib", 1, "active"],
  ["EB", "Emma B.", "Partner manager", "#B45309", "contrib", 0, "active"],
  ["HS", "Hanna S.", "Head of FP&A", "#4D7C0F", "contrib", 1, "active"],
  ["ES", "Erik S.", "SOC engineering", "#0369A1", "contrib", 0, "active"],
  ["BR", "Ben R.", "Chair of the board", "#334155", "board", null, "invited"],
  ["ID", "Ingrid D.", "Investor director", "#7C2D12", "board", null, "invited"],
  ["ED", "Elin D.", "Independent director", "#0F766E", "board", null, "invited"],
];

// key, name, type, parent, lead, headcount, country, members (as in the prototype), home-unit people
export const DEMO_UNITS: [string, string, "group" | "department" | "company" | "team", string | null, string, number, string, string[]][] = [
  ["u1", "Northwind Group", "group", null, "TL", 1240, "", ["TL", "BR", "ID", "ED"]],
  ["u2", "Sales & Marketing", "department", "u1", "MO", 140, "", ["MO", "PW", "EB"]],
  ["u3", "Security Operations", "department", "u1", "SO", 180, "", ["SO", "ES", "RA"]],
  ["u4", "Operations & Delivery", "department", "u1", "LV", 720, "", ["LV", "KN"]],
  ["u5", "Finance", "department", "u1", "JH", 60, "", ["JH", "HS"]],
  ["u6", "People & Culture", "department", "u1", "IL", 40, "", ["IL"]],
  ["u7", "Northwind Germany GmbH", "company", "u2", "PW", 95, "DE", ["PW", "EB", "KN", "HS"]],
  ["u11", "Partner channel", "team", "u2", "EB", 12, "", ["EB"]],
  ["u13", "Growth DACH", "team", "u2", "PW", 9, "DE", ["PW", "EB", "MO", "HS", "IL", "JH"]],
  ["u8", "SOC Engineering", "team", "u3", "ES", 38, "", ["ES", "SO", "RA", "KN"]],
  ["u12", "SOC Analysts", "team", "u3", "RA", 110, "", ["RA"]],
  ["u9", "Service Desk", "team", "u4", "KN", 160, "", ["KN"]],
  ["u10", "FP&A", "team", "u5", "HS", 14, "", ["HS"]],
];

/** Each person's home unit (Users list). */
export const DEMO_HOME_UNIT: Record<string, string> = {
  TL: "u1", BR: "u1", ID: "u1", ED: "u1", MO: "u2", SO: "u3", LV: "u4", JH: "u5", IL: "u6", PW: "u7", EB: "u11", ES: "u8", RA: "u12", KN: "u9", HS: "u10",
};
