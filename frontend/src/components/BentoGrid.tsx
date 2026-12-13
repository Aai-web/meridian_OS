"use client";

import React from "react";
import Link from "next/link";
import {
  Activity,
  ArrowUpRight,
  Compass,
  FileSearch,
  GraduationCap,
  MessageSquareCode,
  Users,
} from "lucide-react";
import { FALLBACK_SUMMARIES, FALLBACK_TWINS } from "@/lib/data";

export function BentoGrid() {
  const twin = FALLBACK_TWINS["arjun-mehta"];

  return (
    <section className="mx-auto max-w-7xl px-4 py-12 lg:px-8">
      <div className="mb-6 flex flex-col justify-between gap-2 border-b border-hairline pb-4 sm:flex-row sm:items-end">
        <div>
          <div className="font-mono text-[11px] uppercase tracking-wider text-emerald">
            Platform Modules · 01 — 07
          </div>
          <h2 className="mt-1 text-2xl font-semibold tracking-tight text-ink">
            Seven synchronized engines on one Student Digital Twin
          </h2>
        </div>
        <p className="max-w-md text-xs leading-relaxed text-muted">
          Every module reads and writes to the same structured student schema. Inspect live module
          micro-previews below or jump directly via <kbd className="rounded border border-hairline bg-surface px-1 font-mono text-[10px] text-ink">⌘K</kbd>.
        </p>
      </div>

      {/* Asymmetric Swiss Bento Grid */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-6">
        {/* Card 1 (Wide 3 cols): Academic Performance Engine */}
        <Link
          href="/performance"
          className="instrument-card group md:col-span-3 p-5 transition-colors hover:border-ink/30"
        >
          <div className="flex items-start justify-between">
            <div className="flex items-center gap-2">
              <Activity className="h-4 w-4 text-emerald" />
              <span className="font-mono text-[11px] uppercase tracking-wider text-muted">
                MOD-02 · Academic Engine
              </span>
            </div>
            <ArrowUpRight className="h-4 w-4 text-muted transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-ink" />
          </div>

          <h3 className="mt-2.5 text-base font-semibold text-ink">
            Stacking Ensemble GPA Forecasting & SHAP
          </h3>
          <p className="mt-1 text-xs text-muted">
            Calibrated predictions across XGBoost, LightGBM, and CatBoost with per-feature attribution.
          </p>

          {/* Micro-Preview: Term Trajectory + SHAP */}
          <div className="mt-4 rounded-pill border border-hairline bg-canvas p-3">
            <div className="flex items-center justify-between text-[11px]">
              <span className="font-mono text-muted">CONFIDENCE R² 0.986</span>
              <span className="font-mono font-semibold tabular-nums text-emerald">
                PREDICTED {twin.academic_health.predicted_gpa.toFixed(2)} (+0.05)
              </span>
            </div>
            <div className="mt-3 grid grid-cols-8 gap-1.5 items-end h-16">
              {twin.academic_health.trajectory.map((pt) => {
                const heightPct = Math.round(((pt.predicted_gpa - 7.0) / 3.0) * 100);
                return (
                  <div key={pt.term} className="flex flex-col items-center gap-1">
                    <div className="w-full rounded-sm bg-hairline h-11 flex items-end overflow-hidden">
                      <div
                        className={`w-full ${
                          pt.actual_gpa === null ? "bg-emerald/60 border-t-2 border-emerald" : "bg-emerald"
                        }`}
                        style={{ height: `${Math.max(20, Math.min(100, heightPct))}%` }}
                      />
                    </div>
                    <span className="font-mono text-[9px] text-muted truncate max-w-full">
                      {pt.term.replace("Sem ", "S").replace(" (Est)", "*")}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </Link>

        {/* Card 2 (Wide 3 cols): Student Cohort & Risk Index */}
        <Link
          href="/students"
          className="instrument-card group md:col-span-3 p-5 transition-colors hover:border-ink/30"
        >
          <div className="flex items-start justify-between">
            <div className="flex items-center gap-2">
              <Users className="h-4 w-4 text-emerald" />
              <span className="font-mono text-[11px] uppercase tracking-wider text-muted">
                MOD-03 · Cohort Triage
              </span>
            </div>
            <ArrowUpRight className="h-4 w-4 text-muted transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-ink" />
          </div>

          <h3 className="mt-2.5 text-base font-semibold text-ink">
            Early-Warning Risk Matrix & Advisor Queue
          </h3>
          <p className="mt-1 text-xs text-muted">
            Deterministic readiness thresholds isolate attendance drops and skill bottlenecks before finals.
          </p>

          {/* Micro-Preview: Cohort Table */}
          <div className="mt-4 overflow-hidden rounded-pill border border-hairline bg-canvas">
            <div className="grid grid-cols-12 border-b border-hairline px-3 py-1.5 font-mono text-[10px] uppercase text-muted">
              <span className="col-span-5">Student</span>
              <span className="col-span-4">Target Role</span>
              <span className="col-span-3 text-right">Readiness</span>
            </div>
            {FALLBACK_SUMMARIES.map((s) => (
              <div
                key={s.id}
                className="grid grid-cols-12 items-center border-b border-hairline last:border-b-0 bg-surface px-3 py-1.5 text-xs"
              >
                <span className="col-span-5 font-medium text-ink truncate">{s.name}</span>
                <span className="col-span-4 text-[11px] text-muted truncate">{s.target_role}</span>
                <span
                  className={`col-span-3 text-right font-mono text-[11px] font-semibold tabular-nums ${
                    s.risk_status === "nominal" ? "text-emerald" : "text-amber-700"
                  }`}
                >
                  {s.readiness_index.toFixed(1)}
                </span>
              </div>
            ))}
          </div>
        </Link>

        {/* Card 3 (2 cols): ATS & Resume Intelligence */}
        <Link
          href="/resume"
          className="instrument-card group md:col-span-2 p-5 transition-colors hover:border-ink/30"
        >
          <div className="flex items-start justify-between">
            <div className="flex items-center gap-2">
              <FileSearch className="h-4 w-4 text-emerald" />
              <span className="font-mono text-[11px] uppercase tracking-wider text-muted">
                MOD-04 · ATS Audit
              </span>
            </div>
            <ArrowUpRight className="h-4 w-4 text-muted group-hover:text-ink" />
          </div>
          <h3 className="mt-2.5 text-base font-semibold text-ink">Resume & Keyword Delta</h3>
          <p className="mt-1 text-xs text-muted">
            Deterministic structural parse and missing role-keyword diagnostics.
          </p>

          <div className="mt-4 rounded-pill border border-hairline bg-canvas p-3 space-y-2.5">
            <div className="flex items-baseline justify-between">
              <span className="font-mono text-2xl font-semibold tabular-nums text-ink">
                {twin.ats_profile.score}
                <span className="text-xs font-normal text-muted">/100</span>
              </span>
              <span className="font-mono text-[11px] tabular-nums text-emerald">
                {twin.ats_profile.keywords_matched}/{twin.ats_profile.keywords_total} keywords
              </span>
            </div>
            <div className="flex flex-wrap gap-1">
              {twin.ats_profile.missing_critical.map((kw) => (
                <span
                  key={kw}
                  className="rounded border border-amber/30 bg-amber-50 px-1.5 py-0.5 font-mono text-[10px] text-amber-700"
                >
                  + {kw}
                </span>
              ))}
            </div>
          </div>
        </Link>

        {/* Card 4 (2 cols): Skill Graph & Roadmap */}
        <Link
          href="/roadmap"
          className="instrument-card group md:col-span-2 p-5 transition-colors hover:border-ink/30"
        >
          <div className="flex items-start justify-between">
            <div className="flex items-center gap-2">
              <Compass className="h-4 w-4 text-emerald" />
              <span className="font-mono text-[11px] uppercase tracking-wider text-muted">
                MOD-05 · Skill DAG
              </span>
            </div>
            <ArrowUpRight className="h-4 w-4 text-muted group-hover:text-ink" />
          </div>
          <h3 className="mt-2.5 text-base font-semibold text-ink">Skill Graph & Roadmap</h3>
          <p className="mt-1 text-xs text-muted">
            Verified node mastery across technical domains and critical bottlenecks.
          </p>

          <div className="mt-4 rounded-pill border border-hairline bg-canvas p-3 space-y-2">
            {twin.skill_graph.domains.slice(0, 3).map((d) => (
              <div key={d.domain}>
                <div className="flex justify-between text-[11px]">
                  <span className="truncate text-ink">{d.domain}</span>
                  <span className="font-mono tabular-nums text-muted">{d.mastery_pct}%</span>
                </div>
                <div className="mt-1 h-1.5 w-full rounded-full bg-hairline overflow-hidden">
                  <div className="h-full bg-emerald" style={{ width: `${d.mastery_pct}%` }} />
                </div>
              </div>
            ))}
          </div>
        </Link>

        {/* Card 5 (2 cols): Interview & Admissions */}
        <Link
          href="/interview"
          className="instrument-card group md:col-span-2 p-5 transition-colors hover:border-ink/30"
        >
          <div className="flex items-start justify-between">
            <div className="flex items-center gap-2">
              <MessageSquareCode className="h-4 w-4 text-emerald" />
              <span className="font-mono text-[11px] uppercase tracking-wider text-muted">
                MOD-06 / 07 · Readiness
              </span>
            </div>
            <ArrowUpRight className="h-4 w-4 text-muted group-hover:text-ink" />
          </div>
          <h3 className="mt-2.5 text-base font-semibold text-ink">Interview & Admissions</h3>
          <p className="mt-1 text-xs text-muted">
            Multi-axis technical rubric tracking and calibrated offer probabilities.
          </p>

          <div className="mt-4 grid grid-cols-2 gap-2">
            <div className="rounded-pill border border-hairline bg-canvas p-2.5">
              <div className="flex items-center gap-1 font-mono text-[10px] text-muted">
                <MessageSquareCode className="h-3 w-3 text-emerald" />
                INTERVIEW
              </div>
              <div className="mt-1 font-mono text-xl font-semibold tabular-nums text-ink">
                {twin.interview_readiness.pass_probability_pct}%
              </div>
              <div className="text-[10px] text-muted">Pass prob.</div>
            </div>
            <div className="rounded-pill border border-hairline bg-canvas p-2.5">
              <div className="flex items-center gap-1 font-mono text-[10px] text-muted">
                <GraduationCap className="h-3 w-3 text-emerald" />
                ADMISSIONS
              </div>
              <div className="mt-1 font-mono text-xl font-semibold tabular-nums text-ink">
                {twin.admit_probability_pct}%
              </div>
              <div className="text-[10px] text-muted">Tier-1 target</div>
            </div>
          </div>
        </Link>
      </div>
    </section>
  );
}
