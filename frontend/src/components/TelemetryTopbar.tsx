"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  Activity,
  ChevronDown,
  HelpCircle,
  LogIn,
  LogOut,
  Menu,
  Search,
  User,
  X,
} from "lucide-react";
import { useMeridian } from "@/context/MeridianContext";

interface TelemetryTopbarProps {
  onOpenMobileNav?: () => void;
  showStudentSelector?: boolean;
  pageLabel?: string;
}

const GUIDE_STEPS = [
  {
    step: "1",
    title: "Forecast & Optimize Academics (/performance)",
    detail:
      "Adjust attendance, study hours, and mock scores to project your /10 CGPA with 95% conformal bounds and auto-solve minimum effort deltas.",
  },
  {
    step: "2",
    title: "Audit Resume & Role Fit (/resume)",
    detail:
      "Upload your PDF resume to compute hybrid ATS scores, cosine similarity role matches, and side-by-side STAR bullet improvements.",
  },
  {
    step: "3",
    title: "Execute Roadmap (/roadmap) & Mock Interview (/interview)",
    detail:
      "Sync missing skills into a 4-week prerequisite study plan, check off milestones, and validate readiness in the adaptive L1–L3 interview.",
  },
  {
    step: "4",
    title: "Instant Navigation with Ctrl+K / ⌘K",
    detail:
      "Press Ctrl+K (or ⌘K on macOS) anywhere to jump across all modules, switch Student Digital Twins, or run live telemetry actions.",
  },
];

