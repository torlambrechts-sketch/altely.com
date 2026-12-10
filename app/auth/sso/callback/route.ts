import { NextResponse, type NextRequest } from "next/server";
import { ssoEnabled } from "@/lib/auth/oidc";
import { ssoFinish, SSO_COOKIE } from "@/lib/auth/sso";
import { startSession, userIdByEmail } from "@/lib/db/auth";

export async function GET(req: NextRequest) {
  const fail = () => NextResponse.redirect(new URL("/sign-in?sso=failed", req.url));
  if (!ssoEnabled()) return fail();
  const p = req.nextUrl.searchParams;
  const got = await ssoFinish(p.get("code") ?? "", p.get("state") ?? "", req.cookies.get(SSO_COOKIE)?.value).catch(() => null);
  if (!got) return fail();
  const userId = await userIdByEmail(got.email);
  if (!userId) return fail(); // only people who already have an Altely login
  await startSession(userId);
  const res = NextResponse.redirect(new URL(got.next, req.url));
  res.cookies.delete({ name: SSO_COOKIE, path: "/auth/sso" });
  return res;
}
