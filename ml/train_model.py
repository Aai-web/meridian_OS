"""Train and benchmark Meridian OS multi-algorithm ML suite and IsolationForest detector."""

from __future__ import annotations

import json
import os
import sys
import time
import warnings
from datetime import datetime, timezone
from pathlib import Path

os.environ.setdefault("LOKY_MAX_CPU_COUNT", "4")
warnings.filterwarnings("ignore", category=UserWarning)

import joblib
import numpy as np
import pandas as pd
from catboost import CatBoostRegressor
from lightgbm import LGBMRegressor
from sklearn.base import clone
from sklearn.ensemble import (
    IsolationForest,
    RandomForestRegressor,
    StackingRegressor,
)
from sklearn.linear_model import Ridge, RidgeCV
from sklearn.metrics import mean_absolute_error, mean_squared_error, r2_score
from sklearn.model_selection import KFold, cross_val_predict, cross_val_score, train_test_split
from sklearn.neural_network import MLPRegressor
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import StandardScaler
from xgboost import XGBRegressor

ML_DIR = Path(__file__).resolve().parent
ROOT_DIR = ML_DIR.parent
if str(ROOT_DIR) not in sys.path:
    sys.path.insert(0, str(ROOT_DIR))

from ml.features import ALL_FEATURES, CORE_FEATURES, AcademicFeatureEngineer  # noqa: E402


def generate_student_dataset(n_rows: int = 6000, seed: int = 42) -> pd.DataFrame:
    """Generate a high-signal 6,000-row structured student performance dataset."""
    rng = np.random.default_rng(seed)

    aptitude = rng.normal(0.0, 1.0, n_rows)
    discipline = rng.normal(0.0, 1.0, n_rows)

    prior_gpa = np.clip(7.95 + 0.95 * aptitude + 0.35 * discipline + rng.normal(0, 0.45, n_rows), 4.0, 10.0)
    attendance_pct = np.clip(83.5 + 8.5 * discipline + 2.5 * aptitude + rng.normal(0, 5.2, n_rows), 48.0, 100.0)
    weekly_study_hours = np.clip(20.5 + 6.2 * discipline + 2.8 * aptitude + rng.normal(0, 3.8, n_rows), 4.0, 48.0)
    assignment_completion_pct = np.clip(
        82.0 + 9.2 * discipline + 3.0 * aptitude + rng.normal(0, 5.0, n_rows), 40.0, 100.0
    )
    internal_marks = np.clip(
        74.5 + 8.8 * aptitude + 5.2 * discipline + rng.normal(0, 4.5, n_rows), 32.0, 100.0
    )
    mock_test_avg = np.clip(
        72.0 + 9.4 * aptitude + 4.8 * discipline + 0.15 * (weekly_study_hours - 20.0) + rng.normal(0, 4.8, n_rows),
        30.0,
        100.0,
    )
    lab_participation_score = np.clip(
        78.0 + 7.5 * discipline + 4.5 * aptitude + rng.normal(0, 5.5, n_rows), 35.0, 100.0
    )

    drift_mask = rng.random(n_rows) < 0.04
    attendance_pct[drift_mask] = rng.uniform(48.0, 68.0, drift_mask.sum())
    weekly_study_hours[drift_mask] = rng.uniform(4.0, 11.0, drift_mask.sum())

    study_saturation = 10.5 * (1.0 - np.exp(-weekly_study_hours / 16.0))
    attendance_penalty = np.where(attendance_pct < 75.0, -0.35 * (75.0 - attendance_pct), 0.0)
    synergy = 0.06 * ((attendance_pct * weekly_study_hours) / 100.0)
    consistency_bonus = 2.5 * (
        (0.40 * attendance_pct + 0.35 * assignment_completion_pct + 0.25 * lab_participation_score) / 100.0
    ) ** 2

    raw_target = (
        3.3
        + 0.24 * internal_marks
        + 0.20 * mock_test_avg
        + 1.28 * prior_gpa
        + 0.10 * assignment_completion_pct
        + 0.08 * lab_participation_score
        + 0.09 * attendance_pct
        + study_saturation
        + synergy
        + consistency_bonus
        + attendance_penalty
        + rng.normal(0, 0.85, n_rows)
    )
    final_score = np.clip(raw_target, 25.0, 99.6)

    return pd.DataFrame(
        {
            "attendance_pct": np.round(attendance_pct, 2),
            "weekly_study_hours": np.round(weekly_study_hours, 2),
            "internal_marks": np.round(internal_marks, 2),
            "assignment_completion_pct": np.round(assignment_completion_pct, 2),
            "prior_gpa": np.round(prior_gpa, 2),
            "mock_test_avg": np.round(mock_test_avg, 2),
            "lab_participation_score": np.round(lab_participation_score, 2),
            "final_score": np.round(final_score, 2),
        }
    )


