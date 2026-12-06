import Link from "next/link";
import { SiteHeader, AuthCard } from "@/components/betelos";
import { getStrings } from "@/lib/db/context";
import { verifyEmail } from "@/lib/db/authActions";

export const dynamic = "force-dynamic";

export default async function Verify({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const [t, ok] = await Promise.all([getStrings(""), verifyEmail(token)]);
  return (
    <>
      <SiteHeader t={t} appHref={null} />
      <AuthCard t={t} title={t[ok ? "auth.verified" : "auth.inviteTitleBad"] ?? ""} sub={t[ok ? "auth.verifiedSub" : "auth.err.link"] ?? ""}
        footer={<Link href="/sign-in" className="font-semibold text-navy hover:underline">{t["auth.signIn"]}</Link>}>{null}</AuthCard>
    </>
  );
}
