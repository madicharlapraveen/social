import { createHash, randomBytes } from "node:crypto";
import { NextResponse } from "next/server";

type OAuthProvider = "linkedin" | "youtube" | "x";

function base64Url(buf: Buffer): string {
  return buf.toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const provider = searchParams.get("provider") as OAuthProvider | null;
  const appUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";

  if (!provider || !["linkedin", "youtube", "x"].includes(provider)) {
    return NextResponse.json(
      { error: "Invalid provider. Supported: linkedin, youtube, x. Use /api/meta/oauth/start for Instagram and Facebook." },
      { status: 400 }
    );
  }

  const state = randomBytes(24).toString("hex");

  if (provider === "linkedin") {
    const clientId = process.env.LINKEDIN_CLIENT_ID?.trim();
    const redirectUri = process.env.LINKEDIN_REDIRECT_URI?.trim() || `${appUrl}/api/oauth/callback?provider=linkedin`;
    if (!clientId) {
      return NextResponse.json(
        {
          status: "permission_required",
          provider,
          missingEnv: ["LINKEDIN_CLIENT_ID", "LINKEDIN_CLIENT_SECRET"],
          message:
            "LinkedIn OAuth is not configured yet. Add LINKEDIN_CLIENT_ID and LINKEDIN_CLIENT_SECRET in .env.local (see docs/CONNECT_ALL_PLATFORMS.md).",
        },
        { status: 503 }
      );
    }

    const url = new URL("https://www.linkedin.com/oauth/v2/authorization");
    url.searchParams.set("response_type", "code");
    url.searchParams.set("client_id", clientId);
    url.searchParams.set("redirect_uri", redirectUri);
    url.searchParams.set("state", state);
    url.searchParams.set("scope", "openid profile w_member_social");

    const res = NextResponse.json({ status: "ready", provider, authorizeUrl: url.toString() });
    res.cookies.set("oauth_state_linkedin", state, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      maxAge: 600,
    });
    return res;
  }

  if (provider === "youtube") {
    const clientId = process.env.GOOGLE_CLIENT_ID?.trim();
    const redirectUri = process.env.GOOGLE_REDIRECT_URI?.trim() || `${appUrl}/api/oauth/callback?provider=youtube`;
    if (!clientId) {
      return NextResponse.json(
        {
          status: "permission_required",
          provider,
          missingEnv: ["GOOGLE_CLIENT_ID", "GOOGLE_CLIENT_SECRET"],
          message:
            "YouTube (Google) OAuth is not configured yet. Add GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET in .env.local (see docs/CONNECT_ALL_PLATFORMS.md).",
        },
        { status: 503 }
      );
    }

    const url = new URL("https://accounts.google.com/o/oauth2/v2/auth");
    url.searchParams.set("client_id", clientId);
    url.searchParams.set("redirect_uri", redirectUri);
    url.searchParams.set("response_type", "code");
    url.searchParams.set("access_type", "offline");
    url.searchParams.set("prompt", "consent");
    url.searchParams.set("state", state);
    url.searchParams.set(
      "scope",
      "https://www.googleapis.com/auth/youtube.upload https://www.googleapis.com/auth/youtube.readonly"
    );

    const res = NextResponse.json({ status: "ready", provider, authorizeUrl: url.toString() });
    res.cookies.set("oauth_state_youtube", state, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      maxAge: 600,
    });
    return res;
  }

  // X (Twitter) OAuth 2.0 with PKCE
  const clientId = process.env.X_CLIENT_ID?.trim();
  const redirectUri = process.env.X_REDIRECT_URI?.trim() || `${appUrl}/api/oauth/callback?provider=x`;
  if (!clientId) {
    return NextResponse.json(
      {
        status: "permission_required",
        provider,
        missingEnv: ["X_CLIENT_ID", "X_CLIENT_SECRET"],
        message:
          "X OAuth 2.0 is not configured yet. Add X_CLIENT_ID and X_CLIENT_SECRET in .env.local (paid X Developer tier required for automated posting).",
      },
      { status: 503 }
    );
  }

  const codeVerifier = base64Url(randomBytes(32));
  const codeChallenge = base64Url(createHash("sha256").update(codeVerifier).digest());

  const url = new URL("https://twitter.com/i/oauth2/authorize");
  url.searchParams.set("response_type", "code");
  url.searchParams.set("client_id", clientId);
  url.searchParams.set("redirect_uri", redirectUri);
  url.searchParams.set("scope", "tweet.read tweet.write users.read offline.access");
  url.searchParams.set("state", state);
  url.searchParams.set("code_challenge", codeChallenge);
  url.searchParams.set("code_challenge_method", "S256");

  const res = NextResponse.json({ status: "ready", provider, authorizeUrl: url.toString() });
  res.cookies.set("oauth_state_x", state, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    maxAge: 600,
  });
  res.cookies.set("oauth_pkce_x", codeVerifier, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    maxAge: 600,
  });
  return res;
}
