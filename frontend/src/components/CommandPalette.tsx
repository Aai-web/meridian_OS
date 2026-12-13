"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Activity,
  ArrowUpRight,
  Command,
  Compass,
  Download,
  FileSearch,
  GraduationCap,
  Home,
  LayoutDashboard,
  LogIn,
  MessageSquareCode,
  RefreshCw,
  Search,
  Settings,
  UserCheck,
  Users,
  X,
} from "lucide-react";
import { useMeridian } from "@/context/MeridianContext";
import { MERIDIAN_MODULES } from "@/lib/data";

interface PaletteItem {
  id: string;
  group: "Modules" | "Student Twins" | "Quick Actions";
  title: string;
  subtitle: string;
  badge?: string;
  icon: React.ReactNode;
  run: () => void;
}

const MODULE_ICONS: Record<string, React.ReactNode> = {
  dashboard: <LayoutDashboard className="h-4 w-4" />,
  performance: <Activity className="h-4 w-4" />,
  students: <Users className="h-4 w-4" />,
  resume: <FileSearch className="h-4 w-4" />,
  roadmap: <Compass className="h-4 w-4" />,
  interview: <MessageSquareCode className="h-4 w-4" />,
  admissions: <GraduationCap className="h-4 w-4" />,
  settings: <Settings className="h-4 w-4" />,
};