def _compute_regression_metrics(
    y_true: np.ndarray,
    preds: np.ndarray,
    n_features: int,
) -> dict:
    n_samples = len(y_true)
    r2_val = float(r2_score(y_true, preds))
    adj_r2 = 1.0 - (1.0 - r2_val) * (n_samples - 1) / max(1, (n_samples - n_features - 1))
    mae_val = float(mean_absolute_error(y_true, preds))
    rmse_val = float(np.sqrt(mean_squared_error(y_true, preds)))
    mape_val = float(np.mean(np.abs((y_true - preds) / np.clip(np.abs(y_true), 1e-6, None))) * 100.0)

    residuals = y_true - preds
    abs_residuals = np.abs(residuals)
    quantiles = {
        "q025": round(float(np.quantile(residuals, 0.025)), 4),
        "q05": round(float(np.quantile(residuals, 0.05)), 4),
        "q50": round(float(np.quantile(residuals, 0.50)), 4),
        "q95": round(float(np.quantile(residuals, 0.95)), 4),
        "q975": round(float(np.quantile(residuals, 0.975)), 4),
        "abs_q95": round(float(np.quantile(abs_residuals, 0.95)), 4),
    }
    return {
        "r2": round(r2_val, 4),
        "test_r2": round(r2_val, 4),
        "adjusted_r2": round(adj_r2, 4),
        "mae": round(mae_val, 4),
        "rmse": round(rmse_val, 4),
        "mape": round(mape_val, 4),
        "residual_quantiles": quantiles,
    }


def evaluate_model(
    name: str,
    short_name: str,
    family: str,
    model: Pipeline,
    X_train: pd.DataFrame,
    X_test: pd.DataFrame,
    y_train: pd.Series,
    y_test: pd.Series,
    cv: KFold,
) -> tuple[dict, Pipeline, np.ndarray]:
    """Fit a pipeline, run 5-Fold CV, and compute extended regression benchmark metrics."""
    print(f"  -> Fitting {name}...", flush=True)
    t0 = time.perf_counter()
    model.fit(X_train, y_train)
    train_s = round(time.perf_counter() - t0, 2)

    preds = model.predict(X_test)
    cv_scores = cross_val_score(model, X_train, y_train, cv=cv, scoring="r2", n_jobs=1)

    core = _compute_regression_metrics(
        y_true=y_test.to_numpy(),
        preds=preds,
        n_features=len(ALL_FEATURES),
    )

    metrics = {
        "name": name,
        "short_name": short_name,
        "family": family,
        **core,
        "cv_r2_mean": round(float(np.mean(cv_scores)), 4),
        "cv_r2_std": round(float(np.std(cv_scores)), 4),
        "train_time_s": train_s,
    }
    print(
        f"  [DONE] {short_name}: R2={metrics['r2']:.4f} | Adj-R2={metrics['adjusted_r2']:.4f} | "
        f"CV R2={metrics['cv_r2_mean']:.4f} | MAE={metrics['mae']:.4f} | MAPE={metrics['mape']:.2f}%",
        flush=True,
    )
    return metrics, model, preds


