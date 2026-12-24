import { cert, getApps, initializeApp, type App } from "firebase-admin/app";
import { getAuth, type Auth, type DecodedIdToken } from "firebase-admin/auth";
import { getFirestore, type Firestore } from "firebase-admin/firestore";

export interface FirebaseAdminStatus {
  configured: boolean;
  missingKeys: string[];
}

export function getFirebaseAdminStatus(): FirebaseAdminStatus {
  const missingKeys: string[] = [];
  if (!process.env.FIREBASE_PROJECT_ID?.trim()) missingKeys.push("FIREBASE_PROJECT_ID");
  if (!process.env.FIREBASE_CLIENT_EMAIL?.trim()) missingKeys.push("FIREBASE_CLIENT_EMAIL");
  if (!process.env.FIREBASE_PRIVATE_KEY?.trim()) missingKeys.push("FIREBASE_PRIVATE_KEY");
  return {
    configured: missingKeys.length === 0,
    missingKeys,
  };
}

let cachedAdminApp: App | null = null;

function getAdminApp(): App | null {
  const status = getFirebaseAdminStatus();
  if (!status.configured) return null;

  if (cachedAdminApp) return cachedAdminApp;
  const existing = getApps().find((a) => a.name === "social-admin");
  if (existing) {
    cachedAdminApp = existing;
    return existing;
  }

  const privateKey = (process.env.FIREBASE_PRIVATE_KEY || "").replace(/\\n/g, "\n");
  cachedAdminApp = initializeApp(
    {
      credential: cert({
        projectId: process.env.FIREBASE_PROJECT_ID!,
        clientEmail: process.env.FIREBASE_CLIENT_EMAIL!,
        privateKey,
      }),
    },
    "social-admin"
  );
  return cachedAdminApp;
}

export function getAdminAuth(): Auth | null {
  const app = getAdminApp();
  return app ? getAuth(app) : null;
}

export function getAdminFirestore(): Firestore | null {
  const app = getAdminApp();
  return app ? getFirestore(app) : null;
}

/**
 * Strictly verifies a Firebase ID token from the `Authorization: Bearer <token>` header.
 * Never trusts userId or organizationId sent in query params or JSON body.
 */
export async function verifyBearerIdToken(request: Request): Promise<
  | { ok: true; token: DecodedIdToken }
  | { ok: false; status: number; error: string }
> {
  const adminAuth = getAdminAuth();
  if (!adminAuth) {
    return {
      ok: false,
      status: 503,
      error:
        "Firebase Admin SDK is not configured on the server yet. Add FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL, and FIREBASE_PRIVATE_KEY to apps/web/.env.local.",
    };
  }

  const header = request.headers.get("authorization") || "";
  if (!header.startsWith("Bearer ")) {
    return { ok: false, status: 401, error: "Missing Bearer ID token." };
  }

  const idToken = header.slice("Bearer ".length).trim();
  if (!idToken) {
    return { ok: false, status: 401, error: "Empty Bearer ID token." };
  }

  try {
    const decoded = await adminAuth.verifyIdToken(idToken, true);
    return { ok: true, token: decoded };
  } catch {
    return { ok: false, status: 401, error: "Invalid or expired Firebase ID token." };
  }
}
