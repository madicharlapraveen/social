import type { OrgRole } from "@social/core";

/**
 * Firestore top-level & sub-collection paths.
 * Every tenant-owned document lives under `organizations/{orgId}/...`
 * so Firestore Security Rules enforce strict multi-tenant isolation.
 */
export const FIRESTORE_COLLECTIONS = {
  users: "users",
  organizations: "organizations",
  members: "members",
  brands: "brands",
  socialAccounts: "socialAccounts",
  socialTokens: "socialTokens", // SERVER-ONLY via Firebase Admin SDK
  mediaFiles: "mediaFiles",
  posts: "posts",
  approvals: "approvals",
  inboxThreads: "inboxThreads",
  automationRules: "automationRules",
  leads: "leads",
  jobs: "jobs",
  auditLogs: "auditLogs",
} as const;

export interface FirebaseClientConfigStatus {
  configured: boolean;
  missingKeys: string[];
}

export function getFirebaseClientConfigStatus(
  env: Record<string, string | undefined>
): FirebaseClientConfigStatus {
  const required = [
    "NEXT_PUBLIC_FIREBASE_API_KEY",
    "NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN",
    "NEXT_PUBLIC_FIREBASE_PROJECT_ID",
    "NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET",
    "NEXT_PUBLIC_FIREBASE_APP_ID",
  ];
  const missingKeys = required.filter((key) => !env[key] || env[key]?.trim() === "");
  return {
    configured: missingKeys.length === 0,
    missingKeys,
  };
}

export interface OrganizationRecord {
  id: string;
  name: string;
  slug: string;
  timezone: string;
  planId: "free_pilot" | "starter" | "growth" | "agency";
  createdAt: string;
  updatedAt: string;
}

export interface MemberRecord {
  userId: string;
  organizationId: string;
  email: string;
  displayName: string;
  role: OrgRole;
  brandIds: string[]; // empty = all brands for owner/admin/manager
  createdAt: string;
}

export interface BrandRecord {
  id: string;
  organizationId: string;
  name: string;
  industry: string;
  website?: string;
  primaryColor: string;
  languages: Array<"en" | "te" | "hi">;
  tone?: string;
  approvedFacts: string[];
  forbiddenClaims: string[];
  createdAt: string;
  updatedAt: string;
}

export function orgCollectionPath(orgId: string, subcollection: keyof typeof FIRESTORE_COLLECTIONS): string {
  return `${FIRESTORE_COLLECTIONS.organizations}/${orgId}/${FIRESTORE_COLLECTIONS[subcollection]}`;
}
