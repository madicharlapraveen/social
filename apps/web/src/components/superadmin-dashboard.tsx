"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  type User,
} from "firebase/auth";
import {
  ArrowLeft,
  Building2,
  Check,
  Crown,
  LogOut,
  Minus,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  UserCheck,
  Users,
} from "lucide-react";
import { SAAS_ROLE_MATRIX } from "@social/core";
import { getFirebaseAuth, googleProvider } from "@/lib/firebase-client";
import { SiteReviewsTab, VendorsPlansTab } from "@/components/superadmin-console-tabs";

interface SuperadminUserRow {
  uid: string;
  email: string;
  role: string;
  orgId: string;
  brandIds: string[];
}

interface SuperadminOverview {
  superadminEmail: string;
  platform: {
    name: string;
    focusMode: string;
    firebaseAdminConfigured: boolean;
    r2Configured: boolean;
    whatsappConfigured: boolean;
    instagramConfigured: boolean;
    openaiConfigured: boolean;
  };
  counts: {
    organizations: number;
    users: number;
  };
  organizations: Array<{
    id: string;
    name: string;
    planId: string;
    ownerUid: string;
    createdAt: string;
  }>;
  users: SuperadminUserRow[];
  checkedAt: string;
}

const CAPABILITY_ROWS = [
  { key: "platformAdmin", label: "Platform owner access" },
  { key: "manageOrganizations", label: "Create / suspend organizations" },
  { key: "assignRoles", label: "Assign user roles & brand scope" },
  { key: "manageBilling", label: "Plans & billing" },
  { key: "connectChannels", label: "Connect WhatsApp & Instagram" },
  { key: "configureAutomations", label: "Configure AI & keyword rules" },
  { key: "editAiKnowledge", label: "Edit AI Knowledge / Brand Facts" },
  { key: "approveReplies", label: "Approve AI drafts & replies" },
  { key: "replyInbox", label: "Reply in WhatsApp / IG Inbox" },
  { key: "manageLeads", label: "Manage CRM leads" },
] as const;

