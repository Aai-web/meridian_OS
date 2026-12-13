"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Activity,
  ArrowLeft,
  Compass,
  FileSearch,
  GraduationCap,
  LayoutDashboard,
  LogIn,
  LogOut,
  MessageSquareCode,
  Settings,
  Users,
  X,
} from "lucide-react";
import { useMeridian } from "@/context/MeridianContext";
import { TelemetryTopbar } from "@/components/TelemetryTopbar";

const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:8000";

interface SidebarNavItem {
  id: string;
  href: string;
  label: string;
  code: string;
}

interface SidebarGroup {
  section: string;
  items: SidebarNavItem[];
}

const SIDEBAR_GROUPS: SidebarGroup[] = [
  {
    section: "HOME",
    items: [{ id: "dashboard", href: "/dashboard", label: "Overview", code: "01" }],
  },
  {
    section: "ACADEMICS",
    items: [
      { id: "performance", href: "/performance", label: "Score Predictor", code: "02" },
      { id: "students", href: "/students", label: "Student Cohort", code: "03" },
      { id: "admissions", href: "/admissions", label: "Admissions", code: "07" },
    ],
  },
  {
    section: "CAREER",
    items: [
      { id: "resume", href: "/resume", label: "Resume & ATS", code: "04" },
      { id: "roadmap", href: "/roadmap", label: "Study Roadmap", code: "05" },
      { id: "interview", href: "/interview", label: "Mock Interview", code: "06" },
    ],
  },
  {
    section: "SYSTEM",
    items: [{ id: "settings", href: "/settings", label: "Profile & Rules", code: "08" }],
  },
];

const NAV_ICONS: Record<string, React.ReactNode> = {
  dashboard: <LayoutDashboard className="h-4 w-4" />,
  performance: <Activity className="h-4 w-4" />,
  students: <Users className="h-4 w-4" />,
  resume: <FileSearch className="h-4 w-4" />,
  roadmap: <Compass className="h-4 w-4" />,
  interview: <MessageSquareCode className="h-4 w-4" />,
  admissions: <GraduationCap className="h-4 w-4" />,
  settings: <Settings className="h-4 w-4" />,
};

