"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, RotateCcw, SlidersHorizontal } from "lucide-react";
import { runSimulation } from "@/lib/api";
import { computeLocalSimulation } from "@/lib/data";
import { MiniSimInput, MiniSimOutput } from "@/types/meridian";

const DEFAULT_INPUT: MiniSimInput = {
  study_hours_week: 26,
  attendance_pct: 92,
  ats_match_pct: 86,
  mock_interview_score: 82,
  completed_milestones: 16,
};

const AT_RISK_PRESET: MiniSimInput = {
  study_hours_week: 13,
  attendance_pct: 74,
  ats_match_pct: 61,
  mock_interview_score: 58,
  completed_milestones: 8,
};

export function LandingSimulatorCard() {
  const [input, setInput] = useState<MiniSimInput>(DEFAULT_INPUT);
  const [output, setOutput] = useState<MiniSimOutput>(() => computeLocalSimulation(DEFAULT_INPUT));
  const [simSource, setSimSource] = useState<"live" | "local-sim">("local-sim");

  useEffect(() => {
    // Immediate deterministic calculation for zero-jank slider feedback
    setOutput(computeLocalSimulation(input));

    const timer = setTimeout(() => {
      void runSimulation(input).then((res) => {
        setOutput(res.data);
        setSimSource(res.source);
      });
    }, 120);

    return () => clearTimeout(timer);
  }, [input]);

  const tierStyle =
    output.risk_flag === "nominal"
      ? "border-emerald/30 bg-emerald-50 text-emerald"
      : output.risk_flag === "watch"
      ? "border-amber/30 bg-amber-50 text-amber-700"
      : "border-crimson/30 bg-crimson-50 text-crimson-700";

  return (
    <div className="instrument-card overflow-hidden">
      {/* Header Strip */}
      <div className="flex items-center justify-between border-b border-hairline bg-canvas px-4 py-2.5">
        <div className="flex items-center gap-2">
          <SlidersHorizontal className="h-3.5 w-3.5 text-emerald" />
          <span className="font-mono text-[11px] font-medium uppercase tracking-wider text-ink">
            Readiness Mini-Simulator
          </span>
        </div>
        <div className="flex items-center gap-2 font-mono text-[10px] tabular-nums text-muted">
          <span>{simSource === "live" ? "FastAPI" : "Local Model"}</span>
          <span>·</span>
          <span className="text-ink">{output.inference_ms.toFixed(1)}ms</span>
        </div>
      </div>

      <div className="p-5 space-y-5">
        {/* Top Metrics Row */}
        <div className="grid grid-cols-2 gap-3">
          <div className="rounded-pill border border-hairline bg-canvas p-3">
            <div className="text-[11px] font-medium text-muted">Readiness Index</div>
            <div className="mt-1 flex items-baseline gap-2">
              <span className="font-mono text-3xl font-semibold tracking-tight tabular-nums text-ink">
                {output.readiness_index.toFixed(1)}
              </span>
              <span className="font-mono text-xs text-muted">/ 100</span>
            </div>
            <div className={`mt-2 inline-flex rounded border px-2 py-0.5 font-mono text-[10px] font-medium ${tierStyle}`}>
              {output.tier}
            </div>
          </div>

          <div className="rounded-pill border border-hairline bg-canvas p-3">
            <div className="text-[11px] font-medium text-muted">Projected CGPA (/10)</div>
            <div className="mt-1 flex items-baseline gap-2">
              <span className="font-mono text-3xl font-semibold tracking-tight tabular-nums text-ink">
                {output.predicted_gpa.toFixed(2)}
              </span>
              <span className="font-mono text-xs text-muted">/ 10.00</span>
            </div>
            <div className="mt-2 font-mono text-[10px] tabular-nums text-muted">
              95% CI [{output.gpa_ci_low.toFixed(2)}, {output.gpa_ci_high.toFixed(2)}]
            </div>
          </div>
        </div>

        {/* Interactive Parameter Sliders */}
        <div className="space-y-3">
          <div>
            <div className="mb-1 flex items-center justify-between text-xs">
              <span className="font-medium text-ink">Weekly Focused Study</span>
              <span className="font-mono tabular-nums text-ink">{input.study_hours_week} hrs</span>
            </div>
            <input
              type="range"
              min={6}
              max={42}
              step={1}
              value={input.study_hours_week}
              onChange={(e) =>
                setInput((prev) => ({ ...prev, study_hours_week: Number(e.target.value) }))
              }
              className="meridian-slider"
              aria-label="Weekly Focused Study Hours"
            />
          </div>

          <div>
            <div className="mb-1 flex items-center justify-between text-xs">
              <span className="font-medium text-ink">Attendance Consistency</span>
              <span className="font-mono tabular-nums text-ink">{input.attendance_pct}%</span>
            </div>
            <input
              type="range"
              min={55}
              max={100}
              step={1}
              value={input.attendance_pct}
              onChange={(e) =>
                setInput((prev) => ({ ...prev, attendance_pct: Number(e.target.value) }))
              }
              className="meridian-slider"
              aria-label="Attendance Consistency Percentage"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <div className="mb-1 flex items-center justify-between text-xs">
                <span className="font-medium text-ink">ATS Match</span>
                <span className="font-mono tabular-nums text-ink">{input.ats_match_pct}%</span>
              </div>
              <input
                type="range"
                min={35}
                max={100}
                step={1}
                value={input.ats_match_pct}
                onChange={(e) =>
                  setInput((prev) => ({ ...prev, ats_match_pct: Number(e.target.value) }))
                }
                className="meridian-slider"
                aria-label="ATS Match Percentage"
              />
            </div>

            <div>
              <div className="mb-1 flex items-center justify-between text-xs">
                <span className="font-medium text-ink">Interview Rubric</span>
                <span className="font-mono tabular-nums text-ink">{input.mock_interview_score}</span>
              </div>
              <input
                type="range"
                min={35}
                max={100}
                step={1}
                value={input.mock_interview_score}
                onChange={(e) =>
                  setInput((prev) => ({ ...prev, mock_interview_score: Number(e.target.value) }))
                }
                className="meridian-slider"
                aria-label="Mock Interview Score"
              />
            </div>
          </div>
        </div>

        {/* SHAP Feature Attribution */}
        <div className="border-t border-hairline pt-3.5">
          <div className="mb-2 flex items-center justify-between">
            <span className="font-mono text-[10px] font-medium uppercase tracking-wider text-muted">
              SHAP Driver Attribution
            </span>
            <span className="font-mono text-[10px] text-muted">Δ vs Cohort Baseline</span>
          </div>
          <div className="space-y-1.5">
            {output.shap_drivers.map((driver) => {
              const isPos = driver.direction === "positive";
              const barWidth = Math.min(100, Math.max(8, Math.abs(driver.impact) * 420));
              return (
                <div key={driver.feature} className="flex items-center justify-between gap-2 text-xs">
                  <span className="w-40 truncate text-ink/90">{driver.feature}</span>
                  <div className="flex-1 h-1.5 rounded-full bg-canvas overflow-hidden">
                    <div
                      className={`h-full rounded-full ${isPos ? "bg-emerald" : "bg-crimson"}`}
                      style={{ width: `${barWidth}%` }}
                    />
                  </div>
                  <span
                    className={`w-14 text-right font-mono text-[11px] tabular-nums ${
                      isPos ? "text-emerald" : "text-crimson"
                    }`}
                  >
                    {isPos ? "+" : ""}
                    {driver.impact.toFixed(3)}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Footer Controls */}
        <div className="flex items-center justify-between border-t border-hairline pt-3">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setInput(DEFAULT_INPUT)}
              className="inline-flex items-center gap-1 rounded-pill border border-hairline bg-canvas px-2 py-1 text-[11px] font-medium text-ink hover:border-muted/60"
            >
              <RotateCcw className="h-3 w-3 text-muted" />
              Nominal
            </button>
            <button
              type="button"
              onClick={() => setInput(AT_RISK_PRESET)}
              className="rounded-pill border border-hairline bg-canvas px-2 py-1 text-[11px] font-medium text-amber-700 hover:border-amber/50"
            >
              At-Risk Case
            </button>
          </div>
          <Link
            href="/dashboard"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald hover:underline"
          >
            Open Digital Twin
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>
    </div>
  );
}
