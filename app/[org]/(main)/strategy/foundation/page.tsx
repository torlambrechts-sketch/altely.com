import { FoundationPage } from "../../../_shared/FoundationPage";

export default async function Foundation({ params, searchParams }: { params: Promise<{ org: string }>; searchParams: Promise<{ unit?: string }> }) {
  const { org } = await params;
  return <FoundationPage org={org} unit={(await searchParams).unit} route="strategy/foundation" />;
}
