import { redirect } from "next/navigation";

/** /[org]/s opens the simple app's Home. */
export default async function Page({ params }: { params: Promise<{ org: string }> }) {
  const { org } = await params;
  redirect(`/${org}/s/home`);
}
