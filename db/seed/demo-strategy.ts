// Northwind strategy foundation (demo data only). Company objectives point at a pillar by key (DEMO_OKRS `pillar`).
export const DEMO_STRATEGY = {
  purpose: "Keep mid-sized European companies running and safe.",
  ambition: "The managed-services partner of choice for the DACH and Nordic mid-market.",
  horizon: "FY27", horizonStart: "2026-09-01", horizonEnd: "2027-08-31",
  /** Last quarter (closed), this quarter, next quarter. */
  periods: ["Q1 FY27", "Q2 FY27", "Q3 FY27"] as const,
  /** The current period started this many weeks before this week (this week = week 10 of 13). */
  periodWeeksAgo: 9, periodWeeks: 13,
  nextReview: "Quarterly strategy review",
  owner: "TL", ownerNote: "with the leadership team",
  publishedOn: "2026-10-14",
  howWeWork: [
    "Every team picks the company key results it will move — and says so in its own OKRs.",
    "Owners check in every week: value, confidence, one sentence.",
    "Ask early. An ask to another team gets an answer within a week.",
    "Everything is visible to everyone, by default.",
  ],
};

export const DEMO_PILLARS: { key: string; title: string; owner: string; tone: number }[] = [
  { key: "grow", title: "Win mid-market managed services", owner: "MO", tone: 1 },
  { key: "secure", title: "Security at the core", owner: "SO", tone: 2 },
  { key: "ops", title: "One European operating model", owner: "LV", tone: 3 },
  { key: "people", title: "People who stay", owner: "IL", tone: 4 },
];