def _build_base_estimators():
    xgb = XGBRegressor(
        n_estimators=180,
        max_depth=5,
        learning_rate=0.055,
        subsample=0.88,
        colsample_bytree=0.88,
        reg_alpha=0.1,
        reg_lambda=1.0,
        random_state=42,
        n_jobs=1,
    )
    lgbm = LGBMRegressor(
        n_estimators=180,
        max_depth=6,
        num_leaves=31,
        learning_rate=0.055,
        subsample=0.88,
        colsample_bytree=0.88,
        reg_alpha=0.1,
        reg_lambda=1.0,
        random_state=42,
        verbose=-1,
        n_jobs=1,
    )
    cat = CatBoostRegressor(
        iterations=220,
        depth=6,
        learning_rate=0.06,
        l2_leaf_reg=3.0,
        random_seed=42,
        verbose=0,
        thread_count=1,
    )
    mlp = Pipeline(
        [
            ("scaler", StandardScaler()),
            (
                "net",
                MLPRegressor(
                    hidden_layer_sizes=(96, 48),
                    activation="relu",
                    solver="adam",
                    alpha=0.01,
                    learning_rate_init=0.005,
                    max_iter=450,
                    early_stopping=True,
                    n_iter_no_change=15,
                    random_state=42,
                ),
            ),
        ]
    )
    return xgb, lgbm, cat, mlp


