"use client";

import { useState } from "react";
import {
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
} from "firebase/auth";
import { ShieldCheck, X } from "lucide-react";
import { getFirebaseAuth, googleProvider } from "@/lib/firebase-client";

interface FirebaseAuthModalProps {
  open: boolean;
  onClose: () => void;
}

export function FirebaseAuthModal({ open, onClose }: FirebaseAuthModalProps) {
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  if (!open) return null;

  async function handlePasswordReset() {
    const auth = getFirebaseAuth();
    if (!auth) {
      setError("Firebase Auth is not initialized yet.");
      return;
    }
    if (!email.trim()) {
      setError("Enter your email address first, then click Forgot password.");
      return;
    }
    setLoading(true);
    setError(null);
    setNotice(null);
    try {
      await sendPasswordResetEmail(auth, email.trim());
      setNotice(`Password reset link sent to ${email.trim()}. Check your inbox.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not send reset email.");
    } finally {
      setLoading(false);
    }
  }

  async function handleEmailSubmit(e: React.FormEvent) {
    e.preventDefault();
    const auth = getFirebaseAuth();
    if (!auth) {
      setError("Firebase Auth is not initialized yet. Check apps/web/.env.local.");
      return;
    }
    setLoading(true);
    setError(null);
    try {
      if (mode === "signin") {
        await signInWithEmailAndPassword(auth, email.trim(), password);
      } else {
        await createUserWithEmailAndPassword(auth, email.trim(), password);
      }
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Authentication failed.");
    } finally {
      setLoading(false);
    }
  }

  async function handleGoogleSignIn() {
    const auth = getFirebaseAuth();
    if (!auth) {
      setError("Firebase Auth is not initialized yet.");
      return;
    }
    setLoading(true);
    setError(null);
    try {
      await signInWithPopup(auth, googleProvider);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Google sign-in failed.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/30 p-4 backdrop-blur-[3px]">
      <div className="glass-card w-full max-w-md rounded-2xl p-6">
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-1.5 text-[12px] font-medium text-[var(--accent-indigo)]">
              <ShieldCheck className="h-4 w-4" />
              <span>Firebase Auth · social-8fb3d</span>
            </div>
            <h3 className="mt-1 text-[17px] font-semibold text-[var(--text-primary)]">
              {mode === "signin" ? "Sign in to Social" : "Create your account"}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-[var(--text-muted)] hover:bg-black/5"
            aria-label="Close sign in"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={(e) => void handleEmailSubmit(e)} className="mt-4 space-y-3">
          <div>
            <label htmlFor="auth-email" className="mb-1 block text-[12px] font-medium text-[var(--text-secondary)]">
              Email
            </label>
            <input
              id="auth-email"
              name="email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@aispace.co.in"
              className="h-10 w-full rounded-xl border border-black/[0.08] bg-white px-3 text-[13px] text-slate-900 outline-none focus:border-[var(--accent-indigo)]/60"
            />
          </div>
          <div>
            <label htmlFor="auth-password" className="mb-1 block text-[12px] font-medium text-[var(--text-secondary)]">
              Password
            </label>
            <input
              id="auth-password"
              name="password"
              type="password"
              autoComplete={mode === "signin" ? "current-password" : "new-password"}
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="At least 6 characters"
              className="h-10 w-full rounded-xl border border-black/[0.08] bg-white px-3 text-[13px] text-slate-900 outline-none focus:border-[var(--accent-indigo)]/60"
            />
          </div>

          {notice && (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-[12px] text-emerald-800">
              {notice}
            </div>
          )}

          {error && (
            <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-[12px] text-red-700">
              {error}
            </div>
          )}

          {mode === "signin" && (
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => void handlePasswordReset()}
                className="text-[11.5px] font-medium text-[var(--accent-indigo)] hover:underline"
              >
                Forgot password?
              </button>
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="brand-gradient-btn h-10 w-full rounded-xl text-[13px] font-medium text-white disabled:opacity-60"
          >
            {loading ? "Please wait..." : mode === "signin" ? "Sign in" : "Create account"}
          </button>
        </form>

        <button
          type="button"
          onClick={() => void handleGoogleSignIn()}
          disabled={loading}
          className="mt-2.5 h-10 w-full rounded-xl border border-black/[0.1] bg-white text-[13px] font-medium text-slate-800 hover:bg-slate-50 disabled:opacity-60"
        >
          Continue with Google
        </button>

        <div className="mt-4 text-center text-[12px] text-[var(--text-muted)]">
          {mode === "signin" ? "New to Social by Aispace? " : "Already have an account? "}
          <button
            type="button"
            onClick={() => {
              setError(null);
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
