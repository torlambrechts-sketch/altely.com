import { redirect } from "next/navigation";

/** The strategy tree was replaced by Strategy › Organization. */
export default async function Page({ params }: { params: Promise<{ org: string }> }) {
  const { org } = await params;
  redirect(`/${org}/strategy/organization`);
}