export function TelemetryTopbar({
  onOpenMobileNav,
  showStudentSelector = true,
  pageLabel,
}: TelemetryTopbarProps) {
  const {
    students,
    activeStudentId,
    activeTwin,
    setActiveStudentId,
    setCommandOpen,
    authUser,
    signOut,
  } = useMeridian();

  const [guideOpen, setGuideOpen] = useState(false);

  useEffect(() => {
    if (!guideOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setGuideOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [guideOpen]);

  const scoreTone =
    activeTwin.readiness_index >= 82
      ? "text-emerald border-emerald/25 bg-emerald-50"
      : activeTwin.readiness_index >= 70
      ? "text-amber-700 border-amber/30 bg-amber-50"
      : "text-crimson-700 border-crimson/30 bg-crimson-50";

  return (
    <>
      <header className="no-print sticky top-0 z-30 flex h-14 items-center justify-between gap-3 border-b border-hairline bg-surface/95 px-4 backdrop-blur-sm lg:px-6">
        {/* Left: Mobile Menu + Clean Breadcrumb */}
        <div className="flex items-center gap-3 min-w-0">
          {onOpenMobileNav && (
            <button
              type="button"
              onClick={onOpenMobileNav}
              className="flex h-8 w-8 items-center justify-center rounded-pill border border-hairline text-ink hover:bg-canvas lg:hidden"
              aria-label="Open navigation"
            >
              <Menu className="h-4 w-4" />
            </button>
          )}

          <div className="flex items-center gap-2 min-w-0">
            <Link href="/" className="flex items-center gap-2 shrink-0">
              <span className="h-2 w-2 rounded-full bg-emerald" />
              <span className="text-sm font-semibold tracking-tight text-ink">Meridian OS</span>
            </Link>
            {pageLabel && (
              <>
                <span className="text-hairline">/</span>
                <span className="truncate font-mono text-[11px] uppercase tracking-wider text-muted">
                  {pageLabel}
                </span>
              </>
            )}
          </div>
        </div>

        {/* Right: Student Switcher, Overall Readiness Score, Ctrl+K Search, Quick Guide, Profile / Sign Out */}
        <div className="flex items-center gap-2 shrink-0">
          {showStudentSelector && (
            <div className="relative hidden sm:block">
              <select
                aria-label="Select Student Profile"
                value={activeStudentId}
                onChange={(e) => void setActiveStudentId(e.target.value)}
                className="h-8 appearance-none rounded-pill border border-hairline bg-surface pl-2.5 pr-7 text-xs font-medium text-ink hover:border-muted/50 focus:border-emerald focus:outline-none"
              >
                {students.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({s.cohort})
                  </option>
                ))}
              </select>
              <ChevronDown className="pointer-events-none absolute right-2 top-2 h-4 w-4 text-muted" />
            </div>
          )}

          {/* Overall Readiness Score Pill */}
          <Link
            href="/dashboard"
            className={`inline-flex h-8 items-center gap-1.5 rounded-pill border px-2.5 transition-colors hover:opacity-90 whitespace-nowrap ${scoreTone}`}
            title="Overall Student Readiness Score (0–100)"
          >
            <Activity className="h-3.5 w-3.5 shrink-0" />
            <span className="hidden text-[11px] font-medium md:inline">Readiness</span>
            <span className="font-mono text-xs font-semibold tabular-nums">
              {activeTwin.readiness_index.toFixed(1)}
            </span>
          </Link>

          {/* Ctrl+K Search Trigger */}
          <button
            type="button"
            onClick={() => setCommandOpen(true)}
            className="inline-flex h-8 items-center gap-1.5 rounded-pill border border-hairline bg-surface px-2.5 text-xs text-muted transition-colors hover:border-ink/30 hover:text-ink whitespace-nowrap"
            aria-label="Search modules and actions"
          >
            <Search className="h-3.5 w-3.5 shrink-0" />
            <span className="hidden lg:inline">Search</span>
            <kbd className="rounded border border-hairline bg-canvas px-1.5 py-0.5 font-mono text-[10px] text-ink">
              Ctrl+K
            </kbd>
          </button>

          {/* Quick Guide Trigger (?) */}
          <button
            type="button"
            onClick={() => setGuideOpen(true)}
            aria-label="How to use Meridian OS"
            title="How to use Meridian OS"
            className="inline-flex h-8 w-8 items-center justify-center rounded-pill border border-hairline bg-surface text-muted transition-colors hover:border-emerald hover:text-emerald"
          >
            <HelpCircle className="h-4 w-4" />
          </button>

          {/* Profile & Sign Out / Sign In */}
          {authUser ? (
            <div className="flex items-center gap-1.5">
              <Link
                href="/settings"
                className="hidden items-center gap-1.5 rounded-pill border border-hairline bg-canvas px-2.5 h-8 text-[11px] hover:border-emerald md:inline-flex whitespace-nowrap"
                title={`${authUser.name} · ${authUser.role_label}`}
              >
                <User className="h-3.5 w-3.5 text-emerald shrink-0" />
                <span className="font-medium text-ink max-w-[110px] truncate">{authUser.name}</span>
              </Link>
              <button
                type="button"
                onClick={() => void signOut()}
                className="inline-flex h-8 items-center gap-1 rounded-pill border border-hairline bg-surface px-2.5 text-[11px] font-medium text-muted hover:border-crimson/40 hover:text-crimson whitespace-nowrap"
                title="Sign Out"
              >
                <LogOut className="h-3.5 w-3.5 shrink-0" />
                <span className="hidden sm:inline">Sign Out</span>
              </button>
            </div>
          ) : (
            <Link
              href="/login"
              className="inline-flex h-8 items-center gap-1.5 rounded-pill border border-emerald/40 bg-emerald-50 px-2.5 text-[11px] font-semibold text-emerald hover:bg-emerald hover:text-surface transition-colors whitespace-nowrap"
            >
              <LogIn className="h-3.5 w-3.5 shrink-0" />
              <span>Sign In</span>
            </Link>
          )}
        </div>
      </header>

      {/* Lightweight Quick Guide Modal */}
      {guideOpen && (
        <div
          className="no-print fixed inset-0 z-50 flex items-center justify-center bg-ink/35 p-4 backdrop-blur-[1px]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="quick-guide-title"
          onClick={() => setGuideOpen(false)}
        >
          <div
            className="w-full max-w-lg rounded-panel border border-hairline bg-surface shadow-lg overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-hairline bg-canvas px-5 py-3.5">
              <div>
                <div className="font-mono text-[10px] uppercase tracking-wider text-emerald">
                  QUICK GUIDE
                </div>
                <h2 id="quick-guide-title" className="text-sm font-semibold text-ink">
                  How to Use Meridian OS
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setGuideOpen(false)}
                aria-label="Close quick guide"
                className="rounded p-1 text-muted hover:bg-surface hover:text-ink"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="p-5 space-y-3">
              {GUIDE_STEPS.map((item) => (
                <div
                  key={item.step}
                  className="flex items-start gap-3 rounded-pill border border-hairline bg-canvas p-3"
                >
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-emerald/30 bg-surface font-mono text-[11px] font-semibold text-emerald">
                    {item.step}
                  </span>
                  <div>
                    <div className="text-xs font-semibold text-ink">{item.title}</div>
                    <p className="mt-0.5 text-[11px] leading-relaxed text-muted">{item.detail}</p>
                  </div>
                </div>
              ))}
            </div>

            <div className="flex items-center justify-between border-t border-hairline bg-canvas/70 px-5 py-3 text-[11px]">
              <span className="font-mono text-muted">
                Tip: Export PDF summaries anytime from /dashboard
              </span>
              <button
                type="button"
                onClick={() => setGuideOpen(false)}
                className="rounded-pill bg-ink px-3 py-1.5 font-medium text-surface hover:bg-ink/90"
              >
                Got It
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