export function SuperadminDashboard() {
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [authError, setAuthError] = useState<string | null>(null);
  const [authNotice, setAuthNotice] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const [overview, setOverview] = useState<SuperadminOverview | null>(null);
  const [accessDenied, setAccessDenied] = useState<string | null>(null);
  const [loadingOverview, setLoadingOverview] = useState(false);

  const [activeTab, setActiveTab] = useState<"overview" | "vendors" | "users" | "reviews" | "matrix">("overview");

  // Role claim assignment state
  const [targetUid, setTargetUid] = useState("");
  const [targetOrgId, setTargetOrgId] = useState("");
  const [targetRole, setTargetRole] = useState("agency_admin");
  const [targetBrandIds, setTargetBrandIds] = useState("");
  const [claimMessage, setClaimMessage] = useState<string | null>(null);

  useEffect(() => {
    const auth = getFirebaseAuth();
    if (!auth) {
      setAuthReady(true);
      return;
    }
    return onAuthStateChanged(auth, (u) => {
      setUser(u);
      setAuthReady(true);
    });
  }, []);

  const fetchOverview = useCallback(async (currentUser: User) => {
    setLoadingOverview(true);
    setAccessDenied(null);
    try {
      const idToken = await currentUser.getIdToken();
      const res = await fetch("/api/superadmin/overview", {
        headers: { Authorization: `Bearer ${idToken}` },
      });
      const data = (await res.json()) as SuperadminOverview & { error?: string };
      if (!res.ok) {
        setOverview(null);
        if (res.status === 403) {
          // Normal users never stay on /superadmin — redirect straight to their User Dashboard
          router.replace("/dashboard");
          return;
        }
        setAccessDenied(data.error ?? "Access denied.");
        return;
      }
      setOverview(data);
    } catch {
      setAccessDenied("Could not reach /api/superadmin/overview.");
    } finally {
      setLoadingOverview(false);
    }
  }, [router]);

  useEffect(() => {
    if (user) {
      void fetchOverview(user);
    } else {
      setOverview(null);
      setAccessDenied(null);
    }
  }, [user, fetchOverview]);

  async function handleEmailAuth(e: React.FormEvent) {
    e.preventDefault();
    const auth = getFirebaseAuth();
    if (!auth) {
      setAuthError("Firebase Auth is not initialized.");
      return;
    }
    setLoading(true);
    setAuthError(null);
    setAuthNotice(null);
    try {
      if (mode === "signin") {
        await signInWithEmailAndPassword(auth, email.trim(), password);
      } else {
        await createUserWithEmailAndPassword(auth, email.trim(), password);
      }
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : "Authentication failed.");
    } finally {
      setLoading(false);
    }
  }

  async function handleGoogle() {
    const auth = getFirebaseAuth();
    if (!auth) return;
    setLoading(true);
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : "Google sign-in failed.");
    } finally {
      setLoading(false);
    }
  }

  async function handleResetPassword() {
    const auth = getFirebaseAuth();
    if (!auth || !email.trim()) {
      setAuthError("Enter your email first, then click Forgot password.");
      return;
    }
    setLoading(true);
    setAuthError(null);
    try {
      await sendPasswordResetEmail(auth, email.trim());
      setAuthNotice(`Password reset link sent to ${email.trim()}.`);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : "Could not send reset email.");
    } finally {
      setLoading(false);
    }
  }

  async function handleAssignClaim(e: React.FormEvent) {
    e.preventDefault();
    if (!user || !targetUid.trim() || !targetOrgId.trim()) return;
    setClaimMessage(null);
    try {
      const idToken = await user.getIdToken();
      const res = await fetch("/api/admin/claims", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${idToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          targetUid: targetUid.trim(),
          orgId: targetOrgId.trim(),
          role: targetRole,
          brandIds: targetBrandIds
            .split(",")
            .map((b) => b.trim())
            .filter(Boolean),
        }),
      });
      const data = (await res.json()) as { error?: string; updated?: boolean };
      if (!res.ok) {
        setClaimMessage(data.error ?? "Failed to update role claim.");
        return;
      }
      setClaimMessage(`Updated role "${targetRole}" for ${targetUid.trim()}.`);
      void fetchOverview(user);
    } catch {
      setClaimMessage("Network error calling /api/admin/claims.");
    }
  }

  if (!authReady) {
    return (
      <div className="flex min-h-screen items-center justify-center p-6">
        <div className="glass-card rounded-2xl px-6 py-4 text-[13px] text-[var(--text-secondary)]">
          Checking Super Admin session…
        </div>
      </div>
    );
  }

  // Dedicated Super Admin Login Screen
  if (!user) {
    return (
      <div className="flex min-h-screen items-center justify-center p-4">
        <div className="glass-panel w-full max-w-md rounded-3xl p-7">
          <div className="flex items-center justify-between">
            <div className="inline-flex items-center gap-2 rounded-full border border-indigo-200 bg-indigo-50 px-3 py-1 text-[11.5px] font-medium text-[var(--accent-indigo)]">
              <Crown className="h-3.5 w-3.5" />
              <span>Ai Space · Super Admin</span>
            </div>
            <Link
              href="/"
              className="inline-flex items-center gap-1 text-[12px] font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              App
            </Link>
          </div>

          <h1 className="mt-4 text-[22px] font-semibold tracking-tight text-[var(--text-primary)]">
            {mode === "signin" ? "Super Admin login" : "Create owner account"}
          </h1>
          <p className="mt-1 text-[13px] text-[var(--text-secondary)]">
            Manage WhatsApp & Instagram automation tenants, plans, and platform health on <code className="font-mono">social-8fb3d</code>.
          </p>

          <form onSubmit={(e) => void handleEmailAuth(e)} className="mt-5 space-y-3">
            <div>
              <label htmlFor="sa-email" className="mb-1 block text-[12px] font-medium text-[var(--text-secondary)]">
                Admin email
              </label>
              <input
                id="sa-email"
                name="email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="madicharlapraveen@gmail.com"
                className="h-10 w-full rounded-xl border border-black/[0.08] bg-white px-3 text-[13px] text-slate-900 outline-none focus:border-[var(--accent-indigo)]/60"
              />
            </div>
            <div>
              <label htmlFor="sa-password" className="mb-1 block text-[12px] font-medium text-[var(--text-secondary)]">
                Password
              </label>
              <input
                id="sa-password"
                name="password"
                type="password"
                autoComplete={mode === "signin" ? "current-password" : "new-password"}
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter password"
                className="h-10 w-full rounded-xl border border-black/[0.08] bg-white px-3 text-[13px] text-slate-900 outline-none focus:border-[var(--accent-indigo)]/60"
              />
            </div>

            {mode === "signin" && (
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => void handleResetPassword()}
                  className="text-[11.5px] font-medium text-[var(--accent-indigo)] hover:underline"
                >
                  Forgot password?
                </button>
              </div>
            )}

            {authNotice && (
              <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-[12px] text-emerald-800">
                {authNotice}
              </div>
            )}
            {authError && (
              <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-[12px] text-red-700">
                {authError}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="brand-gradient-btn h-10 w-full rounded-xl text-[13px] font-medium text-white disabled:opacity-60"
            >
              {loading ? "Signing in…" : mode === "signin" ? "Sign in as Super Admin" : "Create account"}
            </button>
          </form>

          <button
            type="button"
            disabled={loading}
            onClick={() => void handleGoogle()}
            className="mt-2.5 h-10 w-full rounded-xl border border-black/[0.1] bg-white text-[13px] font-medium text-slate-800 hover:bg-slate-50 disabled:opacity-60"
          >
            Continue with Google
          </button>

          <div className="mt-4 text-center text-[12px] text-[var(--text-muted)]">
            {mode === "signin" ? "First time here? " : "Already have an account? "}
            <button
              type="button"
              onClick={() => {
                setAuthError(null);
                setMode(mode === "signin" ? "signup" : "signin");
              }}
              className="font-medium text-[var(--accent-indigo)] hover:underline"
            >
              {mode === "signin" ? "Create account" : "Sign in"}
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Signed in, but rejected by server allowlist / custom claim
  if (accessDenied) {
    return (
      <div className="flex min-h-screen items-center justify-center p-4">
        <div className="glass-panel w-full max-w-md rounded-3xl p-7 text-center">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-red-50 text-red-600">
            <ShieldAlert className="h-6 w-6" />
          </div>
          <h1 className="text-[18px] font-semibold text-[var(--text-primary)]">
            Super Admin access denied
          </h1>
          <p className="mt-1.5 text-[13px] text-[var(--text-secondary)]">
            Signed in as <strong>{user.email}</strong>. {accessDenied}
          </p>
          <div className="mt-5 flex justify-center gap-2">
            <Link
              href="/"
              className="rounded-xl border border-black/[0.1] bg-white px-4 py-2 text-[13px] font-medium text-slate-800"
            >
              Back to app
            </Link>
            <button
              type="button"
              onClick={() => {
                const auth = getFirebaseAuth();
                if (auth) void signOut(auth);
              }}
              className="rounded-xl bg-red-600 px-4 py-2 text-[13px] font-medium text-white"
            >
              Sign out
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen w-full">
      <div className="min-h-screen w-full p-5 sm:p-6">
        {/* Top bar */}
        <header className="flex flex-wrap items-center justify-between gap-4 border-b border-black/[0.06] pb-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[linear-gradient(135deg,#e1268c_0%,#6b46f2_100%)] text-white">
              <Crown className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-[18px] font-semibold text-[var(--text-primary)]">
                Super Admin — Ai Space
              </h1>
              <p className="text-[12px] text-[var(--text-muted)]">
                Signed in as {overview?.superadminEmail || user.email} · Focus: WhatsApp + Instagram AI Auto-Reply
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/"
              className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-black/[0.08] bg-white px-3.5 text-[12.5px] font-medium text-slate-800 hover:bg-slate-50"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Open workspace</span>
            </Link>
            <button
              type="button"
              onClick={() => void fetchOverview(user)}
              disabled={loadingOverview}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-black/[0.08] bg-white px-3.5 text-[12.5px] font-medium text-slate-800 hover:bg-slate-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loadingOverview ? "animate-spin" : ""}`} />
              <span>Refresh</span>
            </button>
            <button
              type="button"
              onClick={() => {
                const auth = getFirebaseAuth();
                if (auth) void signOut(auth);
              }}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-red-200 bg-red-50 px-3.5 text-[12.5px] font-medium text-red-700 hover:bg-red-100"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>Log out</span>
            </button>
          </div>
        </header>

        {/* Super Admin Navigation Tabs */}
        <div className="mt-4 inline-flex flex-wrap rounded-xl border border-black/[0.08] bg-white/75 p-1">
          {[
            { id: "overview" as const, label: "Overview" },
            { id: "vendors" as const, label: `Vendors & Plans (${overview?.counts.organizations ?? 0})` },
            { id: "users" as const, label: `Users & Roles (${overview?.counts.users ?? 0})` },
            { id: "reviews" as const, label: "Site & Reviews" },
            { id: "matrix" as const, label: "Permissions Matrix" },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`rounded-lg px-3.5 py-1.5 text-[12.5px] font-medium transition-colors ${
                activeTab === tab.id
                  ? "bg-[var(--text-primary)] text-white"
                  : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {activeTab === "vendors" && <VendorsPlansTab user={user} />}

        {activeTab === "reviews" && <SiteReviewsTab user={user} />}

        {activeTab === "overview" && (
          <>
            {/* System Status Grid */}
            <section className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
              {[
                { label: "Firebase Admin", ok: overview?.platform.firebaseAdminConfigured ?? false },
                { label: "Cloudflare R2", ok: overview?.platform.r2Configured ?? false },
                { label: "WhatsApp Cloud API", ok: overview?.platform.whatsappConfigured ?? false },
                { label: "Instagram Meta API", ok: overview?.platform.instagramConfigured ?? false },
                { label: "OpenAI Key", ok: overview?.platform.openaiConfigured ?? false },
              ].map((svc) => (
                <div key={svc.label} className="glass-card rounded-2xl p-4">
                  <div className="text-[12px] font-medium text-[var(--text-secondary)]">{svc.label}</div>
                  <div
                    className={`mt-2 inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${
                      svc.ok
                        ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                        : "border-amber-200 bg-amber-50 text-amber-800"
                    }`}
                  >
                    <span className={`h-1.5 w-1.5 rounded-full ${svc.ok ? "bg-emerald-500" : "bg-amber-500"}`} />
                    {svc.ok ? "Connected" : "Keys pending"}
                  </div>
                </div>
              ))}
            </section>

            {/* Organizations List */}
            <section className="glass-card mt-4 rounded-2xl p-5">
              <div className="mb-3 flex items-center justify-between">
                <div className="flex items-center gap-2 text-[14.5px] font-semibold text-[var(--text-primary)]">
                  <Building2 className="h-4 w-4 text-[var(--accent-indigo)]" />
                  <span>Organizations ({overview?.counts.organizations ?? 0})</span>
                </div>
                <span className="font-mono text-[11px] text-[var(--text-muted)]">Firestore: social-8fb3d</span>
              </div>

              {overview && overview.organizations.length > 0 ? (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[460px] text-left text-[12.5px]">
                    <thead className="border-b border-black/[0.06] text-[11.5px] text-[var(--text-muted)]">
                      <tr>
                        <th className="pb-2">Organization</th>
                        <th className="pb-2">ID</th>
                        <th className="pb-2">Plan</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-black/[0.05]">
                      {overview.organizations.map((org) => (
                        <tr key={org.id}>
                          <td className="py-2.5 font-medium text-[var(--text-primary)]">{org.name}</td>
                          <td className="py-2.5 font-mono text-[11px] text-[var(--text-secondary)]">{org.id}</td>
                          <td className="py-2.5">
                            <span className="rounded-md border border-indigo-200 bg-indigo-50 px-2 py-0.5 text-[11px] font-medium text-[var(--accent-indigo)]">
                              {org.planId}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="rounded-xl border border-dashed border-black/[0.1] py-8 text-center text-[12.5px] text-[var(--text-muted)]">
                  No customer organizations created yet. Once a user signs in and calls <code className="font-mono">/api/org/bootstrap</code>, their workspace appears here automatically.
                </div>
              )}
            </section>
          </>
        )}

        {activeTab === "users" && (
          <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-[1.35fr_0.9fr]">
            {/* Live Firebase Auth Users */}
            <section className="glass-card rounded-2xl p-5">
              <div className="mb-3 flex items-center gap-2 text-[14.5px] font-semibold text-[var(--text-primary)]">
                <Users className="h-4 w-4 text-[var(--accent-indigo)]" />
                <span>Registered users ({overview?.counts.users ?? 0})</span>
              </div>
              {overview && overview.users.length > 0 ? (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[520px] text-left text-[12px]">
                    <thead className="border-b border-black/[0.06] text-[11.5px] text-[var(--text-muted)]">
                      <tr>
                        <th className="pb-2">Email</th>
                        <th className="pb-2">Current Role</th>
                        <th className="pb-2">Org</th>
                        <th className="pb-2 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-black/[0.05]">
                      {overview.users.map((u) => (
                        <tr key={u.uid}>
                          <td className="py-2.5 font-medium text-[var(--text-primary)]">{u.email || u.uid}</td>
                          <td className="py-2.5">
                            <code className="rounded-md bg-indigo-50 px-2 py-0.5 font-mono text-[10.5px] text-[var(--accent-indigo)]">
                              {u.role}
                            </code>
                          </td>
                          <td className="py-2.5 font-mono text-[10.5px] text-[var(--text-secondary)]">
                            {u.orgId || "—"}
                          </td>
                          <td className="py-2.5 text-right">
                            <button
                              type="button"
                              onClick={() => {
                                setTargetUid(u.uid);
                                setTargetOrgId(u.orgId || "org_aispace");
                                setTargetRole(u.role === "unassigned" ? "agency_admin" : u.role);
                                setTargetBrandIds(u.brandIds.join(", "));
                              }}
                              className="rounded-lg border border-indigo-200 bg-indigo-50 px-2.5 py-1 text-[11px] font-medium text-[var(--accent-indigo)] hover:bg-indigo-100"
                            >
                              Select
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="rounded-xl border border-dashed border-black/[0.1] py-8 text-center text-[12.5px] text-[var(--text-muted)]">
                  No Firebase Auth users listed yet. Sign in or create an account to populate this table.
                </div>
              )}
            </section>

            {/* Assign Custom Role Claims */}
            <section className="glass-card rounded-2xl p-5">
              <div className="mb-3 flex items-center gap-2 text-[14.5px] font-semibold text-[var(--text-primary)]">
                <UserCheck className="h-4 w-4 text-[var(--accent-indigo)]" />
                <span>Assign tenant role & scope</span>
              </div>
              <form onSubmit={(e) => void handleAssignClaim(e)} className="space-y-3">
                <input
                  id="claim-uid"
                  name="targetUid"
                  required
                  value={targetUid}
                  onChange={(e) => setTargetUid(e.target.value)}
                  placeholder="Target Firebase UID"
                  className="h-9 w-full rounded-xl border border-black/[0.08] bg-white px-3 font-mono text-[12px] text-slate-900 outline-none"
                />
                <input
                  id="claim-org"
                  name="targetOrgId"
                  required
                  value={targetOrgId}
                  onChange={(e) => setTargetOrgId(e.target.value)}
                  placeholder="Organization ID (e.g., org_aispace)"
                  className="h-9 w-full rounded-xl border border-black/[0.08] bg-white px-3 font-mono text-[12px] text-slate-900 outline-none"
                />
                <select
                  id="claim-role"
                  name="targetRole"
                  aria-label="Target role"
                  value={targetRole}
                  onChange={(e) => setTargetRole(e.target.value)}
                  className="h-9 w-full rounded-xl border border-black/[0.08] bg-white px-3 text-[12.5px] text-slate-900 outline-none"
                >
                  {SAAS_ROLE_MATRIX.map((r) => (
                    <option key={r.role} value={r.role}>
                      {r.role} — {r.label}
                    </option>
                  ))}
                </select>
                <input
                  id="claim-brands"
                  name="targetBrandIds"
                  value={targetBrandIds}
                  onChange={(e) => setTargetBrandIds(e.target.value)}
                  placeholder="Assigned brand IDs (comma separated, optional)"
                  className="h-9 w-full rounded-xl border border-black/[0.08] bg-white px-3 font-mono text-[12px] text-slate-900 outline-none"
                />
                <button
                  type="submit"
                  className="brand-gradient-btn inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-xl text-[12.5px] font-medium text-white"
                >
                  <ShieldCheck className="h-3.5 w-3.5" />
                  <span>Save role & permissions</span>
                </button>
                {claimMessage && (
                  <div className="rounded-xl border border-indigo-200 bg-indigo-50 px-3 py-2 text-[12px] text-indigo-900">
                    {claimMessage}
                  </div>
                )}
              </form>
            </section>
          </div>
        )}

        {activeTab === "matrix" && (
          <section className="glass-card mt-4 overflow-hidden rounded-2xl p-5">
            <h2 className="text-[15px] font-semibold text-[var(--text-primary)]">
              5-Tier SaaS Permissions Matrix
            </h2>
            <p className="mt-0.5 text-[12px] text-[var(--text-muted)]">
              Defined centrally in <code className="font-mono">@social/core/src/rbac.ts</code> and enforced via Firebase Custom Claims.
            </p>
            <div className="mt-4 overflow-x-auto">
              <table className="w-full min-w-[780px] text-left text-[12px]">
                <thead className="border-b border-black/[0.06] text-[11.5px] font-semibold text-[var(--text-secondary)]">
                  <tr>
                    <th className="pb-3 pr-4">Permission</th>
                    {SAAS_ROLE_MATRIX.map((r) => (
                      <th key={r.role} className="pb-3 px-2 text-center">
                        <div>{r.label.split(" (")[0]}</div>
                        <div className="mt-0.5 font-mono text-[10px] font-normal text-[var(--text-muted)]">
                          {r.scope}
                        </div>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-black/[0.05]">
                  {CAPABILITY_ROWS.map((row) => (
                    <tr key={row.key}>
                      <td className="py-2.5 pr-4 font-medium text-[var(--text-primary)]">{row.label}</td>
                      {SAAS_ROLE_MATRIX.map((r) => {
                        const allowed = r.capabilities[row.key];
                        return (
                          <td key={`${r.role}-${row.key}`} className="py-2.5 text-center">
                            {allowed ? (
                              <Check className="mx-auto h-4 w-4 text-emerald-600" aria-label="Allowed" />
                            ) : (
                              <Minus className="mx-auto h-4 w-4 text-slate-300" aria-label="Not allowed" />
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
