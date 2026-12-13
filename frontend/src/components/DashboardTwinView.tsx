"use client";

import React from "react";
import Link from "next/link";
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  ArrowUpRight,
  CheckCircle2,
  Compass,
  FileSearch,
  MessageSquareCode,
  Printer,
  RefreshCw,
} from "lucide-react";
import {
  Bar,
  CartesianGrid,
  ComposedChart,
  Line,
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { useMeridian } from "@/context/MeridianContext";

export function DashboardTwinView() {
  const {
    activeTwin,
    students,
    activeStudentId,
    setActiveStudentId,
    triggerDiagnostic,
    userProfile,
    userRules,
  } = useMeridian();

  const riskBadge =
    activeTwin.academic_health.risk_status === "nominal"
      ? {
          label: "Nominal · On Target",
          cls: "border-emerald/30 bg-emerald-50 text-emerald",
          icon: <CheckCircle2 className="h-3.5 w-3.5" />,
        }
      : activeTwin.academic_health.risk_status === "watch"
      ? {
          label: "Watch · Intervention Suggested",
          cls: "border-amber/30 bg-amber-50 text-amber-700",
          icon: <AlertTriangle className="h-3.5 w-3.5" />,
        }
      : {
          label: "At Risk · Action Required",
          cls: "border-crimson/30 bg-crimson-50 text-crimson-700",
          icon: <AlertTriangle className="h-3.5 w-3.5" />,
        };

  return (
    <>
      {/* Dedicated Print-to-PDF Executive Summary Report */}
      <article
        aria-label="Printable Student Digital Twin Summary Report"
        className="hidden print:block space-y-5 text-ink"
      >
        <div className="flex items-start justify-between border-b-2 border-ink pb-4">
          <div>
            <div className="font-mono text-[10px] uppercase tracking-widest text-muted">
              MERIDIAN OS · STUDENT DIGITAL TWIN SUMMARY REPORT
            </div>
            <h1 className="mt-1 text-2xl font-bold tracking-tight text-ink">
              {activeTwin.name}
            </h1>
            <p className="mt-0.5 text-xs text-muted">
              {activeTwin.cohort} · Sem {activeTwin.current_semester ?? 6} of 8 ·{" "}
              {activeTwin.program} · Target Role: {activeTwin.target_role}
            </p>
          </div>
          <div className="text-right">
            <span
              className={`inline-flex items-center gap-1 rounded border px-2.5 py-1 font-mono text-[11px] font-semibold ${riskBadge.cls}`}
            >
              {riskBadge.label}
            </span>
            <div className="mt-1.5 font-mono text-[10px] text-muted">
              {activeTwin.tier}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-4 gap-3">
          <div className="rounded border border-hairline p-3">
            <div className="font-mono text-[10px] uppercase text-muted">Projected CGPA (/10)</div>
            <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-ink">
              {activeTwin.academic_health.predicted_gpa.toFixed(2)}
            </div>
            <div className="font-mono text-[10px] text-muted">
              Current: {activeTwin.academic_health.current_gpa.toFixed(2)}
            </div>
          </div>
          <div className="rounded border border-hairline p-3">
            <div className="font-mono text-[10px] uppercase text-muted">Readiness Index</div>
            <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-ink">
              {activeTwin.readiness_index.toFixed(1)}
            </div>
            <div className="font-mono text-[10px] text-muted">Scale: 0–100</div>
          </div>
          <div className="rounded border border-hairline p-3">
            <div className="font-mono text-[10px] uppercase text-muted">ATS Score</div>
            <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-ink">
              {activeTwin.ats_profile.score}/100
            </div>
            <div className="font-mono text-[10px] tabular-nums text-muted">
              {activeTwin.ats_profile.keywords_matched}/{activeTwin.ats_profile.keywords_total} keywords
            </div>
          </div>
          <div className="rounded border border-hairline p-3">
            <div className="font-mono text-[10px] uppercase text-muted">Roadmap Progress</div>
            <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-emerald">
              {activeTwin.skill_graph.overall_pct}%
            </div>
            <div className="font-mono text-[10px] tabular-nums text-muted">
              {activeTwin.skill_graph.verified_nodes}/{activeTwin.skill_graph.total_nodes} nodes verified
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div className="rounded border border-hairline p-4">
            <h2 className="font-mono text-[11px] font-semibold uppercase tracking-wider text-ink">
              Top Skill Gaps &amp; Next Bottleneck
            </h2>
            <p className="mt-2 text-xs text-muted">
              Next Milestone:{" "}
              <span className="font-semibold text-ink">
                {activeTwin.skill_graph.next_bottleneck}
              </span>
            </p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {activeTwin.ats_profile.missing_critical.map((gap) => (
                <span
                  key={gap}
                  className="rounded border border-amber/40 bg-amber-50 px-2 py-0.5 font-mono text-[10px] text-amber-800"
                >
                  + {gap}
                </span>
              ))}
            </div>
          </div>

          <div className="rounded border border-hairline p-4">
            <h2 className="font-mono text-[11px] font-semibold uppercase tracking-wider text-ink">
              Primary ML Score Drivers (SHAP)
            </h2>
            <div className="mt-2 space-y-1.5 text-xs">
              {activeTwin.academic_health.shap_drivers.map((drv) => (
                <div key={drv.feature} className="flex items-center justify-between font-mono text-[11px]">
                  <span className="text-ink truncate pr-2">{drv.feature}</span>
                  <span className={drv.direction === "positive" ? "text-emerald" : "text-crimson-700"}>
                    {drv.impact >= 0 ? "+" : ""}
                    {drv.impact.toFixed(3)} ({drv.value_label})
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="rounded border border-hairline p-4">
          <h2 className="font-mono text-[11px] font-semibold uppercase tracking-wider text-ink mb-2">
            8-Semester B.Tech CGPA Trajectory (/10)
          </h2>
          <div className="grid grid-cols-8 gap-2 text-center font-mono text-[11px] tabular-nums">
            {activeTwin.academic_health.trajectory.map((pt) => (
              <div key={pt.term} className="rounded border border-hairline p-2">
                <div className="text-[10px] text-muted">{pt.term}</div>
                <div className="mt-1 font-semibold text-ink">
                  {(pt.actual_gpa ?? pt.predicted_gpa).toFixed(2)}
                </div>
                <div className="text-[9px] text-muted">
                  {pt.actual_gpa !== null ? "Actual" : "Proj"}
                </div>
              </div>
            ))}
          </div>
        </div>
      </article>

      <div className="mx-auto max-w-7xl space-y-6 print:hidden">
      {/* Header Row */}
      <div className="flex flex-col justify-between gap-4 border-b border-hairline pb-5 md:flex-row md:items-end">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-[11px] uppercase tracking-wider text-muted">
              MOD-01 · STUDENT DIGITAL TWIN
            </span>
            <span
              className={`inline-flex items-center gap-1 rounded border px-2 py-0.5 font-mono text-[10px] font-medium ${riskBadge.cls}`}
            >
              {riskBadge.icon}
              {riskBadge.label}
            </span>
          </div>
          <h1 className="mt-1.5 text-2xl font-semibold tracking-tight text-ink">
            {activeTwin.name}
          </h1>
          <p className="mt-0.5 text-xs text-muted">
            {activeTwin.cohort} · Sem {activeTwin.current_semester ?? 6} of 8 · {activeTwin.program} · Target Role:{" "}
            <span className="font-medium text-ink">{activeTwin.target_role}</span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Quick Pill Switcher */}
          <div className="inline-flex rounded-pill border border-hairline bg-surface p-0.5">
            {students.map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => void setActiveStudentId(s.id)}
                className={`rounded-[5px] px-2.5 py-1 text-xs font-medium transition-colors ${
                  s.id === activeStudentId
                    ? "bg-ink text-surface"
                    : "text-muted hover:text-ink"
                }`}
              >
                {s.name.split(" ")[0]}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={triggerDiagnostic}
            className="inline-flex items-center gap-1.5 rounded-pill border border-hairline bg-surface px-3 py-1.5 text-xs font-medium text-ink hover:border-ink/40"
          >
            <RefreshCw className="h-3.5 w-3.5 text-emerald" />
            Recalculate
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            aria-label="Export Digital Twin Report as PDF"
            className="inline-flex items-center gap-1.5 rounded-pill border border-hairline bg-surface px-3 py-1.5 text-xs font-medium text-ink hover:border-emerald hover:text-emerald transition-colors"
          >
            <Printer className="h-3.5 w-3.5 text-emerald" />
            Export Report (PDF)
          </button>
          <Link
            href="/settings"
            className="inline-flex items-center gap-1 rounded-pill border border-hairline bg-surface px-3 py-1.5 text-xs font-medium text-ink hover:border-emerald hover:text-emerald"
          >
            Edit Twin &amp; Rules
          </Link>
        </div>
      </div>

      {/* 4-Step Guided Workflow Bar */}
      <section className="instrument-card p-3.5">
        <div className="mb-2.5 flex items-center justify-between px-1">
          <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-muted">
            4-Step Guided Workflow
          </span>
          <span className="text-[11px] text-muted hidden sm:inline">
            Follow in sequence or jump to any tool
          </span>
        </div>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
          {[
            {
              step: "1",
              label: "Predict Score",
              desc: "Simulate GPA & study habits",
              href: "/performance",
            },
            {
              step: "2",
              label: "Analyze Resume",
              desc: "Check ATS score & bullet diffs",
              href: "/resume",
            },
            {
              step: "3",
              label: "Build Roadmap",
              desc: "4-week personalized study plan",
              href: "/roadmap",
            },
            {
              step: "4",
              label: "Mock Interview",
              desc: "Practice Q&A with live radar",
              href: "/interview",
            },
          ].map((item) => (
            <Link
              key={item.step}
              href={item.href}
              className="group flex items-center justify-between rounded-pill border border-hairline bg-canvas px-3 py-2.5 transition-colors hover:border-emerald hover:bg-emerald-50/40"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-emerald/30 bg-surface font-mono text-[11px] font-semibold text-emerald">
                  {item.step}
                </span>
                <div className="min-w-0">
                  <div className="truncate text-xs font-semibold text-ink group-hover:text-emerald">
                    {item.label}
                  </div>
                  <div className="truncate text-[10px] text-muted">{item.desc}</div>
                </div>
              </div>
              <ArrowRight className="h-3.5 w-3.5 shrink-0 text-muted group-hover:text-emerald group-hover:translate-x-0.5 transition-transform" />
            </Link>
          ))}
        </div>
      </section>

      {/* Custom Rules Status Banner when viewing My Twin */}
      {activeStudentId === "my-twin" && userProfile && userProfile.rule_alerts.length > 0 && (
        <div className="rounded-panel border border-amber/40 bg-amber-50 px-4 py-3 text-xs text-amber-800 flex flex-wrap items-center justify-between gap-2">
          <div>
            <span className="font-mono text-[10px] font-semibold uppercase mr-2">
              Custom Threshold Alert:
            </span>
            {userProfile.rule_alerts.join(" · ")}
          </div>
          <Link href="/settings" className="font-mono text-[11px] font-semibold underline">
            Adjust Rules
          </Link>
        </div>
      )}
      {userRules && (
        <div className="flex flex-wrap items-center gap-3 rounded-pill border border-hairline bg-surface px-4 py-2 font-mono text-[11px] text-muted">
          <span className="font-semibold text-ink">ACTIVE LOGIC RULES:</span>
          <span>NOMINAL ≥ {userRules.low_risk_min}%</span>
          <span>·</span>
          <span>AT_RISK &lt; {userRules.at_risk_max}%</span>
          <span>·</span>
          <span>ATT FLOOR {userRules.min_attendance_pct}%</span>
          <span>·</span>
          <span>ATS SPLIT {userRules.ats_deterministic_pct}/{userRules.ats_semantic_pct}%</span>
          <span>·</span>
          <span>GOAL {userRules.target_readiness_goal}%</span>
        </div>
      )}

      {/* Top 4 KPI Summary Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="instrument-card p-6">
          <div className="flex items-center justify-between text-xs text-muted">
            <span>Student Readiness Index</span>
            <span className="font-mono text-[10px] uppercase">COMPOSITE</span>
          </div>
          <div className="mt-2 flex items-baseline justify-between">
            <span className="font-mono text-3xl font-semibold tabular-nums text-ink">
              {activeTwin.readiness_index.toFixed(1)}
            </span>
            <span
              className={`font-mono text-xs font-medium tabular-nums ${
                activeTwin.readiness_delta >= 0 ? "text-emerald" : "text-crimson"
              }`}
            >
              {activeTwin.readiness_delta >= 0 ? "+" : ""}
              {activeTwin.readiness_delta.toFixed(1)} pts
            </span>
          </div>
          <div className="mt-2 text-[11px] text-muted">{activeTwin.tier}</div>
        </div>

        <div className="instrument-card p-6">
          <div className="flex items-center justify-between text-xs text-muted">
            <span>Projected CGPA (/10)</span>
            <span className="font-mono text-[10px] uppercase text-emerald">
              R² {activeTwin.academic_health.r2_confidence.toFixed(3)}
            </span>
          </div>
          <div className="mt-2 flex items-baseline justify-between">
            <span className="font-mono text-3xl font-semibold tabular-nums text-ink">
              {activeTwin.academic_health.predicted_gpa.toFixed(2)}
            </span>
            <span
              className={`font-mono text-xs font-medium tabular-nums ${
                activeTwin.academic_health.gpa_delta >= 0 ? "text-emerald" : "text-crimson"
              }`}
            >
              {activeTwin.academic_health.gpa_delta >= 0 ? "+" : ""}
              {activeTwin.academic_health.gpa_delta.toFixed(2)} vs prior
            </span>
          </div>
          <div className="mt-2 font-mono text-[11px] tabular-nums text-muted">
            Attendance {activeTwin.academic_health.attendance_pct}% ·{" "}
            {activeTwin.academic_health.study_hours_week}h/wk
          </div>
        </div>

        <div className="instrument-card p-6">
          <div className="flex items-center justify-between text-xs text-muted">
            <span>ATS Resume Alignment</span>
            <span className="font-mono text-[10px] uppercase">MOD-04</span>
          </div>
          <div className="mt-2 flex items-baseline justify-between">
            <span className="font-mono text-3xl font-semibold tabular-nums text-ink">
              {activeTwin.ats_profile.score}
              <span className="text-sm font-normal text-muted">/100</span>
            </span>
            <span className="font-mono text-xs tabular-nums text-ink">
              {activeTwin.ats_profile.keywords_matched}/{activeTwin.ats_profile.keywords_total} kw
            </span>
          </div>
          <div className="mt-2 truncate text-[11px] text-muted">
            Missing: {activeTwin.ats_profile.missing_critical.slice(0, 2).join(", ")}
          </div>
        </div>

        <div className="instrument-card p-6">
          <div className="flex items-center justify-between text-xs text-muted">
            <span>Skill & Interview Readiness</span>
            <span className="font-mono text-[10px] uppercase">MOD-05/06</span>
          </div>
          <div className="mt-2 flex items-baseline justify-between">
            <span className="font-mono text-3xl font-semibold tabular-nums text-ink">
              {activeTwin.interview_readiness.overall_score}
              <span className="text-sm font-normal text-muted">/100</span>
            </span>
            <span className="font-mono text-xs font-medium tabular-nums text-emerald">
              {activeTwin.interview_readiness.pass_probability_pct}% pass prob
            </span>
          </div>
          <div className="mt-2 font-mono text-[11px] tabular-nums text-muted">
            Skill DAG {activeTwin.skill_graph.verified_nodes}/{activeTwin.skill_graph.total_nodes}{" "}
            verified · Admit {activeTwin.admit_probability_pct}%
          </div>
        </div>
      </div>

      {/* Primary 4-Quadrant Digital Twin Grid */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Quadrant 1: Academic Health + SHAP Attribution */}
        <section className="instrument-card lg:col-span-7 flex flex-col">
          <div className="flex items-center justify-between border-b border-hairline px-5 py-3.5">
            <div className="flex items-center gap-2">
              <Activity className="h-4 w-4 text-emerald" />
              <h2 className="text-sm font-semibold text-ink">
                Academic Health & Stacking Ensemble Trajectory
              </h2>
            </div>
            <Link
              href="/performance"
              className="inline-flex items-center gap-1 font-mono text-[11px] text-muted hover:text-ink"
            >
              MOD-02
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          <div className="p-5 space-y-5 flex-1">
            {/* Recharts 8-Semester Progression Chart */}
            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart
                  data={activeTwin.academic_health.trajectory}
                  margin={{ top: 8, right: 12, left: -18, bottom: 0 }}
                >
                  <CartesianGrid stroke="#E6E4DF" strokeDasharray="3 3" vertical={false} />
                  <XAxis
                    dataKey="term"
                    interval={0}
                    tick={{ fill: "#6B6A66", fontSize: 10 }}
                    axisLine={{ stroke: "#E6E4DF" }}
                    tickLine={false}
                  />
                  <YAxis
                    domain={[0, 10]}
                    tick={{ fill: "#6B6A66", fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "#FFFFFF",
                      borderColor: "#E6E4DF",
                      borderRadius: "6px",
                      fontSize: "12px",
                    }}
                  />
                  <Bar
                    dataKey="actual_gpa"
                    name="Completed SGPA (/10)"
                    fill="#141413"
                    fillOpacity={0.85}
                    radius={[3, 3, 0, 0]}
                    barSize={22}
                  />
                  <Line
                    type="monotone"
                    dataKey="predicted_gpa"
                    name="ML Projected SGPA (/10)"
                    stroke="#0F766E"
                    strokeWidth={2.5}
                    dot={{ r: 3.5, fill: "#0F766E", strokeWidth: 0 }}
                    activeDot={{ r: 5 }}
                  />
                </ComposedChart>
              </ResponsiveContainer>
            </div>

            {/* SHAP Drivers Table */}
            <div className="border-t border-hairline pt-4">
              <div className="mb-2.5 flex items-center justify-between">
                <span className="font-mono text-[10px] font-medium uppercase tracking-wider text-muted">
                  SHAP Feature Attribution (GPA Impact)
                </span>
                <span className="font-mono text-[10px] text-muted">Observed Input · Δ CGPA</span>
              </div>
              <div className="space-y-2">
                {activeTwin.academic_health.shap_drivers.map((driver) => {
                  const isPos = driver.direction === "positive";
                  const widthPct = Math.min(100, Math.max(10, Math.abs(driver.impact) * 480));
                  return (
                    <div
                      key={driver.feature}
                      className="grid grid-cols-12 items-center gap-2 text-xs"
                    >
                      <span className="col-span-5 truncate font-medium text-ink">
                        {driver.feature}
                      </span>
                      <span className="col-span-2 font-mono text-[11px] tabular-nums text-muted">
                        {driver.value_label}
                      </span>
                      <div className="col-span-3 h-1.5 rounded-full bg-canvas overflow-hidden">
                        <div
                          className={`h-full rounded-full ${isPos ? "bg-emerald" : "bg-crimson"}`}
                          style={{ width: `${widthPct}%` }}
                        />
                      </div>
                      <span
                        className={`col-span-2 text-right font-mono text-[11px] font-medium tabular-nums ${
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
          </div>
        </section>

        {/* Quadrant 2: Interview Readiness Radar Chart */}
        <section className="instrument-card lg:col-span-5 flex flex-col">
          <div className="flex items-center justify-between border-b border-hairline px-5 py-3.5">
            <div className="flex items-center gap-2">
              <MessageSquareCode className="h-4 w-4 text-emerald" />
              <h2 className="text-sm font-semibold text-ink">
                Interview Readiness Radar
              </h2>
            </div>
            <Link
              href="/interview"
              className="inline-flex items-center gap-1 font-mono text-[11px] text-muted hover:text-ink"
            >
              MOD-06
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          <div className="p-5 flex-1 flex flex-col justify-between">
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <RadarChart
                  cx="50%"
                  cy="50%"
                  outerRadius="74%"
                  data={activeTwin.interview_readiness.radar}
                >
                  <PolarGrid stroke="#E6E4DF" />
                  <PolarAngleAxis
                    dataKey="axis"
                    tick={{ fill: "#141413", fontSize: 11 }}
                  />
                  <PolarRadiusAxis
                    angle={30}
                    domain={[0, 100]}
                    tick={{ fill: "#6B6A66", fontSize: 10 }}
                    axisLine={false}
                  />
                  <Radar
                    name="Role Benchmark"
                    dataKey="benchmark"
                    stroke="#6B6A66"
                    strokeDasharray="4 3"
                    fill="#6B6A66"
                    fillOpacity={0.05}
                  />
                  <Radar
                    name={activeTwin.name}
                    dataKey="score"
                    stroke="#0F766E"
                    strokeWidth={2}
                    fill="#0F766E"
                    fillOpacity={0.18}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "#FFFFFF",
                      borderColor: "#E6E4DF",
                      borderRadius: "6px",
                      fontSize: "12px",
                    }}
                  />
                </RadarChart>
              </ResponsiveContainer>
            </div>

            <div className="grid grid-cols-3 gap-2 border-t border-hairline pt-4 text-center">
              <div className="rounded-pill border border-hairline bg-canvas p-2">
                <div className="font-mono text-base font-semibold tabular-nums text-ink">
                  {activeTwin.interview_readiness.overall_score}
                </div>
                <div className="text-[10px] text-muted">Rubric Avg</div>
              </div>
              <div className="rounded-pill border border-hairline bg-canvas p-2">
                <div className="font-mono text-base font-semibold tabular-nums text-emerald">
                  {activeTwin.interview_readiness.pass_probability_pct}%
                </div>
                <div className="text-[10px] text-muted">Pass Prob.</div>
              </div>
              <div className="rounded-pill border border-hairline bg-canvas p-2">
                <div className="font-mono text-base font-semibold tabular-nums text-ink">
                  {activeTwin.interview_readiness.sessions_completed}
                </div>
                <div className="text-[10px] text-muted">Mock Runs</div>
              </div>
            </div>
          </div>
        </section>

        {/* Quadrant 3: ATS Score Breakdown */}
        <section aria-label="ATS Structural and Keyword Audit" className="instrument-card lg:col-span-6 flex flex-col">
          <div className="flex items-center justify-between border-b border-hairline px-6 py-4">
            <div className="flex items-center gap-2">
              <FileSearch className="h-4 w-4 text-emerald" />
              <h2 className="text-sm font-semibold text-ink">
                ATS Structural & Keyword Audit
              </h2>
            </div>
            <Link
              href="/resume"
              className="inline-flex items-center gap-1 font-mono text-[11px] text-muted hover:text-ink"
            >
              MOD-04
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          <div className="p-6 space-y-4">
            <div className="flex items-center justify-between rounded-pill border border-hairline bg-canvas p-3.5">
              <div>
                <div className="text-xs font-medium text-muted">Target Role Calibration</div>
                <div className="mt-0.5 text-sm font-semibold text-ink">
                  {activeTwin.ats_profile.target_role}
                </div>
              </div>
              <div className="text-right">
                <div className="font-mono text-2xl font-semibold tabular-nums text-ink">
                  {activeTwin.ats_profile.score}
                  <span className="text-xs font-normal text-muted">/100</span>
                </div>
                <div className="font-mono text-[11px] tabular-nums text-emerald">
                  {activeTwin.ats_profile.keywords_matched} of{" "}
                  {activeTwin.ats_profile.keywords_total} keywords
                </div>
              </div>
            </div>

            <div className="space-y-2.5">
              {activeTwin.ats_profile.section_scores.map((sec) => (
                <div key={sec.label}>
                  <div className="mb-1 flex items-center justify-between text-xs">
                    <span className="font-medium text-ink">{sec.label}</span>
                    <span className="font-mono tabular-nums text-ink">{sec.score}%</span>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-canvas overflow-hidden">
                    <div
                      className={`h-full rounded-full ${
                        sec.score >= 80
                          ? "bg-emerald"
                          : sec.score >= 65
                          ? "bg-amber"
                          : "bg-crimson"
                      }`}
                      style={{ width: `${sec.score}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>

            <div className="border-t border-hairline pt-3">
              <div className="mb-2 font-mono text-[10px] font-medium uppercase tracking-wider text-muted">
                Missing High-Weight Role Keywords
              </div>
              <div className="flex flex-wrap gap-1.5">
                {activeTwin.ats_profile.missing_critical.map((kw) => (
                  <span
                    key={kw}
                    className="rounded border border-amber/30 bg-amber-50 px-2 py-0.5 font-mono text-[11px] text-amber-700"
                  >
                    + {kw}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* Quadrant 4: Active Skill Graph Progress */}
        <section aria-label="Active Skill Graph Progress" className="instrument-card lg:col-span-6 flex flex-col">
          <div className="flex items-center justify-between border-b border-hairline px-6 py-4">
            <div className="flex items-center gap-2">
              <Compass className="h-4 w-4 text-emerald" />
              <h2 className="text-sm font-semibold text-ink">
                Active Skill Graph Progress
              </h2>
            </div>
            <Link
              href="/roadmap"
              className="inline-flex items-center gap-1 font-mono text-[11px] text-muted hover:text-ink"
            >
              MOD-05
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          <div className="p-6 space-y-4">
            <div className="grid grid-cols-3 gap-2">
              <div className="rounded-pill border border-hairline bg-canvas p-3">
                <div className="text-[11px] text-muted">Graph Mastery</div>
                <div className="mt-0.5 font-mono text-xl font-semibold tabular-nums text-ink">
                  {activeTwin.skill_graph.overall_pct}%
                </div>
              </div>
              <div className="rounded-pill border border-hairline bg-canvas p-3">
                <div className="text-[11px] text-muted">Verified Nodes</div>
                <div className="mt-0.5 font-mono text-xl font-semibold tabular-nums text-emerald">
                  {activeTwin.skill_graph.verified_nodes}/{activeTwin.skill_graph.total_nodes}
                </div>
              </div>
              <div className="rounded-pill border border-hairline bg-canvas p-3">
                <div className="text-[11px] text-muted">In Progress</div>
                <div className="mt-0.5 font-mono text-xl font-semibold tabular-nums text-ink">
                  {activeTwin.skill_graph.in_progress_nodes}
                </div>
              </div>
            </div>

            <div className="space-y-2.5">
              {activeTwin.skill_graph.domains.map((domain) => (
                <div key={domain.domain}>
                  <div className="mb-1 flex items-center justify-between text-xs">
                    <span className="font-medium text-ink">{domain.domain}</span>
                    <span className="font-mono text-[11px] tabular-nums text-muted">
                      {domain.verified}/{domain.total} nodes ·{" "}
                      <span className="text-ink font-medium">{domain.mastery_pct}%</span>
                    </span>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-canvas overflow-hidden">
                    <div
                      className={`h-full rounded-full ${
                        domain.mastery_pct >= 80
                          ? "bg-emerald"
                          : domain.mastery_pct >= 60
                          ? "bg-amber"
                          : "bg-crimson"
                      }`}
                      style={{ width: `${domain.mastery_pct}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>

            <div className="flex items-center justify-between rounded-pill border border-hairline bg-canvas px-3.5 py-2.5">
              <div>
                <div className="font-mono text-[10px] uppercase tracking-wider text-muted">
                  Next Bottleneck Node
                </div>
                <div className="text-xs font-semibold text-ink">
                  {activeTwin.skill_graph.next_bottleneck}
                </div>
              </div>
              <Link
                href="/roadmap"
                className="rounded-pill border border-hairline bg-surface px-2.5 py-1 text-[11px] font-medium text-emerald hover:border-emerald/50"
              >
                Inspect DAG
              </Link>
            </div>
          </div>
        </section>
      </div>
    </div>
    </>
  );
}
