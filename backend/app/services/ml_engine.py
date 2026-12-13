"""ML inference, SHAP attribution, IsolationForest anomaly detection, and counterfactual optimizer."""

from __future__ import annotations

import json
import os
import sys
import time
from pathlib import Path
from typing import Any

os.environ.setdefault("LOKY_MAX_CPU_COUNT", "4")

import joblib
import numpy as np
import pandas as pd

BACKEND_DIR = Path(__file__).resolve().parents[2]
MONOREPO_ROOT = BACKEND_DIR.parent
ML_DIR = MONOREPO_ROOT / "ml"

if str(MONOREPO_ROOT) not in sys.path:
    sys.path.insert(0, str(MONOREPO_ROOT))

from ml.features import CORE_FEATURES  # noqa: E402

FEATURE_LABELS: dict[str, str] = {
    "attendance_pct": "Attendance (%)",
    "weekly_study_hours": "Weekly Study Hours",
    "internal_marks": "Internal Marks",
    "assignment_completion_pct": "Assignment Completion",
    "prior_gpa": "Prior CGPA (0–10)",
    "mock_test_avg": "Mock Test Avg",
    "lab_participation_score": "Lab Participation",
}

FEATURE_UNITS: dict[str, str] = {
    "attendance_pct": "%",
    "weekly_study_hours": " hrs/wk",
    "internal_marks": " pts",
    "assignment_completion_pct": "%",
    "prior_gpa": " CGPA",
    "mock_test_avg": " pts",
    "lab_participation_score": " pts",
}


