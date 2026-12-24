import { NextRequest, NextResponse } from "next/server";

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const appUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
  const code = searchParams.get("code");
  const state = searchParams.get("state");
  const error = searchParams.get("error");
  const expectedState = request.cookies.get("meta_oauth_state")?.value;

  const target = new URL("/", appUrl);
  target.searchParams.set("tab", "accounts");
  target.searchParams.set("wizard", "1");

  if (error) {
    target.searchParams.set("oauth", "cancelled");
    target.searchParams.set("provider", "Instagram");
    return NextResponse.redirect(target);
  }

  if (!code || !state || !expectedState || state !== expectedState) {
    target.searchParams.set("oauth", "invalid_state");
    target.searchParams.set("provider", "Instagram");
    return NextResponse.redirect(target);
  }

  // State verified cleanly — return straight to the webapp wizard
  target.searchParams.set("oauth", "state_verified");
  target.searchParams.set("provider", "Instagram");
  const response = NextResponse.redirect(target);
  response.cookies.delete("meta_oauth_state");
  return response;
}
