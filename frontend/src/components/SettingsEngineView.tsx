"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  RotateCcw,
  Save,
  ShieldCheck,
  Sliders,
  UserCog,
} from "lucide-react";
import { useMeridian } from "@/context/MeridianContext";

const ROLES = [
  "ML Systems Engineer",
  "Quantitative Researcher",
  "Full-Stack Systems Engineer",
  "Embedded Firmware Engineer",
  "Data Scientist",
];

export function SettingsEngineView() {
  const {
    authUser,
    userProfile,
    userRules,
    authLoading,
    signInDemo,
    saveUserProfile,
    saveUserRules,
  } = useMeridian();

  const [profileForm, setProfileForm] = useState({
    name: "",
    cohort: "B.Tech CSE '27",
    program: "Computer Science & AI Systems",
    target_role: "ML Systems Engineer",
    current_semester: 6,
    attendance_pct: 91.5,
    weekly_study_hours: 25,
    internal_marks: 86,
    assignment_completion_pct: 92,
    prior_gpa: 8.65,
    mock_test_avg: 84.5,
    lab_participation_score: 90,
    target_exam_score: 92,
  });

  const [rulesForm, setRulesForm] = useState({
    low_risk_min: 82,
    at_risk_max: 65,
    min_attendance_pct: 80,
    min_study_hours_week: 16,
    ats_deterministic_pct: 60,
    target_readiness_goal: 90,
  });

  const [savingAll, setSavingAll] = useState(false);
  const [saveNotice, setSaveNotice] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [demoSigningIn, setDemoSigningIn] = useState(false);

  useEffect(() => {
    if (userProfile) {
      setProfileForm({
        name: userProfile.name,
        cohort: userProfile.cohort,
        program: userProfile.program,
        target_role: userProfile.target_role,
        current_semester: userProfile.current_semester ?? 6,
        attendance_pct: userProfile.attendance_pct,
        weekly_study_hours: userProfile.weekly_study_hours,
        internal_marks: userProfile.internal_marks,
        assignment_completion_pct: userProfile.assignment_completion_pct,
        prior_gpa: userProfile.prior_gpa,
        mock_test_avg: userProfile.mock_test_avg,
        lab_participation_score: userProfile.lab_participation_score,
        target_exam_score: userProfile.target_exam_score,
      });
    }
  }, [userProfile]);

  useEffect(() => {
    if (userRules) {
      setRulesForm({
        low_risk_min: userRules.low_risk_min,
        at_risk_max: userRules.at_risk_max,
        min_attendance_pct: userRules.min_attendance_pct,
        min_study_hours_week: userRules.min_study_hours_week,
        ats_deterministic_pct: userRules.ats_deterministic_pct,
        target_readiness_goal: userRules.target_readiness_goal,
      });
    }
  }, [userRules]);

  const handleSaveAll = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSaveNotice(null);

    if (rulesForm.at_risk_max >= rulesForm.low_risk_min) {
      setErrorMsg("At-Risk ceiling must be lower than Low-Risk floor.");
      return;
    }

    setSavingAll(true);
    try {
      const [updatedProfile, updatedRules] = await Promise.all([
        saveUserProfile(profileForm),
        saveUserRules(rulesForm),
      ]);
      setSaveNotice(
        `Saved · Readiness ${updatedProfile.readiness_index.toFixed(1)} (${updatedProfile.risk_level}) · ATS ${updatedRules.ats_deterministic_pct}%/${updatedRules.ats_semantic_pct}% · Goal ${updatedRules.target_readiness_goal}%`
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to save profile & rules");
    } finally {
      setSavingAll(false);
    }
  };

  if (authLoading) {
    return (
      <div className="mx-auto max-w-6xl instrument-card p-8 text-xs text-muted">
        Loading session and custom profile settings...
      </div>
    );
  }

  if (!authUser || !userProfile) {
    return (
      <div className="mx-auto max-w-2xl space-y-5">
        <div className="instrument-card p-8 space-y-4">
          <div className="flex items-center gap-2 font-mono text-[11px] uppercase tracking-wider text-emerald">
            <ShieldCheck className="h-4 w-4" />
            <span>CFG-08 · PROFILE &amp; CUSTOM RULES</span>
          </div>
          <h1 className="text-2xl font-semibold tracking-tight text-ink">
            Sign in to edit your Student Profile &amp; Custom Rules
          </h1>
          <p className="text-xs leading-relaxed text-muted">
            Authenticated users can update their academic metrics and customize risk cutoffs,
            attendance/study minimums, ATS weighting, and study optimization goals.
          </p>
          <div className="flex flex-wrap items-center gap-3 pt-2">
            <button
              type="button"
              disabled={demoSigningIn}
              onClick={async () => {
                setDemoSigningIn(true);
                try {
                  await signInDemo();
                } finally {
                  setDemoSigningIn(false);
                }
              }}
              className="inline-flex items-center gap-2 rounded-pill bg-emerald px-4 py-2 text-xs font-semibold text-surface hover:bg-emerald-800 disabled:opacity-60"
            >
              {demoSigningIn ? "Signing In..." : "Instant Demo Judge Login"}
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
            <Link
              href="/login"
              className="inline-flex items-center gap-2 rounded-pill border border-hairline bg-canvas px-4 py-2 text-xs font-medium text-ink hover:border-ink/40"
            >
              Email / Signup Page
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const semPct = Math.round(100 - rulesForm.ats_deterministic_pct);

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 border-b border-hairline pb-5 md:flex-row md:items-end">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-[11px] uppercase tracking-wider text-muted">
              CFG-08 · PROFILE &amp; CUSTOM RULES
            </span>
            <span className="rounded border border-emerald/30 bg-emerald-50 px-2 py-0.5 font-mono text-[10px] font-medium text-emerald">
              {authUser.email}
            </span>
          </div>
          <h1 className="mt-1.5 text-2xl font-semibold tracking-tight text-ink">
            Student Profile &amp; Custom Threshold Settings
          </h1>
          <p className="mt-0.5 text-xs text-muted">
            Edit your academic metrics and customize risk cutoffs, ATS weighting, and score goals used across the app.
          </p>
        </div>

        <Link
          href="/dashboard"
          className="inline-flex items-center gap-1.5 rounded-pill border border-hairline bg-surface px-3 py-1.5 text-xs font-medium text-ink hover:border-ink/40 whitespace-nowrap"
        >
          Back to Overview
          <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>

      {errorMsg && (
        <div className="rounded-pill border border-crimson/30 bg-crimson-50 px-4 py-2.5 text-xs text-crimson-700">
          {errorMsg}
        </div>
      )}

      {/* Custom Rule Breach Alerts Banner */}
      {userProfile.rule_alerts.length > 0 && (
        <div className="rounded-panel border border-amber/40 bg-amber-50 p-4 space-y-1">
          <div className="flex items-center gap-2 font-mono text-[11px] font-semibold uppercase text-amber-700">
            <AlertTriangle className="h-4 w-4" />
            Custom Threshold Alert Triggered
          </div>
          {userProfile.rule_alerts.map((al) => (
            <div key={al} className="text-xs text-ink">
              • {al}
            </div>
          ))}
        </div>
      )}

      <form onSubmit={(e) => void handleSaveAll(e)} className="space-y-6">
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Left: Editable Student Digital Twin Profile */}
          <section className="instrument-card lg:col-span-6 p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-hairline pb-3">
              <div className="flex items-center gap-2">
                <UserCog className="h-4 w-4 text-emerald shrink-0" />
                <h2 className="text-sm font-semibold text-ink">Student Digital Twin Profile</h2>
              </div>
              <span className="font-mono text-[11px] tabular-nums text-emerald font-semibold">
                Readiness {userProfile.readiness_index.toFixed(1)} · {userProfile.risk_level}
              </span>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="block text-[11px] font-medium text-muted">Full Name</label>
                <input
                  required
                  value={profileForm.name}
                  onChange={(e) => setProfileForm({ ...profileForm, name: e.target.value })}
                  className="mt-1 h-8 w-full rounded-pill border border-hairline bg-canvas px-2.5 text-xs text-ink"
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-muted">Target Career Role</label>
                <select
                  value={profileForm.target_role}
                  onChange={(e) => setProfileForm({ ...profileForm, target_role: e.target.value })}
                  className="mt-1 h-8 w-full rounded-pill border border-hairline bg-canvas px-2.5 text-xs text-ink"
                >
                  {ROLES.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-medium text-muted">Cohort</label>
                <input
                  required
                  value={profileForm.cohort}
                  onChange={(e) => setProfileForm({ ...profileForm, cohort: e.target.value })}
                  className="mt-1 h-8 w-full rounded-pill border border-hairline bg-canvas px-2.5 text-xs text-ink"
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-muted">Program</label>
                <input
                  required
                  value={profileForm.program}
                  onChange={(e) => setProfileForm({ ...profileForm, program: e.target.value })}
                  className="mt-1 h-8 w-full rounded-pill border border-hairline bg-canvas px-2.5 text-xs text-ink"
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-muted">
                  Current Semester (Sem 1–8)
                </label>
                <select
                  aria-label="Current Semester"
                  value={profileForm.current_semester}
                  onChange={(e) =>
                    setProfileForm({ ...profileForm, current_semester: Number(e.target.value) })
                  }
                  className="mt-1 h-8 w-full rounded-pill border border-hairline bg-canvas px-2.5 font-mono text-xs text-ink"
                >
                  {[1, 2, 3, 4, 5, 6, 7, 8].map((sem) => (
                    <option key={sem} value={sem}>
                      Sem {sem} of 8
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 border-t border-hairline pt-3">
              {(
                [
                  ["prior_gpa", "Prior CGPA (0–10)", "0.1", 0, 10],
                  ["attendance_pct", "Attendance %", "0.5", 0, 100],
                  ["weekly_study_hours", "Study hrs/wk", "0.5", 0, 60],
                  ["internal_marks", "Internal Marks", "0.5", 0, 100],
                  ["assignment_completion_pct", "Assignments %", "0.5", 0, 100],
                  ["mock_test_avg", "Mock Avg", "0.5", 0, 100],
                  ["lab_participation_score", "Lab Score", "0.5", 0, 100],
                  ["target_exam_score", "Target Exam %", "0.5", 50, 100],
                ] as const
              ).map(([key, label, step, min, max]) => (
                <div key={key}>
                  <label className="block text-[10px] font-medium text-muted">{label}</label>
                  <input
                    type="number"
                    step={step}
                    min={min}
                    max={max}
                    value={profileForm[key]}
                    onChange={(e) =>
                      setProfileForm({ ...profileForm, [key]: Number(e.target.value) })
                    }
                    className="mt-1 h-8 w-full rounded-pill border border-hairline bg-canvas px-2 font-mono text-xs text-ink"
                  />
                </div>
              ))}
            </div>
          </section>

          {/* Right: Custom Logic & Threshold Configurator */}
          <section className="instrument-card lg:col-span-6 p-5 space-y-5">
            <div className="flex items-center justify-between gap-2 border-b border-hairline pb-3">
              <div className="flex items-center gap-2">
                <Sliders className="h-4 w-4 text-emerald shrink-0" />
                <h2 className="text-sm font-semibold text-ink">Custom Logic &amp; Threshold Rules</h2>
              </div>
              <button
                type="button"
                onClick={() =>
                  setRulesForm({
                    low_risk_min: 82,
                    at_risk_max: 65,
                    min_attendance_pct: 80,
                    min_study_hours_week: 16,
                    ats_deterministic_pct: 60,
                    target_readiness_goal: 90,
                  })
                }
                className="inline-flex items-center gap-1 text-xs text-muted hover:text-ink whitespace-nowrap"
              >
                <RotateCcw className="h-3 w-3" />
                Reset Defaults
              </button>
            </div>

            {/* 1. Risk Threshold Limits */}
            <div className="space-y-2.5 rounded-pill border border-hairline bg-canvas p-3.5">
              <div className="font-mono text-[10px] font-semibold uppercase tracking-wider text-muted">
                1. Risk Classification Cutoffs (Score 0–100)
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-medium text-ink">
                    At-Risk Ceiling (&lt; this = AT_RISK)
                  </label>
                  <input
                    type="number"
                    min={35}
                    max={85}
                    step={1}
                    value={rulesForm.at_risk_max}
                    onChange={(e) =>
                      setRulesForm({ ...rulesForm, at_risk_max: Number(e.target.value) })
                    }
                    className="mt-1 h-8 w-full rounded-pill border border-hairline bg-surface px-2.5 font-mono text-xs text-crimson-700"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-ink">
                    Low-Risk Floor (≥ this = NOMINAL)
                  </label>
                  <input
                    type="number"
                    min={60}
                    max={95}
                    step={1}
                    value={rulesForm.low_risk_min}
                    onChange={(e) =>
                      setRulesForm({ ...rulesForm, low_risk_min: Number(e.target.value) })
                    }
                    className="mt-1 h-8 w-full rounded-pill border border-hairline bg-surface px-2.5 font-mono text-xs text-emerald"
                  />
                </div>
              </div>
              <div className="flex h-2 w-full overflow-hidden rounded-full border border-hairline">
                <div className="bg-crimson" style={{ width: `${rulesForm.at_risk_max}%` }} />
                <div
                  className="bg-amber"
                  style={{ width: `${Math.max(0, rulesForm.low_risk_min - rulesForm.at_risk_max)}%` }}
                />
                <div
                  className="bg-emerald"
                  style={{ width: `${Math.max(0, 100 - rulesForm.low_risk_min)}%` }}
                />
              </div>
              <div className="flex flex-wrap justify-between gap-2 font-mono text-[10px] text-muted">
                <span>AT_RISK &lt; {rulesForm.at_risk_max}%</span>
                <span>WATCH {rulesForm.at_risk_max}–{rulesForm.low_risk_min}%</span>
                <span>NOMINAL ≥ {rulesForm.low_risk_min}%</span>
              </div>
            </div>

            {/* 2. Attendance & Study Minimums */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="rounded-pill border border-hairline bg-canvas p-3">
                <label className="block text-[11px] font-medium text-ink">
                  2a. Minimum Attendance Floor (%)
                </label>
                <input
                  type="number"
                  min={40}
                  max={98}
                  step={1}
                  value={rulesForm.min_attendance_pct}
                  onChange={(e) =>
                    setRulesForm({ ...rulesForm, min_attendance_pct: Number(e.target.value) })
                  }
                  className="mt-1.5 h-8 w-full rounded-pill border border-hairline bg-surface px-2.5 font-mono text-xs text-ink"
                />
              </div>
              <div className="rounded-pill border border-hairline bg-canvas p-3">
                <label className="block text-[11px] font-medium text-ink">
                  2b. Minimum Weekly Study (hrs/wk)
                </label>
                <input
                  type="number"
                  min={2}
                  max={45}
                  step={1}
                  value={rulesForm.min_study_hours_week}
                  onChange={(e) =>
                    setRulesForm({ ...rulesForm, min_study_hours_week: Number(e.target.value) })
                  }
                  className="mt-1.5 h-8 w-full rounded-pill border border-hairline bg-surface px-2.5 font-mono text-xs text-ink"
                />
              </div>
            </div>

            {/* 3. Hybrid ATS Weightage Slider (non-overlapping header) */}
            <div className="rounded-pill border border-hairline bg-canvas p-3.5 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-medium text-ink">3. Hybrid ATS Weightage Split</span>
                <span className="inline-flex items-center gap-1 rounded border border-hairline bg-surface px-2 py-0.5 font-mono text-[11px] font-semibold tabular-nums text-ink whitespace-nowrap shrink-0">
                  <span className="text-emerald">{rulesForm.ats_deterministic_pct}% Det</span>
                  <span className="text-muted">/</span>
                  <span>{semPct}% Semantic</span>
                </span>
              </div>
              <input
                type="range"
                min={10}
                max={90}
                step={5}
                value={rulesForm.ats_deterministic_pct}
                onChange={(e) =>
                  setRulesForm({ ...rulesForm, ats_deterministic_pct: Number(e.target.value) })
                }
                className="meridian-slider"
                aria-label="Hybrid ATS Deterministic Weight"
              />
            </div>

            {/* 4. Target Readiness Goal */}
            <div className="rounded-pill border border-hairline bg-canvas p-3.5 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-medium text-ink">
                  4. Target Readiness Goal (Auto-Optimizer)
                </span>
                <span className="inline-flex items-center rounded border border-emerald/25 bg-emerald-50 px-2 py-0.5 font-mono text-[11px] font-semibold tabular-nums text-emerald whitespace-nowrap shrink-0">
                  {rulesForm.target_readiness_goal}%
                </span>
              </div>
              <input
                type="range"
                min={70}
                max={98}
                step={1}
                value={rulesForm.target_readiness_goal}
                onChange={(e) =>
                  setRulesForm({ ...rulesForm, target_readiness_goal: Number(e.target.value) })
                }
                className="meridian-slider"
                aria-label="Target Readiness Goal"
              />
            </div>
          </section>
        </div>

        {/* Single Unified Save Profile & Rules Bar */}
        <div className="instrument-card p-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            {saveNotice ? (
              <div className="flex items-center gap-2 text-xs font-medium text-emerald">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span>{saveNotice}</span>
              </div>
            ) : (
              <p className="text-xs text-muted">
                Saves your Student Digital Twin profile and custom threshold rules simultaneously across all modules.
              </p>
            )}
          </div>
          <button
            type="submit"
            disabled={savingAll}
            className="inline-flex items-center justify-center gap-2 rounded-pill bg-emerald px-5 py-2.5 text-xs font-semibold text-surface hover:bg-emerald-800 disabled:opacity-60 whitespace-nowrap shrink-0"
          >
            <Save className="h-4 w-4" />
            {savingAll ? "Saving Profile & Rules..." : "Save Profile & Rules"}
          </button>
        </div>
      </form>
    </div>
  );
}