export function WorkspaceShell({
  children,
  pageLabel,
}: {
  children: React.ReactNode;
  pageLabel?: string;
}) {
  const pathname = usePathname();
  const { activeTwin, lastDiagnosticNote, authUser, signOut, health } = useMeridian();
  const [mobileOpen, setMobileOpen] = useState(false);

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between bg-surface">
      <div className="flex min-h-0 flex-1 flex-col">
        {/* Brand Header */}
        <div className="flex h-14 items-center justify-between border-b border-hairline px-4">
          <Link href="/" className="flex items-center gap-2.5">
            <div className="flex h-6 w-6 items-center justify-center rounded border border-ink bg-ink text-[11px] font-mono font-semibold text-surface">
              M
            </div>
            <div>
              <div className="text-sm font-semibold tracking-tight text-ink leading-none">
                Meridian OS
              </div>
              <div className="mt-0.5 font-mono text-[10px] text-muted leading-none">
                v0.5 · WORKSPACE
              </div>
            </div>
          </Link>
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            className="rounded p-1 text-muted hover:text-ink lg:hidden"
            aria-label="Close navigation"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Grouped Sidebar Navigation */}
        <div className="px-3 py-3 overflow-y-auto">
          <nav aria-label="Workspace Modules">
            {SIDEBAR_GROUPS.map((group, groupIdx) => (
              <div
                key={group.section}
                className={groupIdx > 0 ? "mt-3 border-t border-hairline pt-3" : ""}
              >
                <div className="mb-1.5 px-2.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-muted">
                  {group.section}
                </div>
                <div className="space-y-0.5">
                  {group.items.map((item) => {
                    const isActive = pathname === item.href;
                    return (
                      <Link
                        key={item.id}
                        href={item.href}
                        onClick={() => setMobileOpen(false)}
                        aria-current={isActive ? "page" : undefined}
                        className={`relative group flex items-center justify-between rounded-pill px-2.5 py-1.5 text-[13px] transition-colors ${
                          isActive
                            ? "bg-emerald-50/60 font-semibold text-ink border border-emerald/20"
                            : "font-medium text-muted hover:bg-canvas/70 hover:text-ink border border-transparent"
                        }`}
                      >
                        {isActive && (
                          <span
                            aria-hidden="true"
                            className="absolute left-0 top-1.5 bottom-1.5 w-[3px] rounded-r bg-emerald"
                          />
                        )}
                        <span className="flex items-center gap-2.5 truncate pl-1">
                          <span
                            className={
                              isActive ? "text-emerald" : "text-muted group-hover:text-ink"
                            }
                          >
                            {NAV_ICONS[item.id]}
                          </span>
                          <span className="truncate">{item.label}</span>
                        </span>
                        <span className="font-mono text-[10px] tabular-nums text-muted">
                          {item.code}
                        </span>
                      </Link>
                    );
                  })}
                </div>
              </div>
            ))}
          </nav>
        </div>
      </div>

      {/* Bottom Logged-In User + Active Digital Twin Card */}
      <div className="border-t border-hairline p-3 space-y-2.5">
        {lastDiagnosticNote && (
          <div className="rounded-pill border border-emerald/25 bg-emerald-50 px-2.5 py-1.5 font-mono text-[10px] text-emerald">
            {lastDiagnosticNote}
          </div>
        )}

        {/* Authenticated User Strip */}
        {authUser ? (
          <div className="rounded-panel border border-emerald/25 bg-emerald-50/40 p-2.5">
            <div className="flex items-center justify-between">
              <span className="font-mono text-[10px] uppercase tracking-wider text-emerald">
                Signed In
              </span>
              <button
                type="button"
                onClick={() => void signOut()}
                className="inline-flex items-center gap-1 font-mono text-[10px] text-muted hover:text-crimson"
              >
                <LogOut className="h-3 w-3" />
                Out
              </button>
            </div>
            <div className="mt-1 text-xs font-semibold text-ink truncate">{authUser.name}</div>
            <div className="text-[10px] text-muted truncate">{authUser.role_label}</div>
          </div>
        ) : (
          <Link
            href="/login"
            className="flex items-center justify-between rounded-panel border border-hairline bg-canvas p-2.5 text-xs font-medium text-ink hover:border-emerald"
          >
            <span>Sign In / Demo Judge</span>
            <LogIn className="h-3.5 w-3.5 text-emerald" />
          </Link>
        )}

        <div className="rounded-panel border border-hairline bg-canvas p-2.5">
          <div className="flex items-center justify-between">
            <span className="font-mono text-[10px] uppercase tracking-wider text-muted">
              Active Twin
            </span>
            <span
              className={`h-2 w-2 rounded-full ${
                activeTwin.academic_health.risk_status === "nominal"
                  ? "bg-emerald"
                  : activeTwin.academic_health.risk_status === "watch"
                  ? "bg-amber"
                  : "bg-crimson"
              }`}
            />
          </div>
          <div className="mt-1 text-xs font-semibold text-ink truncate">{activeTwin.name}</div>
          <div className="text-[11px] text-muted truncate">{activeTwin.target_role}</div>
          <div className="mt-2 flex items-center justify-between border-t border-hairline pt-1.5 font-mono text-[10px] tabular-nums">
            <span className="text-muted">CGPA {activeTwin.academic_health.predicted_gpa.toFixed(2)}</span>
            <span className="text-emerald font-medium">ATS {activeTwin.ats_profile.score}%</span>
          </div>
        </div>
        <Link
          href="/"
          className="flex items-center gap-1.5 px-2 py-1 text-xs text-muted hover:text-ink"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Overview
        </Link>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-canvas text-ink">
      {/* Desktop Sidebar */}
      <aside
        className="no-print hidden w-60 shrink-0 border-r border-hairline lg:block"
        aria-label="Workspace Navigation"
      >
        <div className="sticky top-0 h-screen">{sidebarContent}</div>
      </aside>

      {/* Mobile Sidebar Drawer */}
      {mobileOpen && (
        <div
          className="no-print fixed inset-0 z-40 flex lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Mobile Navigation"
        >
          <div
            className="fixed inset-0 bg-ink/30"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-50 w-64 border-r border-hairline bg-surface">
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        <TelemetryTopbar
          onOpenMobileNav={() => setMobileOpen(true)}
          pageLabel={pageLabel}
        />
        <main id="main-content" className="flex-1 px-4 py-6 lg:px-8 print:p-0">
          {children}
        </main>
        <footer
          aria-label="Institutional System Footer"
          className="no-print border-t border-hairline bg-surface/80 px-4 py-3 text-[11px] text-muted lg:px-8"
        >
          <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-2 sm:flex-row sm:items-center">
            <div className="flex flex-wrap items-center gap-2 font-mono">
              <span className="font-semibold text-ink">MERIDIAN OS</span>
              <span className="text-hairline">|</span>
              <span>4-Model Stacking Engine</span>
              <span className="text-hairline">·</span>
              <span className="tabular-nums text-emerald">
                R² {health.ml_engine.r2.toFixed(3)}
              </span>
            </div>
            <nav aria-label="System & Documentation Links" className="flex flex-wrap items-center gap-4 font-mono text-[11px]">
              <a
                href={`${API_BASE}/docs`}
                target="_blank"
                rel="noopener noreferrer"
                className="hover:text-ink transition-colors"
              >
                Live API Docs (/docs)
              </a>
              <Link href="/performance#model-benchmarks" className="hover:text-ink transition-colors">
                Model Card &amp; Metrics
              </Link>
              <a
                href={`${API_BASE}/health`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 hover:text-ink transition-colors"
              >
                <span className="h-1.5 w-1.5 rounded-full bg-emerald" />
                <span>System Health ({health.status.toUpperCase()})</span>
              </a>
            </nav>
          </div>
        </footer>
      </div>
    </div>
  );
}
