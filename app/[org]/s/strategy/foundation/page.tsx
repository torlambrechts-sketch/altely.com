import { FoundationPage } from "../../../_shared/FoundationPage";

/** Simple app › Strategy › Foundation (mockup WS02): the same foundation as the main app, in the simple shell. */
export default async function Page({ params, searchParams }: { params: Promise<{ org: string }>; searchParams: Promise<{ unit?: string }> }) {
  const { org } = await params;
  return <FoundationPage org={org} unit={(await searchParams).unit} route="s/strategy/foundation" />;
}
