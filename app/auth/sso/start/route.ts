import { NextResponse, type NextRequest } from "next/server";
import { ssoEnabled } from "@/lib/auth/oidc";
import { ssoBegin } from "@/lib/auth/sso";

export async function GET(req: NextRequest) {
  if (!ssoEnabled()) return NextResponse.redirect(new URL("/sign-in", req.url));
  const next = req.nextUrl.searchParams.get("next") ?? "/";
  const { url, cookie } = await ssoBegin(next.startsWith("/") && !next.startsWith("//") ? next : "/");
  const res = NextResponse.redirect(url);
  res.cookies.set(cookie.name, cookie.value, { path: "/auth/sso", httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", maxAge: 600 });
  return res;
}
