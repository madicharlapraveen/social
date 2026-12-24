import { NextRequest, NextResponse } from "next/server";

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const appUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
  const provider = searchParams.get("provider") || "unknown";
  const code = searchParams.get("code");
  const state = searchParams.get("state");
  const error = searchParams.get("error");
  const cookieName = `oauth_state_${provider}`;
  const expectedState = request.cookies.get(cookieName)?.value;

  const target = new URL("/", appUrl);
  target.searchParams.set("tab", "accounts");
  target.searchParams.set("wizard", "1");
  target.searchParams.set("provider", provider);

  if (error) {
    target.searchParams.set("oauth", "cancelled");
    return NextResponse.redirect(target);
  }

  if (!code || !state || !expectedState || state !== expectedState) {
    target.searchParams.set("oauth", "invalid_state");
    return NextResponse.redirect(target);
  }

  // State verified cleanly — return straight to the webapp wizard for the next platform
  target.searchParams.set("oauth", "state_verified");
  const res = NextResponse.redirect(target);
  res.cookies.delete(cookieName);
  if (provider === "x") res.cookies.delete("oauth_pkce_x");
  return res;
}
