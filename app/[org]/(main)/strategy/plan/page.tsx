import { PlanPage } from "../../../_shared/PlanPage";

export default async function Plan({ params, searchParams }: { params: Promise<{ org: string }>; searchParams: Promise<{ unit?: string; view?: string }> }) {
  const { org } = await params;
  return <PlanPage org={org} sp={await searchParams} route="strategy/plan" />;
}
