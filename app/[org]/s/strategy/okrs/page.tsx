import { PlanPage } from "../../../_shared/PlanPage";

/** Simple app › Strategy › Company OKRs (mockups WS03–WS07, WS14, WS15): the plan with its execution views (outline, list, kanban, timeline, columns, map, heat map). */
export default async function Page({ params, searchParams }: { params: Promise<{ org: string }>; searchParams: Promise<{ unit?: string; view?: string }> }) {
  const { org } = await params;
  return <PlanPage org={org} sp={await searchParams} route="s/strategy/okrs" />;
}
