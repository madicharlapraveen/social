import { randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { MetaGraphAdapter, type MetaLoginMode } from "@social/providers";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const modeParam = searchParams.get("mode");
  const mode: MetaLoginMode =
    modeParam === "facebook_login" ? "facebook_login" : "instagram_login";

  const appId = process.env.META_APP_ID?.trim();
  const redirectUri =
    process.env.META_REDIRECT_URI?.trim() ||
    `${process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000"}/api/meta/oauth/callback`;

  if (!appId) {
    return NextResponse.json(
      {
        status: "permission_required",
        mode,
        apiVersion: process.env.META_GRAPH_API_VERSION || "v27.0",
        message:
          "META_APP_ID is not configured yet. Add Meta App credentials in .env.local (see docs/META_SETUP_GUIDE.md) before starting live OAuth.",
        missingEnv: ["META_APP_ID", "META_APP_SECRET", "META_REDIRECT_URI"],
      },
      { status: 503 }
    );
  }

  const state = randomBytes(24).toString("hex");
  const adapter = new MetaGraphAdapter();
  const authorizeUrl = adapter.buildOAuthUrl({
    mode,
    appId,
    redirectUri,
    state,
  });

  const response = NextResponse.json({
    status: "ready",
    mode,
    apiVersion: adapter.apiVersion,
    authorizeUrl,
  });
  response.cookies.set("meta_oauth_state", state, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/api/meta/oauth/callback",
    maxAge: 600,
  });
  return response;
}