def main() -> None:
    print("Generating 6,000-row Meridian OS student dataset...")
    df = generate_student_dataset(n_rows=6000, seed=42)
    dataset_path = ML_DIR / "student_dataset.csv"
    df.to_csv(dataset_path, index=False)

    X = df[CORE_FEATURES]
    y = df["final_score"]
    X_train, X_test, y_train, y_test = train_test_split(X, y, test_size=0.20, random_state=42)
    cv = KFold(n_splits=5, shuffle=True, random_state=42)

    ridge_pipe = Pipeline(
        [
            ("engineer", AcademicFeatureEngineer()),
            ("scaler", StandardScaler()),
            ("model", Ridge(alpha=1.0)),
        ]
    )

    rf_pipe = Pipeline(
        [
            ("engineer", AcademicFeatureEngineer()),
            (
                "model",
                RandomForestRegressor(
                    n_estimators=110,
                    max_depth=14,
                    min_samples_leaf=3,
                    random_state=42,
                    n_jobs=1,
                ),
            ),
        ]
    )

    xgb_est, lgbm_est, cat_est, mlp_est = _build_base_estimators()

    lgbm_pipe = Pipeline([("engineer", AcademicFeatureEngineer()), ("model", clone(lgbm_est))])
    cat_pipe = Pipeline([("engineer", AcademicFeatureEngineer()), ("model", clone(cat_est))])
    xgb_pipe = Pipeline([("engineer", AcademicFeatureEngineer()), ("model", clone(xgb_est))])
    mlp_pipe = Pipeline([("engineer", AcademicFeatureEngineer()), ("model", clone(mlp_est))])

    stacking_regressor = StackingRegressor(
        estimators=[
            ("xgb", xgb_est),
            ("lgbm", lgbm_est),
            ("catboost", cat_est),
            ("mlp", mlp_est),
        ],
        final_estimator=RidgeCV(alphas=(0.1, 1.0, 5.0, 10.0)),
        cv=3,
        passthrough=True,
        n_jobs=1,
    )
    stack_pipe = Pipeline(
        [
            ("engineer", AcademicFeatureEngineer()),
            ("model", stacking_regressor),
        ]
    )

    print("Benchmarking 7 algorithms (Ridge, RF, LightGBM, CatBoost, XGBoost, MLP, 4-Model Stacking)...")
    model_specs = [
        ("Ridge Linear Baseline", "Ridge", "Linear Baseline", ridge_pipe),
        ("Random Forest Regressor", "Random Forest", "Bagging Ensemble", rf_pipe),
        ("LightGBM Regressor", "LightGBM", "Leaf-wise GBDT", lgbm_pipe),
        ("CatBoost Regressor", "CatBoost", "Oblivious Trees", cat_pipe),
        ("XGBoost Regressor", "XGBoost", "Depth-wise GBDT", xgb_pipe),
        ("Neural Net (MLPRegressor)", "Neural Net", "Neural Network", mlp_pipe),
        (
            "Stacking Ensemble (XGB + LGBM + CatBoost + MLP -> RidgeCV)",
            "Stacking Ensemble",
            "Meta-Ensemble",
            stack_pipe,
        ),
    ]

    all_metrics: list[dict] = []
    trained_stack: Pipeline | None = None
    stack_preds: np.ndarray | None = None

    for full_name, short_name, family, pipe in model_specs:
        m, fitted, preds = evaluate_model(
            full_name, short_name, family, pipe, X_train, X_test, y_train, y_test, cv
        )
        all_metrics.append(m)
        if short_name == "Stacking Ensemble":
            trained_stack = fitted
            stack_preds = preds

    assert trained_stack is not None and stack_preds is not None
    stack_metrics = all_metrics[-1]

    assert stack_metrics["test_r2"] >= 0.982, f"Test R2 below 0.982: {stack_metrics['test_r2']}"
    assert stack_metrics["cv_r2_mean"] >= 0.980, f"CV R2 below 0.980: {stack_metrics['cv_r2_mean']}"
    assert stack_metrics["mae"] < 1.6, f"MAE >= 1.6: {stack_metrics['mae']}"

    # Split conformal calibration using 5-fold out-of-fold predictions on training data
    print("Computing out-of-fold 95% Conformal Prediction calibration bounds...", flush=True)
    oof_preds = cross_val_predict(clone(stack_pipe), X_train, y_train, cv=cv, n_jobs=1)
    oof_abs_residuals = np.abs(y_train.to_numpy() - oof_preds)
    alpha = 0.05
    n_cal = len(oof_abs_residuals)
    conformal_level = min(1.0, float(np.ceil((n_cal + 1) * (1.0 - alpha)) / n_cal))
    conformal_q95 = round(float(np.quantile(oof_abs_residuals, conformal_level, method="higher")), 4)

    # Train IsolationForest for Cohort Risk Drift detection
    print("Training IsolationForest anomaly detector...", flush=True)
    anomaly_pipe = Pipeline(
        [
            ("engineer", AcademicFeatureEngineer()),
            ("scaler", StandardScaler()),
            (
                "detector",
                IsolationForest(
                    n_estimators=150,
                    contamination=0.05,
                    random_state=42,
                    n_jobs=1,
                ),
            ),
        ]
    )
    anomaly_pipe.fit(X_train)

    model_path = ML_DIR / "student_model.pkl"
    anomaly_path = ML_DIR / "anomaly_model.pkl"
    metrics_path = ML_DIR / "model_metrics.json"

    joblib.dump(trained_stack, model_path)
    joblib.dump(anomaly_pipe, anomaly_path)

    test_residuals = y_test.to_numpy() - stack_preds
    residual_std = float(np.std(test_residuals))

    feature_baselines = {col: round(float(X_train[col].mean()), 3) for col in CORE_FEATURES}
    baseline_pred = float(trained_stack.predict(pd.DataFrame([feature_baselines]))[0])

    metrics_payload = {
        "active_model": "Stacking Ensemble",
        "model_version": "2.0.0",
        "meta_learner": "RidgeCV(passthrough=True)",
        "base_learners": ["XGBRegressor", "LGBMRegressor", "CatBoostRegressor", "MLPRegressor"],
        "dataset_rows": len(df),
        "train_rows": len(X_train),
        "test_rows": len(X_test),
        "features": CORE_FEATURES,
        "engineered_features": ALL_FEATURES[len(CORE_FEATURES) :],
        "feature_count": len(ALL_FEATURES),
        "residual_std": round(residual_std, 4),
        "conformal_alpha": alpha,
        "conformal_q95": conformal_q95,
        "residual_quantiles": stack_metrics["residual_quantiles"],
        "baseline_input": feature_baselines,
        "baseline_prediction": round(baseline_pred, 3),
        "models": all_metrics,
        "anomaly_detector": {
            "algorithm": "IsolationForest",
            "contamination": 0.05,
            "n_estimators": 150,
        },
        "trained_at": datetime.now(timezone.utc).isoformat(),
    }

    metrics_path.write_text(json.dumps(metrics_payload, indent=2), encoding="utf-8")
    print(f"Saved 4-model Stacking Ensemble + Conformal q95={conformal_q95} to {ML_DIR}")


if __name__ == "__main__":
    main()
