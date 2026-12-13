"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight, CheckCircle2, Lock, ShieldCheck, UserPlus } from "lucide-react";
import { useMeridian } from "@/context/MeridianContext";

const ROLES = [
  "ML Systems Engineer",
  "Quantitative Researcher",
  "Full-Stack Systems Engineer",
  "Embedded Firmware Engineer",
  "Data Scientist",
];

export function AuthView({ initialMode = "login" }: { initialMode?: "login" | "register" }) {
  const router = useRouter();
  const { signInDemo, signInPassword, registerAccount } = useMeridian();

  const [mode, setMode] = useState<"login" | "register">(initialMode);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [targetRole, setTargetRole] = useState("ML Systems Engineer");
  const [loading, setLoading] = useState(false);
  const [demoLoading, setDemoLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleDemoLogin = async () => {
    setErrorMsg(null);
    setDemoLoading(true);
    try {
      await signInDemo();
      router.push("/dashboard");
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Demo login failed. Ensure FastAPI is running.");
    } finally {
      setDemoLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setLoading(true);
    try {
      if (mode === "login") {
        await signInPassword(email, password);
      } else {
        await registerAccount({ name, email, password, target_role: targetRole });
      }
      router.push("/dashboard");
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Authentication failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-canvas text-ink flex flex-col justify-between px-4 py-8">
      <div className="mx-auto w-full max-w-md">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-muted hover:text-ink"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Meridian OS
        </Link>
      </div>

      <div className="mx-auto w-full max-w-md space-y-5 my-auto py-8">
        {/* Editorial Brand Header */}
        <div className="space-y-2">
          <div className="flex items-center gap-2.5">
            <div className="flex h-7 w-7 items-center justify-center rounded border border-ink bg-ink font-mono text-xs font-semibold text-surface">
              M
            </div>
            <span className="font-mono text-xs uppercase tracking-wider text-muted">
              Meridian OS · Identity & Twin Access
            </span>
          </div>
          <h1 className="text-2xl font-semibold tracking-tight text-ink">
            {mode === "login"
              ? "Sign in to your Digital Twin"
              : "Initialize your Student Digital Twin"}
          </h1>
          <p className="text-xs leading-relaxed text-muted">
            Save custom academic metrics, configure ML/ATS threshold rules, and persist roadmaps in PostgreSQL/SQLite.
          </p>
        </div>

        {/* One-Click Instant Demo Judge Login */}
        <div className="instrument-card p-4 bg-emerald-50/50 border-emerald/30 space-y-2.5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-xs font-semibold text-emerald">
              <ShieldCheck className="h-4 w-4" />
              <span>Evaluator Fast-Track</span>
            </div>
            <span className="font-mono text-[10px] text-emerald">1-CLICK JWT SESSION</span>
          </div>
          <p className="text-[11px] text-ink/80">
            Jump straight into a pre-calibrated Judge Demo Twin with editable profile metrics and custom threshold rules.
          </p>
          <button
            type="button"
            onClick={() => void handleDemoLogin()}
            disabled={demoLoading}
            className="flex w-full items-center justify-center gap-2 rounded-pill bg-emerald px-4 py-2.5 text-xs font-semibold text-surface hover:bg-emerald-800 disabled:opacity-60 transition-colors"
          >
            {demoLoading ? "Initializing Judge Session..." : "Instant Demo Judge Login"}
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>

        {/* Standard Email/Password Auth Card */}
        <div className="instrument-card overflow-hidden">
          <div className="grid grid-cols-2 border-b border-hairline bg-canvas text-xs font-medium">
            <button
              type="button"
              onClick={() => {
                setMode("login");
                setErrorMsg(null);
              }}
              className={`flex items-center justify-center gap-1.5 py-3 transition-colors ${
                mode === "login"
                  ? "bg-surface text-ink font-semibold border-b-2 border-b-emerald"
                  : "text-muted hover:text-ink"
              }`}
            >
              <Lock className="h-3.5 w-3.5" />
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setMode("register");
                setErrorMsg(null);
              }}
              className={`flex items-center justify-center gap-1.5 py-3 transition-colors ${
                mode === "register"
                  ? "bg-surface text-ink font-semibold border-b-2 border-b-emerald"
                  : "text-muted hover:text-ink"
              }`}
            >
              <UserPlus className="h-3.5 w-3.5" />
              Quick Signup
            </button>
          </div>

          <form onSubmit={(e) => void handleSubmit(e)} className="p-5 space-y-3.5">
            {mode === "register" && (
              <>
                <div>
                  <label className="block text-[11px] font-medium text-muted">Full Name</label>
                  <input
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. Riya Sharma"
                    className="mt-1 h-9 w-full rounded-pill border border-hairline bg-canvas px-3 text-xs text-ink focus:border-emerald focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-muted">Target Career Role</label>
                  <select
                    value={targetRole}
                    onChange={(e) => setTargetRole(e.target.value)}
                    className="mt-1 h-9 w-full rounded-pill border border-hairline bg-canvas px-3 text-xs text-ink focus:border-emerald focus:outline-none"
                  >
                    {ROLES.map((r) => (
                      <option key={r} value={r}>
                        {r}
                      </option>
                    ))}
                  </select>
                </div>
              </>
            )}

            <div>
              <label className="block text-[11px] font-medium text-muted">Email Address</label>
              <input
                required
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@university.edu"
                className="mt-1 h-9 w-full rounded-pill border border-hairline bg-canvas px-3 text-xs text-ink focus:border-emerald focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-[11px] font-medium text-muted">Password</label>
              <input
                required
                type="password"
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Min 6 characters"
                className="mt-1 h-9 w-full rounded-pill border border-hairline bg-canvas px-3 text-xs text-ink focus:border-emerald focus:outline-none"
              />
            </div>

            {errorMsg && (
              <div className="rounded border border-crimson/30 bg-crimson-50 px-3 py-2 text-xs text-crimson-700">
                {errorMsg}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-pill bg-ink px-4 py-2.5 text-xs font-medium text-surface hover:bg-ink/90 disabled:opacity-60"
            >
              {loading
                ? "Authenticating..."
                : mode === "login"
                ? "Sign In to Workspace"
                : "Create Twin Account"}
            </button>
          </form>
        </div>

        <div className="flex items-center justify-center gap-4 text-[11px] text-muted">
          <span className="flex items-center gap-1">
            <CheckCircle2 className="h-3 w-3 text-emerald" />
            JWT + HttpOnly Cookie
          </span>
          <span>·</span>
          <span>PBKDF2-SHA256</span>
          <span>·</span>
          <span>SQLAlchemy Persisted</span>
        </div>
      </div>

      <div className="mx-auto w-full max-w-md text-center font-mono text-[10px] text-muted">
        MERIDIAN OS · PRECISION SWISS WORKSPACE
      </div>
    </div>
  );
}
