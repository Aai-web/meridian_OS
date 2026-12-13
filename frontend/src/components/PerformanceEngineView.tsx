"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Cpu,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { fetchModelMetrics, optimizePerformance, predictPerformance } from "@/lib/api";
import { FALLBACK_MODEL_METRICS } from "@/lib/data";
import { useMeridian } from "@/context/MeridianContext";
import {
  MlFeaturesInput,
  ModelMetricsResponse,
  OptimizeResponse,
  PredictResponse,
} from "@/types/meridian";

const PRESETS: Record<string, { label: string; values: MlFeaturesInput }> = {
  nominal: {
    label: "Nominal Candidate",
    values: {
      current_semester: 6,
      attendance_pct: 92,
      weekly_study_hours: 25,
      internal_marks: 86,
      assignment_completion_pct: 92,
      prior_gpa: 8.8,
      mock_test_avg: 84,
      lab_participation_score: 90,
    },
  },
  watch: {
    label: "Watchlist Case",
    values: {
      current_semester: 6,
      attendance_pct: 78,
      weekly_study_hours: 15,
      internal_marks: 72,
      assignment_completion_pct: 75,
      prior_gpa: 7.4,
      mock_test_avg: 70,
      lab_participation_score: 80,
    },
  },
  drift: {
    label: "Anomaly Drift",
    values: {
      current_semester: 7,
      attendance_pct: 54,
      weekly_study_hours: 7,
      internal_marks: 82,
      assignment_completion_pct: 62,
      prior_gpa: 9.1,
      mock_test_avg: 76,
      lab_participation_score: 60,
    },
  },
};

interface SliderConfig {
  key: keyof Omit<MlFeaturesInput, "student_id" | "current_semester">;
  label: string;
  min: number;
  max: number;
  step: number;
  unit: string;
}

const SLIDERS: SliderConfig[] = [
  { key: "attendance_pct", label: "Attendance Rate", min: 45, max: 100, step: 0.5, unit: "%" },
  { key: "weekly_study_hours", label: "Weekly Study Hours", min: 4, max: 45, step: 0.5, unit: " hrs" },
  { key: "internal_marks", label: "Internal Assessment Marks", min: 30, max: 100, step: 1, unit: " pts" },
  { key: "assignment_completion_pct", label: "Assignment Completion", min: 40, max: 100, step: 1, unit: "%" },
  { key: "prior_gpa", label: "Prior CGPA (0–10)", min: 0, max: 10.0, step: 0.1, unit: "" },
  { key: "mock_test_avg", label: "Mock Exam Average", min: 30, max: 100, step: 1, unit: " pts" },
  { key: "lab_participation_score", label: "Lab Participation Score", min: 35, max: 100, step: 1, unit: " pts" },
];

