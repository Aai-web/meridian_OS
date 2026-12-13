"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  CheckCircle2,
  Circle,
  Clock,
  Compass,
  GitBranch,
  RefreshCw,
} from "lucide-react";
import { fetchRoadmap, generateRoadmap, toggleRoadmapItem } from "@/lib/api";
import { buildDefaultRoadmap } from "@/lib/data";
import { useMeridian } from "@/context/MeridianContext";
import { RoadmapResponse } from "@/types/meridian";

const WEEK_TITLES: Record<number, string> = {
  1: "Week 1 · Foundations & Core Prerequisites",
  2: "Week 2 · Core Technical Mechanisms",
  3: "Week 3 · Production Serving & Optimization",
  4: "Week 4 · System Integration & Capstone Proof",
};

export function RoadmapTimelineView() {
  const { activeStudentId, activeTwin, refreshTelemetry, setActiveStudentId } = useMeridian();
  const [roadmap, setRoadmap] = useState<RoadmapResponse>(() =>
    buildDefaultRoadmap(activeStudentId, activeTwin.target_role)
  );
  const [regenerating, setRegenerating] = useState<boolean>(false);
  const [togglingId, setTogglingId] = useState<number | null>(null);
  const [customSkillsInput, setCustomSkillsInput] = useState<string>(
    "CUDA, Triton Kernels, vLLM Serving, ONNX"
  );

  const loadRoadmap = useCallback(async () => {
    const res = await fetchRoadmap(activeStudentId);
    if (res.data && res.data.items.length > 0) {
      setRoadmap(res.data);
    } else {
      setRoadmap(buildDefaultRoadmap(activeStudentId, activeTwin.target_role));
    }
  }, [activeStudentId, activeTwin.target_role]);

  useEffect(() => {
    void loadRoadmap();
  }, [loadRoadmap]);

  const handleToggle = async (itemId: number) => {
    setTogglingId(itemId);
    try {
      const updated = await toggleRoadmapItem(itemId);
      setRoadmap((prev) => ({
        ...prev,
        items: prev.items.map((it) => (it.id === itemId ? updated.item : it)),
        completed_items: updated.completed_items,
        total_items: updated.total_items,
        completed_hours: updated.completed_hours,
        total_hours: updated.total_hours,
        completion_pct: updated.completion_pct,
        readiness_index: updated.readiness_index,
      }));
      await refreshTelemetry();
      await setActiveStudentId(activeStudentId);
    } catch {
      // Local optimistic toggle fallback if offline or default preview item
      setRoadmap((prev) => {
        const nextItems = prev.items.map((it) =>
          it.id === itemId ? { ...it, completed: !it.completed } : it
        );
        const completedItems = nextItems.filter((i) => i.completed).length;
        const completedHours = Number(
          nextItems
            .filter((i) => i.completed)
            .reduce((acc, i) => acc + i.estimated_hours, 0)
            .toFixed(1)
        );
        const completionPct = Number(((completedItems / nextItems.length) * 100).toFixed(1));
        return {
          ...prev,
          items: nextItems,
          completed_items: completedItems,
          completed_hours: completedHours,
          completion_pct: completionPct,
        };
      });
    } finally {
      setTogglingId(null);
    }
  };

  const handleRegenerate = async () => {
    setRegenerating(true);
    try {
      const missingSkills = customSkillsInput
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);
      const res = await generateRoadmap({
        student_slug: activeStudentId,
        target_role: activeTwin.target_role,
        missing_skills: missingSkills,
        weak_academic_metrics: {
          attendance_pct: activeTwin.academic_health.attendance_pct,
          weekly_study_hours: activeTwin.academic_health.study_hours_week,
        },
      });
      setRoadmap(res);
      await refreshTelemetry();
    } finally {
      setRegenerating(false);
    }
  };

  const weeks = useMemo(() => {
    return [1, 2, 3, 4].map((wk) => ({
      week: wk,
      label: WEEK_TITLES[wk],
      items: roadmap.items.filter((i) => i.week === wk),
    }));
  }, [roadmap]);

  const remainingHours = Math.max(
    0,
    Number((roadmap.total_hours - roadmap.completed_hours).toFixed(1))
  );

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 border-b border-hairline pb-5 md:flex-row md:items-end">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-[11px] uppercase tracking-wider text-muted">
              MOD-05 · STUDY PLAN &amp; SKILL ROADMAP
            </span>
            <span className="rounded border border-emerald/30 bg-emerald-50 px-2 py-0.5 font-mono text-[10px] font-medium text-emerald">
              {roadmap.target_role}
            </span>
          </div>
          <h1 className="mt-1.5 text-2xl font-semibold tracking-tight text-ink">
            4-Week Personalized Study Plan
          </h1>
          <p className="mt-0.5 text-xs text-muted">
            Prerequisites are ordered before applied projects. Checking off milestones updates your Readiness Score live.
          </p>
        </div>

        <Link
          href="/resume"
          className="inline-flex items-center gap-1.5 rounded-pill border border-hairline bg-surface px-3 py-1.5 text-xs font-medium text-ink hover:border-ink/40 whitespace-nowrap"
        >
          Analyze Resume Gaps
          <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>

      {/* Live Progress & Time-to-Complete Strip */}
      <section className="instrument-card p-5 space-y-4">
        <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
          <div>
            <div className="text-[11px] text-muted">Plan Completion</div>
            <div className="mt-1 font-mono text-2xl font-semibold tabular-nums text-ink">
              {roadmap.completion_pct.toFixed(0)}%
            </div>
            <div className="font-mono text-[10px] tabular-nums text-muted">
              {roadmap.completed_items} / {roadmap.total_items} milestones
            </div>
          </div>

          <div>
            <div className="text-[11px] text-muted">Remaining Study Time</div>
            <div className="mt-1 flex items-baseline gap-1 font-mono text-2xl font-semibold tabular-nums text-ink">
              {remainingHours.toFixed(1)}
              <span className="text-xs font-normal text-muted">hrs</span>
            </div>
            <div className="font-mono text-[10px] tabular-nums text-muted">
              {roadmap.completed_hours.toFixed(1)} / {roadmap.total_hours.toFixed(1)} hrs done
            </div>
          </div>

          <div>
            <div className="text-[11px] text-muted">Weekly Pace Needed</div>
            <div className="mt-1 font-mono text-2xl font-semibold tabular-nums text-ink">
              {(remainingHours / 4).toFixed(1)}h
            </div>
            <div className="font-mono text-[10px] text-muted">per week over 4 weeks</div>
          </div>

          <div>
            <div className="text-[11px] text-muted">Readiness Score</div>
            <div className="mt-1 font-mono text-2xl font-semibold tabular-nums text-emerald">
              {roadmap.readiness_index.toFixed(1)}
            </div>
            <div className="font-mono text-[10px] text-muted">Synced on check-off</div>
          </div>
        </div>

        {/* Progress Bar */}
        <div className="h-2.5 w-full rounded-full bg-canvas overflow-hidden border border-hairline">
          <div
            className="h-full bg-emerald transition-all duration-300"
            style={{ width: `${roadmap.completion_pct}%` }}
          />
        </div>

        {/* Custom Skill Generator Bar */}
        <div className="flex flex-col gap-2 border-t border-hairline pt-4 sm:flex-row sm:items-center">
          <input
            value={customSkillsInput}
            onChange={(e) => setCustomSkillsInput(e.target.value)}
            placeholder="Comma-separated skills to learn (e.g. CUDA, Triton, vLLM, ONNX)"
            className="h-9 flex-1 rounded-pill border border-hairline bg-canvas px-3 font-mono text-xs text-ink focus:border-emerald focus:outline-none"
          />
          <button
            type="button"
            onClick={() => void handleRegenerate()}
            disabled={regenerating}
            className="inline-flex h-9 items-center justify-center gap-1.5 rounded-pill bg-ink px-4 text-xs font-medium text-surface hover:bg-ink/90 disabled:opacity-60 whitespace-nowrap shrink-0"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${regenerating ? "animate-spin" : ""}`} />
            {regenerating ? "Generating..." : "Rebuild Study Plan"}
          </button>
        </div>
      </section>

      {/* Interactive 4-Week Dependency Timeline */}
      <div className="space-y-6">
        {weeks.map((wk) => {
          if (wk.items.length === 0) return null;
          return (
            <section key={wk.week} className="space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Compass className="h-4 w-4 text-emerald" />
                  <h2 className="text-sm font-semibold text-ink">{wk.label}</h2>
                </div>
                <span className="font-mono text-[11px] tabular-nums text-muted">
                  {wk.items.filter((i) => i.completed).length}/{wk.items.length} done
                </span>
              </div>

              <div className="space-y-3 border-l-2 border-hairline pl-5 ml-2">
                {wk.items.map((item) => {
                  const priorityCls =
                    item.priority === "High"
                      ? "border-amber/30 bg-amber-50 text-amber-700"
                      : "border-hairline bg-canvas text-muted";

                  return (
                    <div
                      key={item.id}
                      className={`instrument-card p-4 transition-colors ${
                        item.completed ? "bg-canvas/70" : "bg-surface"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-4">
                        <button
                          type="button"
                          disabled={togglingId === item.id}
                          onClick={() => void handleToggle(item.id)}
                          className="flex items-start gap-3 text-left group"
                        >
                          <span className="mt-0.5 shrink-0">
                            {item.completed ? (
                              <CheckCircle2 className="h-5 w-5 text-emerald" />
                            ) : (
                              <Circle className="h-5 w-5 text-muted group-hover:text-emerald" />
                            )}
                          </span>
                          <div>
                            <div
                              className={`text-sm font-semibold ${
                                item.completed ? "line-through text-muted" : "text-ink"
                              }`}
                            >
                              {item.title}
                            </div>
                            <p className="mt-1 text-xs leading-relaxed text-muted">
                              {item.description}
                            </p>
                          </div>
                        </button>

                        <div className="flex shrink-0 flex-col items-end gap-1.5">
                          <span
                            className={`rounded border px-2 py-0.5 font-mono text-[10px] font-semibold ${priorityCls}`}
                          >
                            {item.priority}
                          </span>
                          <span className="inline-flex items-center gap-1 font-mono text-[11px] tabular-nums text-muted">
                            <Clock className="h-3 w-3" />
                            {item.estimated_hours.toFixed(1)}h
                          </span>
                        </div>
                      </div>

                      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-hairline pt-2.5 pl-8">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="inline-flex items-center gap-1 font-mono text-[10px] text-muted">
                            <GitBranch className="h-3 w-3 text-emerald" />
                            Prerequisites:
                          </span>
                          {item.dependencies.map((dep) => (
                            <span
                              key={dep}
                              className="rounded border border-hairline bg-canvas px-1.5 py-0.5 font-mono text-[10px] text-ink"
                            >
                              {dep}
                            </span>
                          ))}
                        </div>

                        <div className="flex flex-wrap gap-1">
                          {item.resource_keywords.map((kw) => (
                            <span
                              key={kw}
                              className="rounded border border-emerald/20 bg-emerald-50/70 px-1.5 py-0.5 font-mono text-[10px] text-emerald"
                            >
                              {kw}
                            </span>
                          ))}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          );
        })}
      </div>

      {/* Contextual Next Step Guided Bar */}
      <section
        aria-label="Recommended Next Step"
        className="flex flex-col items-start justify-between gap-3 rounded-panel border border-hairline bg-surface px-6 py-4 sm:flex-row sm:items-center"
      >
        <div>
          <div className="font-mono text-[10px] font-semibold uppercase tracking-wider text-muted">
            NEXT STEP IN GUIDED WORKFLOW · STEP 4 OF 4
          </div>
          <p className="mt-0.5 text-xs text-ink">
            {roadmap.completed_items} of {roadmap.total_items} milestones completed — validate applied readiness in a voice mock interview.
          </p>
        </div>
        <Link
          href="/interview"
          className="inline-flex h-9 items-center gap-2 rounded-pill bg-emerald px-4 text-xs font-medium text-surface hover:bg-emerald-800 whitespace-nowrap shrink-0 transition-colors"
        >
          <span>Test Skills in Mock Interview</span>
          <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </section>
    </div>
  );
}
