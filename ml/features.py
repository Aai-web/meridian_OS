"""Shared feature engineering transformer for Meridian OS ML pipeline."""

from __future__ import annotations

import numpy as np
import pandas as pd
from sklearn.base import BaseEstimator, TransformerMixin

CORE_FEATURES: list[str] = [
    "attendance_pct",
    "weekly_study_hours",
    "internal_marks",
    "assignment_completion_pct",
    "prior_gpa",
    "mock_test_avg",
    "lab_participation_score",
]

ENGINEERED_FEATURES: list[str] = [
    "study_efficiency",
    "academic_momentum",
    "consistency_index",
]

ALL_FEATURES: list[str] = CORE_FEATURES + ENGINEERED_FEATURES


class AcademicFeatureEngineer(BaseEstimator, TransformerMixin):
    """Generates domain interaction features for academic outcome prediction."""

    def fit(self, X: pd.DataFrame | np.ndarray, y: np.ndarray | None = None):
        return self

    def transform(self, X: pd.DataFrame | np.ndarray) -> pd.DataFrame:
        if isinstance(X, pd.DataFrame):
            df = X[CORE_FEATURES].copy()
        else:
            df = pd.DataFrame(X, columns=CORE_FEATURES)

        for col in CORE_FEATURES:
            df[col] = df[col].astype(float)

        df["study_efficiency"] = (df["weekly_study_hours"] * df["attendance_pct"]) / 100.0
        df["academic_momentum"] = (
            0.45 * df["internal_marks"]
            + 0.35 * df["mock_test_avg"]
            + 0.20 * (df["prior_gpa"] * 10.0)
        )
        df["consistency_index"] = (
            0.40 * df["attendance_pct"]
            + 0.35 * df["assignment_completion_pct"]
            + 0.25 * df["lab_participation_score"]
        ) / 100.0

        return df[ALL_FEATURES]

    def get_feature_names_out(self, input_features=None):
        return np.array(ALL_FEATURES, dtype=object)
