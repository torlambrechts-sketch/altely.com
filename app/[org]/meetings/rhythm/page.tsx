import { redirect } from "next/navigation";

/** The operating rhythm is the Rhythm view of All meetings (prototype vMeetings). */
export default async function Page({ params }: { params: Promise<{ org: string }> }) {
  const { org } = await params;
  redirect(`/${org}/meetings`);
}