class MeridianMLEngine:
    """Loads trained Stacking Ensemble, IsolationForest, and benchmark metrics."""

    def __init__(self) -> None:
        self._model = None
        self._anomaly_model = None
        self._metrics: dict[str, Any] | None = None

    def _ensure_loaded(self) -> None:
        if self._model is None:
            model_path = ML_DIR / "student_model.pkl"
            anomaly_path = ML_DIR / "anomaly_model.pkl"
            metrics_path = ML_DIR / "model_metrics.json"
            if not model_path.exists() or not anomaly_path.exists() or not metrics_path.exists():
                raise FileNotFoundError(
                    f"Trained ML artifacts missing in {ML_DIR}. Run python ml/train_model.py first."
                )
            self._model = joblib.load(model_path)
            self._anomaly_model = joblib.load(anomaly_path)
            self._metrics = json.loads(metrics_path.read_text(encoding="utf-8"))

    def get_metrics(self) -> dict[str, Any]:
        self._ensure_loaded()
        assert self._metrics is not None
        return self._metrics

    def _to_frame(self, features: dict[str, float]) -> pd.DataFrame:
        return pd.DataFrame([{col: float(features[col]) for col in CORE_FEATURES}])

    def predict(self, features: dict[str, float]) -> dict[str, Any]:
        """Run Stacking Ensemble inference, 95% conformal interval, IsolationForest drift, and SHAP values."""
        self._ensure_loaded()
        assert self._model is not None
        assert self._anomaly_model is not None
        assert self._metrics is not None

        t0 = time.perf_counter()

        df = self._to_frame(features)
        pred_score = float(np.clip(self._model.predict(df)[0], 0.0, 100.0))

        # Distribution-free 95% Conformal Prediction interval calibrated from OOF residuals
        residual_std = float(self._metrics.get("residual_std", 0.95))
        conformal_q95 = float(self._metrics.get("conformal_q95", 1.96 * residual_std))
        lower_95 = round(max(0.0, pred_score - conformal_q95), 2)
        upper_95 = round(min(100.0, pred_score + conformal_q95), 2)

        # IsolationForest Cohort Risk Drift detection
        iso_pred = int(self._anomaly_model.predict(df)[0])
        anomaly_score = float(self._anomaly_model.decision_function(df)[0])
        anomaly_drift = iso_pred == -1

        # Fast interventional SHAP attribution (average of baseline-to-x marginal steps)
        baseline = self._metrics["baseline_input"]
        baseline_pred = float(self._metrics["baseline_prediction"])

        # Compute symmetric 2-point path Shapley approximation in a single batched predict call
        batch_rows: list[dict[str, float]] = []
        for col in CORE_FEATURES:
            # Forward marginal: baseline with col set to target
            row_fwd = dict(baseline)
            row_fwd[col] = float(features[col])
            batch_rows.append(row_fwd)
            # Backward marginal: target with col reset to baseline
            row_bwd = {k: float(features[k]) for k in CORE_FEATURES}
            row_bwd[col] = float(baseline[col])
            batch_rows.append(row_bwd)

        batch_df = pd.DataFrame(batch_rows, columns=CORE_FEATURES)
        batch_preds = self._model.predict(batch_df)

        raw_contribs: list[float] = []
        for idx in range(len(CORE_FEATURES)):
            pred_fwd = float(batch_preds[2 * idx])
            pred_bwd = float(batch_preds[2 * idx + 1])
            phi = 0.5 * ((pred_fwd - baseline_pred) + (pred_score - pred_bwd))
            raw_contribs.append(phi)

        # Exact additivity calibration so sum(shap_values) == pred_score - baseline_pred
        total_delta = pred_score - baseline_pred
        raw_sum = sum(raw_contribs)
        abs_sum = sum(abs(c) for c in raw_contribs)
        if abs_sum > 1e-6:
            diff = total_delta - raw_sum
            calibrated = [c + diff * (abs(c) / abs_sum) for c in raw_contribs]
        else:
            calibrated = raw_contribs

        shap_items = []
        for col, impact in zip(CORE_FEATURES, calibrated):
            val = float(features[col])
            unit = FEATURE_UNITS[col]
            shap_items.append(
                {
                    "feature": col,
                    "label": FEATURE_LABELS[col],
                    "value": round(val, 2),
                    "value_label": f"{val:.1f}{unit}" if col != "prior_gpa" else f"{val:.2f}{unit}",
                    "impact": round(float(impact), 3),
                    "direction": "positive" if impact >= 0 else "negative",
                }
            )

        shap_items.sort(key=lambda item: abs(item["impact"]), reverse=True)

        if pred_score >= 82.0:
            risk_level = "NOMINAL"
        elif pred_score >= 70.0:
            risk_level = "WATCH"
        else:
            risk_level = "AT_RISK"

        inference_ms = round((time.perf_counter() - t0) * 1000.0, 2)

        return {
            "predicted_score": round(pred_score, 2),
            "projected_gpa": round(pred_score / 10.0, 2),
            "baseline_score": round(baseline_pred, 2),
            "confidence_interval": [lower_95, upper_95],
            "lower_95": lower_95,
            "upper_95": upper_95,
            "conformal_q95": round(conformal_q95, 3),
            "risk_level": risk_level,
            "anomaly_drift": anomaly_drift,
            "anomaly_score": round(anomaly_score, 4),
            "inference_ms": inference_ms,
            "shap_values": shap_items,
        }

    def optimize_to_target(
        self,
        features: dict[str, float],
        target_score: float = 90.0,
    ) -> dict[str, Any]:
        """Counterfactual What-If optimizer finding minimum realistic habit adjustments to hit target_score."""
        self._ensure_loaded()
        assert self._model is not None

        t0 = time.perf_counter()
        current = {k: float(features[k]) for k in CORE_FEATURES}
        current_pred = float(np.clip(self._model.predict(self._to_frame(current))[0], 0.0, 100.0))

        if current_pred >= target_score:
            return {
                "current_score": round(current_pred, 2),
                "target_score": round(target_score, 2),
                "optimized_score": round(current_pred, 2),
                "target_achieved": True,
                "optimized_features": current,
                "deltas": [],
                "inference_ms": round((time.perf_counter() - t0) * 1000.0, 2),
            }

        # Controllable levers with realistic upper bounds and step sizes (prior_gpa stays fixed)
        levers = [
            ("attendance_pct", 2.5, 98.0, 1.0, "%"),
            ("weekly_study_hours", 2.0, 38.0, 0.85, " hrs/wk"),
            ("assignment_completion_pct", 3.0, 99.0, 1.0, "%"),
            ("mock_test_avg", 3.0, 96.0, 1.25, " pts"),
            ("lab_participation_score", 3.0, 98.0, 1.1, " pts"),
            ("internal_marks", 2.5, 96.0, 1.4, " pts"),
        ]

        candidate = dict(current)
        best_pred = current_pred

        # Greedy minimum-effort coordinate ascent up to 24 steps
        for _ in range(24):
            if best_pred >= target_score:
                break

            trial_rows: list[dict[str, float]] = []
            trial_meta: list[tuple[str, float, float]] = []

            for key, step, max_val, effort_weight, _unit in levers:
                if candidate[key] >= max_val - 1e-6:
                    continue
                next_val = min(max_val, round(candidate[key] + step, 2))
                row = dict(candidate)
                row[key] = next_val
                trial_rows.append(row)
                trial_meta.append((key, next_val, effort_weight))

            if not trial_rows:
                break

            preds = self._model.predict(pd.DataFrame(trial_rows, columns=CORE_FEATURES))

            best_efficiency = -1.0
            best_choice: tuple[str, float, float] | None = None

            for (key, next_val, effort_weight), new_pred in zip(trial_meta, preds):
                gain = float(new_pred) - best_pred
                efficiency = gain / effort_weight
                if efficiency > best_efficiency:
                    best_efficiency = efficiency
                    best_choice = (key, next_val, float(new_pred))

            if best_choice is None or best_choice[2] <= best_pred + 1e-4:
                break

            chosen_key, chosen_val, chosen_pred = best_choice
            candidate[chosen_key] = chosen_val
            best_pred = min(100.0, chosen_pred)

        deltas = []
        for key, _step, _max_val, _weight, unit in levers:
            diff = round(candidate[key] - current[key], 2)
            if diff > 0.01:
                deltas.append(
                    {
                        "feature": key,
                        "label": FEATURE_LABELS[key],
                        "from_value": round(current[key], 2),
                        "to_value": round(candidate[key], 2),
                        "delta": diff,
                        "delta_label": f"+{diff:.1f}{unit}" if diff % 1 != 0 else f"+{int(diff)}{unit}",
                    }
                )

        return {
            "current_score": round(current_pred, 2),
            "target_score": round(target_score, 2),
            "optimized_score": round(best_pred, 2),
            "target_achieved": best_pred >= target_score,
            "optimized_features": {k: round(v, 2) for k, v in candidate.items()},
            "deltas": deltas,
            "inference_ms": round((time.perf_counter() - t0) * 1000.0, 2),
        }


ml_engine = MeridianMLEngine()