export function CommandPalette() {
  const router = useRouter();
  const {
    isCommandOpen,
    setCommandOpen,
    students,
    activeStudentId,
    activeTwin,
    setActiveStudentId,
    triggerDiagnostic,
    refreshTelemetry,
  } = useMeridian();

  const [query, setQuery] = useState("");
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  const items = useMemo<PaletteItem[]>(() => {
    const moduleItems: PaletteItem[] = MERIDIAN_MODULES.map((mod) => ({
      id: `mod-${mod.id}`,
      group: "Modules",
      title: mod.title,
      subtitle: `${mod.href} · ${mod.description}`,
      badge: mod.code,
      icon: MODULE_ICONS[mod.id] ?? <LayoutDashboard className="h-4 w-4" />,
      run: () => {
        router.push(mod.href);
        setCommandOpen(false);
      },
    }));

    const studentItems: PaletteItem[] = students.map((s) => ({
      id: `student-${s.id}`,
      group: "Student Twins",
      title: s.name,
      subtitle: `${s.cohort} · ${s.target_role}`,
      badge: `SRI ${s.readiness_index.toFixed(1)}${s.id === activeStudentId ? " · Active" : ""}`,
      icon: <UserCheck className="h-4 w-4" />,
      run: () => {
        setActiveStudentId(s.id);
        setCommandOpen(false);
      },
    }));

    const actionItems: PaletteItem[] = [
      {
        id: "action-login",
        group: "Quick Actions",
        title: "Sign In / Switch Demo Judge Session",
        subtitle: "Open authentication & 1-click Demo Judge Login (/login)",
        badge: "AUTH",
        icon: <LogIn className="h-4 w-4" />,
        run: () => {
          router.push("/login");
          setCommandOpen(false);
        },
      },
      {
        id: "action-home",
        group: "Quick Actions",
        title: "Open Overview Landing Page",
        subtitle: "Return to Meridian OS hero & interactive mini-simulator (/)",
        badge: "ROUTE",
        icon: <Home className="h-4 w-4" />,
        run: () => {
          router.push("/");
          setCommandOpen(false);
        },
      },
      {
        id: "action-recalc",
        group: "Quick Actions",
        title: "Recalculate ML Stacking Ensemble",
        subtitle: "Re-run telemetry sync & SHAP attribution across active twin",
        badge: "ML",
        icon: <RefreshCw className="h-4 w-4" />,
        run: () => {
          triggerDiagnostic();
          setCommandOpen(false);
        },
      },
      {
        id: "action-health",
        group: "Quick Actions",
        title: "Ping FastAPI Health Telemetry",
        subtitle: "Verify live API latency & ensemble R² status",
        badge: "API",
        icon: <Activity className="h-4 w-4" />,
        run: () => {
          void refreshTelemetry();
          setCommandOpen(false);
        },
      },
      {
        id: "action-export",
        group: "Quick Actions",
        title: "Export Active Student Twin JSON",
        subtitle: `Download structured snapshot for ${activeTwin.name}`,
        badge: "JSON",
        icon: <Download className="h-4 w-4" />,
        run: () => {
          const blob = new Blob([JSON.stringify(activeTwin, null, 2)], {
            type: "application/json",
          });
          const url = URL.createObjectURL(blob);
          const a = document.createElement("a");
          a.href = url;
          a.download = `meridian-twin-${activeTwin.id}.json`;
          a.click();
          URL.revokeObjectURL(url);
          setCommandOpen(false);
        },
      },
    ];

    return [...moduleItems, ...studentItems, ...actionItems];
  }, [activeStudentId, activeTwin, refreshTelemetry, router, setActiveStudentId, setCommandOpen, students, triggerDiagnostic]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items;
    return items.filter(
      (item) =>
        item.title.toLowerCase().includes(q) ||
        item.subtitle.toLowerCase().includes(q) ||
        (item.badge && item.badge.toLowerCase().includes(q)) ||
        item.group.toLowerCase().includes(q)
    );
  }, [items, query]);

  useEffect(() => {
    setSelectedIndex(0);
  }, [query, isCommandOpen]);

  useEffect(() => {
    if (isCommandOpen) {
      setQuery("");
      setTimeout(() => inputRef.current?.focus(), 10);
    }
  }, [isCommandOpen]);

  useEffect(() => {
    if (!isCommandOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        setCommandOpen(false);
      } else if (e.key === "ArrowDown") {
        e.preventDefault();
        setSelectedIndex((prev) => (filtered.length ? (prev + 1) % filtered.length : 0));
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        setSelectedIndex((prev) =>
          filtered.length ? (prev - 1 + filtered.length) % filtered.length : 0
        );
      } else if (e.key === "Enter" && filtered[selectedIndex]) {
        e.preventDefault();
        filtered[selectedIndex].run();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [filtered, isCommandOpen, selectedIndex, setCommandOpen]);

  if (!isCommandOpen) return null;

  const groups: Array<"Modules" | "Student Twins" | "Quick Actions"> = [
    "Modules",
    "Student Twins",
    "Quick Actions",
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-ink/25 pt-[12vh] px-4 backdrop-blur-[1px]"
      onClick={() => setCommandOpen(false)}
      role="dialog"
      aria-modal="true"
      aria-label="Global Command Palette"
    >
      <div
        className="w-full max-w-2xl overflow-hidden rounded-panel border border-hairline bg-surface shadow-lg"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 border-b border-hairline px-4 py-3">
          <Search className="h-4 w-4 text-muted" />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Jump to module (/dashboard, /performance, /resume...), switch twin, or run action..."
            className="w-full bg-transparent text-sm text-ink placeholder:text-muted focus:outline-none"
          />
          <button
            onClick={() => setCommandOpen(false)}
            className="rounded border border-hairline px-1.5 py-0.5 font-mono text-[11px] text-muted hover:text-ink"
            aria-label="Close command palette"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="max-h-[420px] overflow-y-auto py-2">
          {filtered.length === 0 ? (
            <div className="px-4 py-8 text-center text-sm text-muted">
              No matching modules, twins, or actions for &ldquo;{query}&rdquo;.
            </div>
          ) : (
            groups.map((groupName) => {
              const groupItems = filtered.filter((item) => item.group === groupName);
              if (groupItems.length === 0) return null;

              return (
                <div key={groupName} className="mb-2 last:mb-0">
                  <div className="px-4 py-1.5 font-mono text-[10px] font-medium uppercase tracking-wider text-muted">
                    {groupName}
                  </div>
                  {groupItems.map((item) => {
                    const globalIdx = filtered.findIndex((f) => f.id === item.id);
                    const isSelected = globalIdx === selectedIndex;

                    return (
                      <button
                        key={item.id}
                        type="button"
                        onMouseEnter={() => setSelectedIndex(globalIdx)}
                        onClick={() => item.run()}
                        className={`flex w-full items-center justify-between px-4 py-2 text-left transition-colors ${
                          isSelected ? "bg-canvas text-ink" : "text-ink/90 hover:bg-canvas/70"
                        }`}
                      >
                        <div className="flex min-w-0 items-center gap-3">
                          <span
                            className={`flex h-7 w-7 shrink-0 items-center justify-center rounded border ${
                              isSelected
                                ? "border-emerald/40 bg-emerald-50 text-emerald"
                                : "border-hairline bg-surface text-muted"
                            }`}
                          >
                            {item.icon}
                          </span>
                          <div className="min-w-0">
                            <div className="truncate text-[13px] font-medium text-ink">
                              {item.title}
                            </div>
                            <div className="truncate text-[11px] text-muted">
                              {item.subtitle}
                            </div>
                          </div>
                        </div>
                        <div className="ml-3 flex shrink-0 items-center gap-2">
                          {item.badge && (
                            <span className="rounded border border-hairline bg-surface px-1.5 py-0.5 font-mono text-[10px] tabular-nums text-muted">
                              {item.badge}
                            </span>
                          )}
                          {isSelected && <ArrowUpRight className="h-3.5 w-3.5 text-emerald" />}
                        </div>
                      </button>
                    );
                  })}
                </div>
              );
            })
          )}
        </div>

        <div className="flex items-center justify-between border-t border-hairline bg-canvas px-4 py-2 text-[11px] text-muted">
          <div className="flex items-center gap-3">
            <span className="flex items-center gap-1">
              <kbd className="rounded border border-hairline bg-surface px-1 font-mono text-[10px]">↑↓</kbd>
              Navigate
            </span>
            <span className="flex items-center gap-1">
              <kbd className="rounded border border-hairline bg-surface px-1 font-mono text-[10px]">↵</kbd>
              Execute
            </span>
            <span className="flex items-center gap-1">
              <kbd className="rounded border border-hairline bg-surface px-1 font-mono text-[10px]">Esc</kbd>
              Close
            </span>
          </div>
          <span className="flex items-center gap-1 font-mono text-[10px]">
            <Command className="h-3 w-3" />K · 8 Views Indexed
          </span>
        </div>
      </div>
    </div>
  );
}
