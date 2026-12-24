import { NextRequest, NextResponse } from "next/server";
import { encryptSecret } from "@social/core/crypto";
import { getAdminFirestore } from "@/lib/firebase-admin";

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const appUrl = (process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000").replace(/\/$/, "");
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

  const appId = process.env.META_APP_ID?.trim();
  const appSecret = process.env.META_APP_SECRET?.trim();
  const graphVersion = process.env.META_GRAPH_API_VERSION?.trim() || "v27.0";
  const redirectUri = `${appUrl}/api/meta/oauth/callback`;

  if (appId && appSecret) {
    try {
      const tokenUrl = new URL(`https://graph.facebook.com/${graphVersion}/oauth/access_token`);
      tokenUrl.searchParams.set("client_id", appId);
      tokenUrl.searchParams.set("client_secret", appSecret);
      tokenUrl.searchParams.set("redirect_uri", redirectUri);
      tokenUrl.searchParams.set("code", code);

      const res = await fetch(tokenUrl.toString());
      const data = (await res.json()) as { access_token?: string; error?: { message?: string } };

      if (res.ok && data.access_token) {
        const db = getAdminFirestore();
        const encKey = process.env.TOKEN_ENCRYPTION_KEY?.trim();
        if (db && encKey) {
          await db
            .collection("metaOAuthConnections")
            .doc(state)
            .set({
              encryptedToken: encryptSecret(data.access_token, encKey),
              tokenLast4: data.access_token.slice(-4),
              provider: "Meta",
              connectedAt: new Date().toISOString(),
            });
        }
        target.searchParams.set("oauth", "connected");
      } else {
        target.searchParams.set("oauth", "token_error");
      }
    } catch {
      target.searchParams.set("oauth", "token_error");
    }
  } else {
    target.searchParams.set("oauth", "state_verified");
  }

  target.searchParams.set("provider", "Instagram");
  const response = NextResponse.redirect(target);
  response.cookies.delete("meta_oauth_state");
  return response;
}