export function PerformanceEngineView() {
  const { userProfile, userRules } = useMeridian();
  const [features, setFeatures] = useState<MlFeaturesInput>(PRESETS.watch.values);
  const [prediction, setPrediction] = useState<PredictResponse | null>(null);
  const [apiSource, setApiSource] = useState<"live" | "local-sim">("local-sim");
  const [targetScore, setTargetScore] = useState<number>(userRules?.target_readiness_goal ?? 90);
  const [optimization, setOptimization] = useState<OptimizeResponse | null>(null);
  const [optimizing, setOptimizing] = useState<boolean>(false);
  const [metrics, setMetrics] = useState<ModelMetricsResponse>(FALLBACK_MODEL_METRICS);
  const [showBenchmarks, setShowBenchmarks] = useState<boolean>(false);

  useEffect(() => {
    if (userRules?.target_readiness_goal) {
      setTargetScore(Math.round(userRules.target_readiness_goal));
    }
  }, [userRules?.target_readiness_goal]);

  useEffect(() => {
    if (userProfile) {
      setFeatures({
        current_semester: userProfile.current_semester ?? 6,
        attendance_pct: userProfile.attendance_pct,
        weekly_study_hours: userProfile.weekly_study_hours,
        internal_marks: userProfile.internal_marks,
        assignment_completion_pct: userProfile.assignment_completion_pct,
        prior_gpa: userProfile.prior_gpa,
        mock_test_avg: userProfile.mock_test_avg,
        lab_participation_score: userProfile.lab_participation_score,
      });
    }
  }, [userProfile]);

  // Load 3-model benchmark metrics
  useEffect(() => {
    void fetchModelMetrics().then((res) => {
      if (res.data) setMetrics(res.data);
    });
  }, []);

  // Debounced live prediction via POST /api/predict
  useEffect(() => {
    const timer = setTimeout(() => {
      void predictPerformance(features, userRules).then((res) => {
        setPrediction(res.data);
        setApiSource(res.source);
      });
    }, 110);
    return () => clearTimeout(timer);
  }, [features, userRules]);

  const handleOptimize = useCallback(async () => {
    setOptimizing(true);
    try {
      const res = await optimizePerformance({ ...features, target_score: targetScore });
      setOptimization(res.data);
    } finally {
      setOptimizing(false);
    }
  }, [features, targetScore]);

  const applyOptimizedPlan = useCallback(() => {
    if (!optimization) return;
    const f = optimization.optimized_features;
    setFeatures({
      current_semester: features.current_semester ?? 6,
      attendance_pct: f.attendance_pct ?? features.attendance_pct,
      weekly_study_hours: f.weekly_study_hours ?? features.weekly_study_hours,
      internal_marks: f.internal_marks ?? features.internal_marks,
      assignment_completion_pct: f.assignment_completion_pct ?? features.assignment_completion_pct,
      prior_gpa: f.prior_gpa ?? features.prior_gpa,
      mock_test_avg: f.mock_test_avg ?? features.mock_test_avg,
      lab_participation_score: f.lab_participation_score ?? features.lab_participation_score,
    });
  }, [features, optimization]);

  const [benchmarkMetric, setBenchmarkMetric] = useState<
    "test_r2" | "adjusted_r2" | "mae" | "rmse" | "mape"
  >("test_r2");

  const modelComparisonData = useMemo(() => {
    return metrics.models.map((m) => {
      const label =
        m.short_name ||
        (m.name.includes("Stacking")
          ? "Stacking"
          : m.name.includes("LightGBM")
          ? "LightGBM"
          : m.name.includes("CatBoost")
          ? "CatBoost"
          : m.name.includes("XGBoost")
          ? "XGBoost"
          : m.name.includes("MLP") || m.name.includes("Neural")
          ? "Neural Net"
          : m.name.includes("Random Forest")
          ? "Random Forest"
          : "Ridge");
      const val =
        benchmarkMetric === "test_r2"
          ? m.test_r2
          : benchmarkMetric === "adjusted_r2"
          ? m.adjusted_r2 ?? m.test_r2
          : benchmarkMetric === "mae"
          ? m.mae
          : benchmarkMetric === "rmse"
          ? m.rmse
          : m.mape ?? 1.05;
      return {
        shortName: label,
        fullName: m.name,
        family: m.family || "Ensemble",
        value: Number(val.toFixed(4)),
        test_r2: m.test_r2,
        adjusted_r2: m.adjusted_r2 ?? m.test_r2,
        cv_r2_mean: m.cv_r2_mean,
        mae: m.mae,
        rmse: m.rmse,
        mape: m.mape ?? 1.05,
        isProduction: m.name.includes("Stacking"),
      };
    });
  }, [benchmarkMetric, metrics.models]);

  const shapChartData = useMemo(() => {
    if (!prediction) return [];
    return prediction.shap_values.map((item) => ({
      name: item.label,
      impact: item.impact,
      value_label: item.value_label,
      fill: item.impact >= 0 ? "#0F766E" : "#DC2626",
    }));
  }, [prediction]);

  const riskBadge =
    prediction?.risk_level === "NOMINAL"
      ? "border-emerald/30 bg-emerald-50 text-emerald"
      : prediction?.risk_level === "WATCH"
      ? "border-amber/30 bg-amber-50 text-amber-700"
      : "border-crimson/30 bg-crimson-50 text-crimson-700";

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 border-b border-hairline pb-5 md:flex-row md:items-end">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-[11px] uppercase tracking-wider text-muted">
              MOD-02 · ACADEMIC PERFORMANCE ENGINE
            </span>
            <span className="rounded border border-emerald/30 bg-emerald-50 px-2 py-0.5 font-mono text-[10px] font-medium text-emerald">
              STACKING ENSEMBLE · {metrics.dataset_rows.toLocaleString()} ROWS
            </span>
          </div>
          <h1 className="mt-1.5 text-2xl font-semibold tracking-tight text-ink">
            Academic Score Predictor &amp; Study Optimizer
          </h1>
          <p className="mt-0.5 text-xs text-muted">
            Adjust study habits to forecast your final score, inspect key drivers, and compute the minimum steps to reach your target.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {userProfile && (
            <button
              type="button"
              onClick={() => {
                setFeatures({
                  current_semester: userProfile.current_semester ?? 6,
                  attendance_pct: userProfile.attendance_pct,
                  weekly_study_hours: userProfile.weekly_study_hours,
                  internal_marks: userProfile.internal_marks,
                  assignment_completion_pct: userProfile.assignment_completion_pct,
                  prior_gpa: userProfile.prior_gpa,
                  mock_test_avg: userProfile.mock_test_avg,
                  lab_participation_score: userProfile.lab_participation_score,
                });
                setOptimization(null);
              }}
              className="rounded-pill border border-emerald/40 bg-emerald-50 px-2.5 py-1.5 text-xs font-semibold text-emerald hover:bg-emerald hover:text-surface transition-colors"
            >
              My Twin ({userProfile.name.split(" ")[0]})
            </button>
          )}
          {Object.entries(PRESETS).map(([key, preset]) => (
            <button
              key={key}
              type="button"
              onClick={() => {
                setFeatures(preset.values);
                setOptimization(null);
              }}
              className="rounded-pill border border-hairline bg-surface px-2.5 py-1.5 text-xs font-medium text-ink hover:border-ink/40"
            >
              {preset.label}
            </button>
          ))}
        </div>
      </div>

      {/* Main Two-Column Engine Workspace */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left: 7 Feature What-If Sliders */}
        <section aria-label="Feature Parameter Controls" className="instrument-card lg:col-span-5 flex flex-col">
          <div className="flex items-center justify-between border-b border-hairline px-6 py-4">
            <div className="flex items-center gap-2">
              <SlidersHorizontal className="h-4 w-4 text-emerald" />
              <h2 className="text-sm font-semibold text-ink">7-Feature Input Vector</h2>
            </div>
            <button
              type="button"
              onClick={() => {
                setFeatures(PRESETS.watch.values);
                setOptimization(null);
              }}
              aria-label="Reset feature sliders"
              className="inline-flex items-center gap-1 text-xs text-muted hover:text-ink"
            >
              <RotateCcw className="h-3 w-3" />
              Reset
            </button>
          </div>

          <div className="p-6 space-y-4 flex-1">
            {/* Current Semester Selector (Sem 1 - Sem 8) */}
            <div className="flex items-center justify-between gap-3 rounded-pill border border-hairline bg-canvas px-3 py-2">
              <span className="text-xs font-medium text-ink">Current B.Tech Semester</span>
              <select
                aria-label="Current B.Tech Semester"
                value={features.current_semester ?? 6}
                onChange={(e) =>
                  setFeatures((prev) => ({ ...prev, current_semester: Number(e.target.value) }))
                }
                className="h-7 rounded border border-hairline bg-surface px-2 font-mono text-xs font-medium text-ink focus:border-emerald focus:outline-none"
              >
                {[1, 2, 3, 4, 5, 6, 7, 8].map((sem) => (
                  <option key={sem} value={sem}>
                    Sem {sem} of 8
                  </option>
                ))}
              </select>
            </div>

            {SLIDERS.map((s) => {
              const val = features[s.key];
              return (
                <div key={s.key}>
                  <div className="mb-1.5 flex items-center justify-between text-xs">
                    <span className="font-medium text-ink">{s.label}</span>
                    <span className="font-mono font-medium tabular-nums text-ink">
                      {s.key === "prior_gpa" ? val.toFixed(2) : val.toFixed(1).replace(/\.0$/, "")}
                      {s.unit}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={s.min}
                    max={s.max}
                    step={s.step}
                    value={val}
                    onChange={(e) =>
                      setFeatures((prev) => ({
                        ...prev,
                        [s.key]: Number(e.target.value),
                      }))
                    }
                    className="meridian-slider"
                    aria-label={s.label}
                  />
                </div>
              );
            })}

            <div className="border-t border-hairline pt-3 text-[11px] text-muted">
              Engineered interactions computed automatically inside sklearn{" "}
              <code className="rounded bg-canvas px-1 font-mono text-ink">Pipeline</code>:{" "}
              <span className="font-mono text-ink">study_efficiency</span>,{" "}
              <span className="font-mono text-ink">academic_momentum</span>,{" "}
              <span className="font-mono text-ink">consistency_index</span>.
            </div>
          </div>
        </section>

        {/* Right: Prediction Telemetry, SHAP Chart, Counterfactual Optimizer */}
        <div className="lg:col-span-7 space-y-6">
          {/* Prediction Output Strip */}
          <section aria-label="Ensemble Inference Output" className="instrument-card p-6">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-hairline pb-3.5">
              <div className="flex items-center gap-2">
                <Activity className="h-4 w-4 text-emerald" />
                <span className="text-sm font-semibold text-ink">Real-Time Ensemble Inference</span>
              </div>
              <div className="flex items-center gap-2 font-mono text-[11px] tabular-nums">
                <span className="rounded border border-hairline bg-canvas px-2 py-0.5 text-ink">
                  {prediction ? `${prediction.inference_ms.toFixed(2)} ms` : "-- ms"}
                </span>
                <span className="rounded border border-hairline bg-canvas px-2 py-0.5 text-muted">
                  {apiSource === "live"
                    ? `DB Log #${prediction?.prediction_id ?? "—"}`
                    : "Local Fallback"}
                </span>
              </div>
            </div>

            <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div className="rounded-pill border border-hairline bg-canvas p-3.5">
                <div className="text-[11px] font-medium text-muted">Predicted Score &amp; CGPA</div>
                <div className="mt-1 flex items-baseline gap-2">
                  <span className="font-mono text-3xl font-semibold tabular-nums text-ink">
                    {prediction ? prediction.predicted_score.toFixed(1) : "--"}
                  </span>
                  <span className="font-mono text-xs text-emerald font-semibold tabular-nums">
                    {prediction
                      ? `(${(prediction.projected_gpa ?? prediction.predicted_score / 10).toFixed(2)} CGPA)`
                      : ""}
                  </span>
                </div>
                <div className="mt-1.5 font-mono text-[10px] tabular-nums text-muted">
                  Conformal 95% [
                  {prediction
                    ? (prediction.lower_95 ?? prediction.confidence_interval[0]).toFixed(1)
                    : "--"}
                  ,{" "}
                  {prediction
                    ? (prediction.upper_95 ?? prediction.confidence_interval[1]).toFixed(1)
                    : "--"}
                  ]
                </div>
              </div>

              <div className="rounded-pill border border-hairline bg-canvas p-3.5">
                <div className="text-[11px] font-medium text-muted">Risk Classification</div>
                <div className="mt-2">
                  <span
                    className={`inline-flex items-center gap-1 rounded border px-2 py-1 font-mono text-xs font-semibold ${riskBadge}`}
                  >
                    {prediction?.risk_level === "NOMINAL" ? (
                      <CheckCircle2 className="h-3.5 w-3.5" />
                    ) : (
                      <AlertTriangle className="h-3.5 w-3.5" />
                    )}
                    {prediction?.risk_level ?? "LOADING"}
                  </span>
                </div>
                <div className="mt-2 font-mono text-[10px] tabular-nums text-muted">
                  Cutoffs: ≥{userRules?.low_risk_min ?? 82} NOMINAL · &lt;{userRules?.at_risk_max ?? 65} AT_RISK
                </div>
              </div>

              <div className="rounded-pill border border-hairline bg-canvas p-3.5">
                <div className="text-[11px] font-medium text-muted">IsolationForest Drift</div>
                <div className="mt-2">
                  {prediction?.anomaly_drift ? (
                    <span className="inline-flex items-center gap-1 rounded border border-crimson/30 bg-crimson-50 px-2 py-1 font-mono text-xs font-semibold text-crimson-700">
                      <AlertTriangle className="h-3.5 w-3.5" />
                      ANOMALY_DRIFT
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 rounded border border-emerald/30 bg-emerald-50 px-2 py-1 font-mono text-xs font-semibold text-emerald">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      IN-DISTRIBUTION
                    </span>
                  )}
                </div>
                <div className="mt-2 font-mono text-[10px] tabular-nums text-muted">
                  Decision Score: {prediction ? prediction.anomaly_score.toFixed(4) : "--"}
                </div>
              </div>
            </div>

            {prediction?.rule_alerts && prediction.rule_alerts.length > 0 && (
              <div className="mt-3 rounded-pill border border-amber/40 bg-amber-50 px-3.5 py-2 text-xs text-amber-800">
                <span className="font-mono text-[10px] font-semibold uppercase mr-2">
                  Custom Rule Breach:
                </span>
                {prediction.rule_alerts.join(" · ")}
              </div>
            )}
          </section>

          {/* SHAP Positive/Negative Impact Horizontal Bar Chart */}
          <section aria-label="SHAP Feature Attribution" className="instrument-card p-6">
            <div className="flex items-center justify-between border-b border-hairline pb-3.5">
              <div>
                <h2 className="text-sm font-semibold text-ink">
                  SHAP Feature Attribution (vs Cohort Baseline)
                </h2>
                <p className="text-[11px] text-muted">
                  Exact score contribution in points. Deep Emerald pushes above baseline; Crimson pulls below.
                </p>
              </div>
              <span className="font-mono text-[11px] tabular-nums text-muted">
                Δ Total{" "}
                {prediction
                  ? `${prediction.predicted_score - prediction.baseline_score >= 0 ? "+" : ""}${(
                      prediction.predicted_score - prediction.baseline_score
                    ).toFixed(2)}`
                  : "--"}
              </span>
            </div>

            <div className="mt-4 h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={shapChartData}
                  layout="vertical"
                  margin={{ top: 4, right: 24, left: 20, bottom: 4 }}
                >
                  <CartesianGrid stroke="#E6E4DF" strokeDasharray="3 3" horizontal={false} />
                  <XAxis
                    type="number"
                    tick={{ fill: "#6B6A66", fontSize: 11 }}
                    axisLine={{ stroke: "#E6E4DF" }}
                    tickLine={false}
                  />
                  <YAxis
                    type="category"
                    dataKey="name"
                    width={145}
                    tick={{ fill: "#141413", fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <ReferenceLine x={0} stroke="#141413" strokeOpacity={0.35} />
                  <Tooltip
                    formatter={(value: number) => [`${value >= 0 ? "+" : ""}${value.toFixed(3)} pts`, "SHAP Impact"]}
                    contentStyle={{
                      backgroundColor: "#FFFFFF",
                      borderColor: "#E6E4DF",
                      borderRadius: "6px",
                      fontSize: "12px",
                    }}
                  />
                  <Bar dataKey="impact" radius={[3, 3, 3, 3]} barSize={16}>
                    {shapChartData.map((entry) => (
                      <Cell key={entry.name} fill={entry.fill} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </section>

          {/* Counterfactual What-If Optimizer */}
          <section aria-label="Study Plan Auto-Optimizer" className="instrument-card p-6">
            <div className="flex flex-col justify-between gap-3 border-b border-hairline pb-4 sm:flex-row sm:items-center">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <Sparkles className="h-4 w-4 text-emerald shrink-0" />
                  <h2 className="text-sm font-semibold text-ink">
                    Study Plan Auto-Optimizer
                  </h2>
                </div>
                <p className="mt-0.5 text-[11px] text-muted">
                  Calculates the smallest habit adjustments needed to hit your target score.
                </p>
              </div>

              <div className="flex items-center gap-2 shrink-0 flex-wrap sm:flex-nowrap">
                <select
                  aria-label="Optimization Target Score"
                  value={targetScore}
                  onChange={(e) => setTargetScore(Number(e.target.value))}
                  className="h-9 rounded-pill border border-hairline bg-canvas px-2.5 font-mono text-xs text-ink focus:border-emerald focus:outline-none shrink-0"
                >
                  {userRules?.target_readiness_goal &&
                    ![85, 90, 94].includes(Math.round(userRules.target_readiness_goal)) && (
                      <option value={Math.round(userRules.target_readiness_goal)}>
                        Custom Goal {Math.round(userRules.target_readiness_goal)}%
                      </option>
                    )}
                  <option value={85}>Target 85%</option>
                  <option value={90}>Target 90%</option>
                  <option value={94}>Target 94%</option>
                </select>

                <button
                  type="button"
                  onClick={() => void handleOptimize()}
                  disabled={optimizing}
                  className="inline-flex h-9 items-center justify-center gap-1.5 rounded-pill bg-emerald px-3.5 text-xs font-medium text-surface hover:bg-emerald-800 disabled:opacity-60 whitespace-nowrap shrink-0"
                >
                  {optimizing ? "Optimizing..." : `Auto-Optimize to ${targetScore}%+`}
                </button>
              </div>
            </div>

            {!optimization ? (
              <div className="mt-4 rounded-pill border border-dashed border-hairline bg-canvas px-4 py-4 text-xs text-muted">
                Click <span className="font-semibold text-ink">Auto-Optimize to {targetScore}%+</span>{" "}
                to solve for the minimal counterfactual intervention across attendance, study hours,
                assignments, and mock performance.
              </div>
            ) : (
              <div className="mt-4 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-pill border border-emerald/25 bg-emerald-50/70 px-4 py-3">
                  <div className="flex items-center gap-4 font-mono text-xs tabular-nums">
                    <div>
                      <span className="text-muted">CURRENT </span>
                      <span className="font-semibold text-ink">
                        {optimization.current_score.toFixed(1)}%
                      </span>
                    </div>
                    <ArrowRight className="h-3.5 w-3.5 text-emerald" />
                    <div>
                      <span className="text-muted">OPTIMIZED </span>
                      <span className="font-semibold text-emerald">
                        {optimization.optimized_score.toFixed(1)}%
                      </span>
                    </div>
                  </div>

                  {optimization.deltas.length > 0 && (
                    <button
                      type="button"
                      onClick={applyOptimizedPlan}
                      className="rounded-pill border border-emerald bg-surface px-3 py-1 text-xs font-semibold text-emerald hover:bg-emerald hover:text-surface transition-colors"
                    >
                      Apply Optimal Plan
                    </button>
                  )}
                </div>

                {optimization.deltas.length === 0 ? (
                  <div className="text-xs font-medium text-emerald">
                    Student already meets or exceeds the {optimization.target_score.toFixed(0)}% target.
                  </div>
                ) : (
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {optimization.deltas.map((d) => (
                      <div
                        key={d.feature}
                        className="flex items-center justify-between rounded-pill border border-hairline bg-canvas px-3 py-2 text-xs"
                      >
                        <div>
                          <div className="font-medium text-ink">{d.label}</div>
                          <div className="font-mono text-[10px] tabular-nums text-muted">
                            {d.from_value} → {d.to_value}
                          </div>
                        </div>
                        <span className="rounded border border-emerald/30 bg-emerald-50 px-2 py-0.5 font-mono text-[11px] font-semibold tabular-nums text-emerald">
                          {d.delta_label}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </section>
        </div>
      </div>

      {/* Interactive Model & Algorithm Comparison + Collapsible Full Table */}
      <section
        id="model-benchmarks"
        aria-label="Model and Algorithm Comparison"
        className="instrument-card overflow-hidden"
      >
        <div className="flex flex-col justify-between gap-4 border-b border-hairline px-6 py-4 sm:flex-row sm:items-center">
          <div>
            <div className="flex items-center gap-2">
              <Cpu className="h-4 w-4 text-emerald shrink-0" />
              <h2 className="text-sm font-semibold text-ink">
                Model &amp; Algorithm Comparison (7 Benchmarked Architectures)
              </h2>
            </div>
            <p className="mt-0.5 text-[11px] text-muted">
              80/20 holdout evaluation + 5-Fold CV · Production Meta-Learner: XGBoost + LightGBM + CatBoost + MLP → RidgeCV
            </p>
          </div>

          <div
            className="inline-flex flex-wrap rounded-pill border border-hairline bg-canvas p-0.5 font-mono text-[11px]"
            role="tablist"
            aria-label="Benchmark Metric Selector"
          >
            {(
              [
                { id: "test_r2", label: "Test R²" },
                { id: "adjusted_r2", label: "Adj R²" },
                { id: "mae", label: "MAE" },
                { id: "rmse", label: "RMSE" },
                { id: "mape", label: "MAPE %" },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={benchmarkMetric === tab.id}
                onClick={() => setBenchmarkMetric(tab.id)}
                className={`rounded-[5px] px-2.5 py-1 transition-colors ${
                  benchmarkMetric === tab.id
                    ? "bg-ink text-surface font-semibold"
                    : "text-muted hover:text-ink"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="p-6">
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={modelComparisonData}
                margin={{ top: 8, right: 16, left: 0, bottom: 8 }}
              >
                <CartesianGrid stroke="#E6E4DF" strokeDasharray="3 3" vertical={false} />
                <XAxis
                  dataKey="shortName"
                  interval={0}
                  tick={{ fill: "#141413", fontSize: 11 }}
                  axisLine={{ stroke: "#E6E4DF" }}
                  tickLine={false}
                />
                <YAxis
                  domain={
                    benchmarkMetric === "test_r2" || benchmarkMetric === "adjusted_r2"
                      ? [0.985, 1.0]
                      : [0, "auto"]
                  }
                  tick={{ fill: "#6B6A66", fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  content={({ active, payload }) => {
                    if (!active || !payload?.length) return null;
                    const row = payload[0].payload as (typeof modelComparisonData)[number];
                    return (
                      <div className="rounded-panel border border-hairline bg-surface p-3 text-xs shadow-sm">
                        <div className="font-semibold text-ink">{row.fullName}</div>
                        <div className="text-[10px] font-mono uppercase text-muted mb-1.5">
                          {row.family}
                        </div>
                        <div className="grid grid-cols-2 gap-x-4 gap-y-1 font-mono text-[11px] tabular-nums">
                          <span className="text-muted">Test R²:</span>
                          <span className="font-semibold text-emerald">{row.test_r2.toFixed(4)}</span>
                          <span className="text-muted">Adj R²:</span>
                          <span className="text-ink">{row.adjusted_r2.toFixed(4)}</span>
                          <span className="text-muted">5-Fold CV R²:</span>
                          <span className="text-ink">{row.cv_r2_mean.toFixed(4)}</span>
                          <span className="text-muted">MAE / RMSE:</span>
                          <span className="text-ink">
                            {row.mae.toFixed(3)} / {row.rmse.toFixed(3)}
                          </span>
                          <span className="text-muted">MAPE:</span>
                          <span className="text-ink">{row.mape.toFixed(2)}%</span>
                        </div>
                      </div>
                    );
                  }}
                />
                <Bar dataKey="value" radius={[4, 4, 0, 0]} barSize={36}>
                  {modelComparisonData.map((entry) => (
                    <Cell
                      key={entry.shortName}
                      fill={entry.isProduction ? "#0F766E" : "#9CA3AF"}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setShowBenchmarks((prev) => !prev)}
          aria-expanded={showBenchmarks}
          className="flex w-full items-center justify-between border-t border-hairline bg-canvas/50 px-6 py-3 text-left hover:bg-canvas"
        >
          <div className="flex items-center gap-2.5">
            <span className="text-xs font-semibold text-ink">
              {showBenchmarks ? "Hide Detailed Benchmark Matrix" : "View Detailed Benchmark Matrix"}
            </span>
            <span className="hidden rounded border border-hairline bg-surface px-2 py-0.5 font-mono text-[10px] tabular-nums text-muted sm:inline">
              {metrics.dataset_rows.toLocaleString()} Rows · Conformal q95 ±
              {(metrics.conformal_q95 ?? 1.82).toFixed(2)}
            </span>
          </div>
          {showBenchmarks ? (
            <ChevronUp className="h-4 w-4 text-muted" />
          ) : (
            <ChevronDown className="h-4 w-4 text-muted" />
          )}
        </button>

        {showBenchmarks && (
          <div className="border-t border-hairline overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-canvas font-mono text-[10px] uppercase tracking-wider text-muted border-b border-hairline">
                <tr>
                  <th className="px-6 py-2.5">Model Architecture</th>
                  <th className="px-4 py-2.5 text-right">Test R²</th>
                  <th className="px-4 py-2.5 text-right">Adj R²</th>
                  <th className="px-4 py-2.5 text-right">5-Fold CV R²</th>
                  <th className="px-4 py-2.5 text-right">MAE</th>
                  <th className="px-4 py-2.5 text-right">RMSE</th>
                  <th className="px-4 py-2.5 text-right">MAPE</th>
                  <th className="px-6 py-2.5 text-right">Train Time</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-hairline">
                {metrics.models.map((m) => {
                  const isActive = m.name.includes("Stacking");
                  return (
                    <tr key={m.name} className={isActive ? "bg-emerald-50/40" : "bg-surface"}>
                      <td className="px-6 py-3 font-medium text-ink">
                        <div className="flex items-center gap-2">
                          <span>{m.name}</span>
                          {isActive && (
                            <span className="rounded border border-emerald/30 bg-emerald-50 px-1.5 py-0.5 font-mono text-[9px] font-semibold uppercase text-emerald">
                              PRODUCTION
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-right font-mono font-semibold tabular-nums text-ink">
                        {m.test_r2.toFixed(4)}
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums text-ink">
                        {(m.adjusted_r2 ?? m.test_r2).toFixed(4)}
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums text-ink">
                        {m.cv_r2_mean.toFixed(4)}{" "}
                        <span className="text-[10px] text-muted">±{m.cv_r2_std.toFixed(4)}</span>
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums text-ink">
                        {m.mae.toFixed(3)}
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums text-ink">
                        {m.rmse.toFixed(3)}
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums text-ink">
                        {(m.mape ?? 1.05).toFixed(2)}%
                      </td>
                      <td className="px-6 py-3 text-right font-mono tabular-nums text-muted">
                        {m.train_time_s.toFixed(2)}s
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Contextual Next Step Guided Bar */}
      <section
        aria-label="Recommended Next Step"
        className="flex flex-col items-start justify-between gap-3 rounded-panel border border-hairline bg-surface px-6 py-4 sm:flex-row sm:items-center"
      >
        <div>
          <div className="font-mono text-[10px] font-semibold uppercase tracking-wider text-muted">
            NEXT STEP IN GUIDED WORKFLOW · STEP 2 OF 4
          </div>
          <p className="mt-0.5 text-xs text-ink">
            Academic baseline set — audit your PDF resume against your target engineering role next.
          </p>
        </div>
        <Link
          href="/resume"
          className="inline-flex h-9 items-center gap-2 rounded-pill bg-emerald px-4 text-xs font-medium text-surface hover:bg-emerald-800 whitespace-nowrap shrink-0 transition-colors"
        >
          <span>Scan Resume for Target Role</span>
          <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </section>
    </div>
  );
}
