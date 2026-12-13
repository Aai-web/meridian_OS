"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowUpRight,
  CheckCircle2,
  Eye,
  Plus,
  Search,
  ShieldAlert,
  Users,
  X,
} from "lucide-react";
import {
  createManagedStudent,
  fetchManagedStudents,
  predictPerformance,
} from "@/lib/api";
import { FALLBACK_COHORT_STUDENTS } from "@/lib/data";
import { useMeridian } from "@/context/MeridianContext";
import { ManagedStudent, ManagedStudentCreate, PredictResponse } from "@/types/meridian";

const EMPTY_FORM: ManagedStudentCreate = {
  name: "",
  cohort: "B.Tech CSE '27",
  program: "Computer Science & Engineering",
  target_role: "Software Systems Engineer",
  current_semester: 6,
  attendance_pct: 88,
  weekly_study_hours: 22,
  internal_marks: 82,
  assignment_completion_pct: 89,
  prior_gpa: 8.4,
  mock_test_avg: 80,
  lab_participation_score: 86,
};

export function StudentsCohortView() {
  const { setActiveStudentId } = useMeridian();
  const [students, setStudents] = useState<ManagedStudent[]>(FALLBACK_COHORT_STUDENTS);
  const [apiSource, setApiSource] = useState<"live" | "local-sim">("local-sim");
  const [search, setSearch] = useState("");
  const [riskFilter, setRiskFilter] = useState<"ALL" | "NOMINAL" | "WATCH" | "AT_RISK">("ALL");
  const [anomalyOnly, setAnomalyOnly] = useState(false);

  // Inspect Twin Slide-Over Drawer
  const [inspected, setInspected] = useState<ManagedStudent | null>(null);
  const [inspectedShap, setInspectedShap] = useState<PredictResponse | null>(null);

  // Create Student Modal
  const [showAddModal, setShowAddModal] = useState(false);
  const [form, setForm] = useState<ManagedStudentCreate>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const loadStudents = useCallback(async () => {
    const res = await fetchManagedStudents();
    if (res.source === "live" && res.data.length > 0) {
      setStudents(res.data);
      setApiSource("live");
    } else {
      setApiSource(res.source);
    }
  }, []);

  useEffect(() => {
    void loadStudents();
  }, [loadStudents]);

  const openInspector = useCallback(async (student: ManagedStudent) => {
    setInspected(student);
    setInspectedShap(null);
    const pred = await predictPerformance({
      student_id: student.id,
      attendance_pct: student.attendance_pct,
      weekly_study_hours: student.weekly_study_hours,
      internal_marks: student.internal_marks,
      assignment_completion_pct: student.assignment_completion_pct,
      prior_gpa: student.prior_gpa,
      mock_test_avg: student.mock_test_avg,
      lab_participation_score: student.lab_participation_score,
    });
    setInspectedShap(pred.data);
  }, []);

  const handleCreateStudent = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setSaving(true);
    try {
      const created = await createManagedStudent(form);
      setStudents((prev) => [created, ...prev]);
      setShowAddModal(false);
      setForm(EMPTY_FORM);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Failed to register student");
    } finally {
      setSaving(false);
    }
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return students.filter((s) => {
      if (riskFilter !== "ALL" && s.risk_level !== riskFilter) return false;
      if (anomalyOnly && !s.anomaly_drift) return false;
      if (!q) return true;
      return (
        s.name.toLowerCase().includes(q) ||
        s.cohort.toLowerCase().includes(q) ||
        s.target_role.toLowerCase().includes(q) ||
        s.program.toLowerCase().includes(q)
      );
    });
  }, [anomalyOnly, riskFilter, search, students]);

  const counts = useMemo(() => {
    return {
      total: students.length,
      nominal: students.filter((s) => s.risk_level === "NOMINAL").length,
      watchOrRisk: students.filter((s) => s.risk_level !== "NOMINAL").length,
      anomalies: students.filter((s) => s.anomaly_drift).length,
    };
  }, [students]);

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 border-b border-hairline pb-5 md:flex-row md:items-end">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-[11px] uppercase tracking-wider text-muted">
              MOD-03 · STUDENT COHORT & RISK MATRIX
            </span>
            <span className="rounded border border-hairline bg-surface px-2 py-0.5 font-mono text-[10px] text-muted">
              {apiSource === "live" ? "PostgreSQL / SQLAlchemy Live" : "Local Snapshot"}
            </span>
          </div>
          <h1 className="mt-1.5 text-2xl font-semibold tracking-tight text-ink">
            Student Cohort &amp; Early Risk Alerts
          </h1>
          <p className="mt-0.5 text-xs text-muted">
            Monitor student standing, spot sudden attendance or study drops early, and inspect individual profiles.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowAddModal(true)}
          className="inline-flex items-center gap-1.5 rounded-pill bg-emerald px-3.5 py-2 text-xs font-medium text-surface hover:bg-emerald-800"
        >
          <Plus className="h-4 w-4" />
          Add & Score Student
        </button>
      </div>

      {/* Cohort Summary Strip */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="instrument-card p-4">
          <div className="text-xs text-muted">Tracked Cohort</div>
          <div className="mt-1 font-mono text-2xl font-semibold tabular-nums text-ink">
            {counts.total}
          </div>
          <div className="mt-1 text-[11px] text-muted">Active Student Twins</div>
        </div>
        <div className="instrument-card p-4">
          <div className="text-xs text-muted">Nominal Standing</div>
          <div className="mt-1 font-mono text-2xl font-semibold tabular-nums text-emerald">
            {counts.nominal}
          </div>
          <div className="mt-1 text-[11px] text-muted">Score ≥ 82.0</div>
        </div>
        <div className="instrument-card p-4">
          <div className="text-xs text-muted">Watch / At-Risk</div>
          <div className="mt-1 font-mono text-2xl font-semibold tabular-nums text-amber-700">
            {counts.watchOrRisk}
          </div>
          <div className="mt-1 text-[11px] text-muted">Advisor intervention queue</div>
        </div>
        <div className="instrument-card p-4">
          <div className="flex items-center justify-between text-xs text-muted">
            <span>Anomaly Drift Alerts</span>
            <ShieldAlert className="h-3.5 w-3.5 text-crimson" />
          </div>
          <div className="mt-1 font-mono text-2xl font-semibold tabular-nums text-crimson">
            {counts.anomalies}
          </div>
          <div className="mt-1 text-[11px] text-muted">Flagged by IsolationForest</div>
        </div>
      </div>

      {/* Search & Filter Controls */}
      <div className="instrument-card p-3.5 flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div className="relative flex-1 max-w-md">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-muted" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by name, cohort, program, or target role..."
            className="h-9 w-full rounded-pill border border-hairline bg-canvas pl-9 pr-3 text-xs text-ink placeholder:text-muted focus:border-emerald focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {(["ALL", "NOMINAL", "WATCH", "AT_RISK"] as const).map((lvl) => (
            <button
              key={lvl}
              type="button"
              onClick={() => setRiskFilter(lvl)}
              className={`rounded-pill border px-2.5 py-1 font-mono text-[11px] transition-colors ${
                riskFilter === lvl
                  ? "border-ink bg-ink text-surface"
                  : "border-hairline bg-surface text-muted hover:text-ink"
              }`}
            >
              {lvl}
            </button>
          ))}

          <button
            type="button"
            onClick={() => setAnomalyOnly((prev) => !prev)}
            className={`inline-flex items-center gap-1 rounded-pill border px-2.5 py-1 font-mono text-[11px] transition-colors ${
              anomalyOnly
                ? "border-crimson bg-crimson-50 text-crimson-700"
                : "border-hairline bg-surface text-muted hover:text-ink"
            }`}
          >
            <AlertTriangle className="h-3 w-3" />
            ANOMALY_DRIFT
          </button>
        </div>
      </div>

      {/* High-Density Cohort Table — fits cleanly in desktop width without horizontal scroll */}
      <section className="instrument-card overflow-hidden">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-hairline bg-canvas font-mono text-[10px] uppercase tracking-wider text-muted">
            <tr>
              <th className="px-3 py-2.5">Student</th>
              <th className="hidden md:table-cell px-3 py-2.5">Cohort &amp; Goal</th>
              <th className="hidden lg:table-cell px-3 py-2.5 text-right">Att · Study</th>
              <th className="px-3 py-2.5 text-right">Forecast</th>
              <th className="px-3 py-2.5">Risk &amp; Alerts</th>
              <th className="px-3 py-2.5 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-hairline">
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-4 py-8 text-center text-muted">
                  No students match the active filter criteria.
                </td>
              </tr>
            ) : (
              filtered.map((s) => {
                const riskCls =
                  s.risk_level === "NOMINAL"
                    ? "border-emerald/30 bg-emerald-50 text-emerald"
                    : s.risk_level === "WATCH"
                    ? "border-amber/30 bg-amber-50 text-amber-700"
                    : "border-crimson/30 bg-crimson-50 text-crimson-700";

                return (
                  <tr key={s.id} className="bg-surface hover:bg-canvas/60 transition-colors">
                    <td className="px-3 py-2.5">
                      <div className="font-semibold text-ink">{s.name}</div>
                      <div className="text-[11px] text-muted truncate max-w-[170px]">
                        {s.program}
                      </div>
                    </td>
                    <td className="hidden md:table-cell px-3 py-2.5">
                      <div className="font-medium text-ink truncate max-w-[165px]">
                        {s.target_role}
                      </div>
                      <div className="font-mono text-[10px] text-muted">
                        {s.cohort} · Sem {s.current_semester ?? 6}/8 · CGPA {s.prior_gpa.toFixed(2)}
                      </div>
                    </td>
                    <td className="hidden lg:table-cell px-3 py-2.5 text-right font-mono tabular-nums text-ink whitespace-nowrap">
                      {s.attendance_pct.toFixed(0)}% · {s.weekly_study_hours.toFixed(0)}h
                    </td>
                    <td className="px-3 py-2.5 text-right whitespace-nowrap">
                      <div className="font-mono font-semibold tabular-nums text-ink">
                        {s.predicted_score.toFixed(1)}
                      </div>
                      <div className="font-mono text-[10px] tabular-nums text-muted">
                        [{s.confidence_low.toFixed(0)}–{s.confidence_high.toFixed(0)}]
                      </div>
                    </td>
                    <td className="px-3 py-2.5">
                      <div className="flex flex-wrap items-center gap-1">
                        <span
                          className={`inline-flex rounded border px-1.5 py-0.5 font-mono text-[10px] font-semibold ${riskCls}`}
                        >
                          {s.risk_level}
                        </span>
                        {s.anomaly_drift && (
                          <span
                            title="Unusual pattern detected by IsolationForest"
                            className="inline-flex items-center gap-0.5 rounded border border-crimson/30 bg-crimson-50 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-crimson-700"
                          >
                            <AlertTriangle className="h-2.5 w-2.5" />
                            DRIFT
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-3 py-2.5 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => void openInspector(s)}
                        className="inline-flex items-center gap-1 rounded-pill border border-hairline bg-canvas px-2.5 py-1 text-[11px] font-medium text-ink hover:border-emerald hover:text-emerald whitespace-nowrap"
                      >
                        <Eye className="h-3 w-3 shrink-0" />
                        Inspect Twin
                      </button>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </section>

      {/* One-Click Inspect Twin Slide-Over Drawer */}
      {inspected && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-ink/25 backdrop-blur-[1px]"
          onClick={() => setInspected(null)}
        >
          <aside
            className="h-full w-full max-w-lg overflow-y-auto border-l border-hairline bg-surface p-6 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between border-b border-hairline pb-4">
              <div>
                <div className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-wider text-muted">
                  <Users className="h-3.5 w-3.5 text-emerald" />
                  <span>DIGITAL TWIN INSPECTOR · #{inspected.id}</span>
                </div>
                <h2 className="mt-1 text-xl font-semibold text-ink">{inspected.name}</h2>
                <p className="text-xs text-muted">
                  {inspected.cohort} · {inspected.target_role}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setInspected(null)}
                className="rounded border border-hairline p-1.5 text-muted hover:text-ink"
                aria-label="Close inspector"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-5 space-y-5">
              {/* Twin Telemetry Cards */}
              <div className="grid grid-cols-3 gap-2.5">
                <div className="rounded-pill border border-hairline bg-canvas p-3">
                  <div className="text-[10px] text-muted">ML Predicted</div>
                  <div className="mt-0.5 font-mono text-xl font-semibold tabular-nums text-ink">
                    {inspected.predicted_score.toFixed(1)}
                  </div>
                </div>
                <div className="rounded-pill border border-hairline bg-canvas p-3">
                  <div className="text-[10px] text-muted">Readiness</div>
                  <div className="mt-0.5 font-mono text-xl font-semibold tabular-nums text-emerald">
                    {inspected.readiness_index.toFixed(1)}
                  </div>
                </div>
                <div className="rounded-pill border border-hairline bg-canvas p-3">
                  <div className="text-[10px] text-muted">IsoForest Score</div>
                  <div
                    className={`mt-0.5 font-mono text-xl font-semibold tabular-nums ${
                      inspected.anomaly_drift ? "text-crimson" : "text-ink"
                    }`}
                  >
                    {inspected.anomaly_score.toFixed(3)}
                  </div>
                </div>
              </div>

              {inspected.anomaly_drift && (
                <div className="rounded-pill border border-crimson/30 bg-crimson-50 p-3 text-xs text-crimson-700">
                  <div className="flex items-center gap-1.5 font-mono text-[11px] font-semibold">
                    <AlertTriangle className="h-4 w-4" />
                    ANOMALY_DRIFT DETECTED
                  </div>
                  <p className="mt-1 text-[11px]">
                    Behavioral signal divergence detected (e.g., high prior GPA paired with sudden
                    attendance or study-hour drop). Recommended for immediate advisor check-in.
                  </p>
                </div>
              )}

              {/* 7-Feature Snapshot */}
              <div>
                <div className="mb-2 font-mono text-[10px] font-medium uppercase tracking-wider text-muted">
                  Observed Feature Vector
                </div>
                <div className="grid grid-cols-2 gap-2 text-xs">
                  {[
                    ["Attendance", `${inspected.attendance_pct.toFixed(1)}%`],
                    ["Study Hours", `${inspected.weekly_study_hours.toFixed(1)} hrs/wk`],
                    ["Internal Marks", `${inspected.internal_marks.toFixed(1)} pts`],
                    ["Assignments", `${inspected.assignment_completion_pct.toFixed(1)}%`],
                    ["Prior CGPA (0–10)", `${inspected.prior_gpa.toFixed(2)}`],
                    ["Mock Test Avg", `${inspected.mock_test_avg.toFixed(1)} pts`],
                    ["Lab Participation", `${inspected.lab_participation_score.toFixed(1)} pts`],
                  ].map(([k, v]) => (
                    <div
                      key={k}
                      className="flex items-center justify-between rounded border border-hairline bg-canvas px-2.5 py-1.5"
                    >
                      <span className="text-muted">{k}</span>
                      <span className="font-mono font-medium tabular-nums text-ink">{v}</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Live SHAP Drivers */}
              <div>
                <div className="mb-2 font-mono text-[10px] font-medium uppercase tracking-wider text-muted">
                  Live SHAP Feature Attribution
                </div>
                {!inspectedShap ? (
                  <div className="text-xs text-muted">Computing Stacking Ensemble attribution...</div>
                ) : (
                  <div className="space-y-2">
                    {inspectedShap.shap_values.map((item) => {
                      const isPos = item.impact >= 0;
                      return (
                        <div
                          key={item.feature}
                          className="flex items-center justify-between gap-2 text-xs"
                        >
                          <span className="w-36 truncate text-ink">{item.label}</span>
                          <div className="flex-1 h-1.5 rounded-full bg-canvas overflow-hidden">
                            <div
                              className={`h-full rounded-full ${isPos ? "bg-emerald" : "bg-crimson"}`}
                              style={{
                                width: `${Math.min(100, Math.max(8, Math.abs(item.impact) * 14))}%`,
                              }}
                            />
                          </div>
                          <span
                            className={`w-14 text-right font-mono text-[11px] tabular-nums ${
                              isPos ? "text-emerald" : "text-crimson"
                            }`}
                          >
                            {isPos ? "+" : ""}
                            {item.impact.toFixed(2)}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Drawer Actions */}
              <div className="flex items-center justify-between border-t border-hairline pt-4">
                <Link
                  href="/performance"
                  className="inline-flex items-center gap-1 rounded-pill border border-hairline bg-canvas px-3 py-1.5 text-xs font-medium text-ink hover:border-ink/40"
                >
                  Open What-If Lab
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </Link>
                {["arjun-mehta", "claire-vance", "marcus-chen"].includes(inspected.slug) && (
                  <Link
                    href="/dashboard"
                    onClick={() => setActiveStudentId(inspected.slug)}
                    className="inline-flex items-center gap-1 rounded-pill bg-emerald px-3 py-1.5 text-xs font-medium text-surface hover:bg-emerald-800"
                  >
                    Activate in Overview
                  </Link>
                )}
              </div>
            </div>
          </aside>
        </div>
      )}

      {/* Add Student Modal */}
      {showAddModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-ink/25 p-4 backdrop-blur-[1px]"
          onClick={() => setShowAddModal(false)}
        >
          <div
            className="w-full max-w-xl rounded-panel border border-hairline bg-surface p-6 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-hairline pb-3">
              <h2 className="text-base font-semibold text-ink">
                Register & Score Student Twin
              </h2>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="rounded p-1 text-muted hover:text-ink"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={(e) => void handleCreateStudent(e)} className="mt-4 space-y-3">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-[11px] font-medium text-muted">Full Name</label>
                  <input
                    required
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    className="mt-1 h-8 w-full rounded-pill border border-hairline bg-canvas px-2.5 text-xs text-ink"
                    placeholder="e.g. Maya Lin"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-muted">Cohort</label>
                  <input
                    required
                    value={form.cohort}
                    onChange={(e) => setForm({ ...form, cohort: e.target.value })}
                    className="mt-1 h-8 w-full rounded-pill border border-hairline bg-canvas px-2.5 text-xs text-ink"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-muted">Program</label>
                  <input
                    required
                    value={form.program}
                    onChange={(e) => setForm({ ...form, program: e.target.value })}
                    className="mt-1 h-8 w-full rounded-pill border border-hairline bg-canvas px-2.5 text-xs text-ink"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-muted">Target Role</label>
                  <input
                    required
                    value={form.target_role}
                    onChange={(e) => setForm({ ...form, target_role: e.target.value })}
                    className="mt-1 h-8 w-full rounded-pill border border-hairline bg-canvas px-2.5 text-xs text-ink"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 pt-1">
                {(
                  [
                    ["attendance_pct", "Attendance %"],
                    ["weekly_study_hours", "Study hrs/wk"],
                    ["internal_marks", "Internal Marks"],
                    ["assignment_completion_pct", "Assignments %"],
                    ["prior_gpa", "Prior CGPA (0–10)"],
                    ["mock_test_avg", "Mock Avg"],
                    ["lab_participation_score", "Lab Score"],
                  ] as const
                ).map(([key, label]) => (
                  <div key={key}>
                    <label className="block text-[10px] font-medium text-muted">{label}</label>
                    <input
                      type="number"
                      min={0}
                      max={key === "prior_gpa" ? 10 : key === "weekly_study_hours" ? 60 : 100}
                      step={key === "prior_gpa" ? "0.1" : "0.5"}
                      value={form[key]}
                      onChange={(e) => setForm({ ...form, [key]: Number(e.target.value) })}
                      className="mt-1 h-8 w-full rounded-pill border border-hairline bg-canvas px-2 font-mono text-xs text-ink"
                    />
                  </div>
                ))}
              </div>

              {formError && (
                <div className="rounded border border-crimson/30 bg-crimson-50 px-3 py-2 text-xs text-crimson-700">
                  {formError}
                </div>
              )}

              <div className="flex justify-end gap-2 border-t border-hairline pt-4">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="rounded-pill border border-hairline px-3 py-1.5 text-xs text-muted hover:text-ink"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-pill bg-emerald px-4 py-1.5 text-xs font-medium text-surface hover:bg-emerald-800 disabled:opacity-60"
                >
                  {saving ? "Scoring & Saving..." : "Score with ML & Save"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
