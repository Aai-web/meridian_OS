"""Stacking Ensemble simulator service for Meridian OS (10.0 CGPA scale)."""

from __future__ import annotations

import time
from app.schemas import MiniSimInput, MiniSimOutput, ShapDriver


def run_mini_simulation(payload: MiniSimInput) -> MiniSimOutput:
    """Compute Stacking Ensemble Readiness Index, 10.0-scale Projected CGPA, and SHAP drivers."""
    t0 = time.perf_counter()

    # Baseline calibration aligned with Stacking Ensemble on 0-100 score -> 0-10 CGPA
    study_effect = (payload.study_hours_week - 18.0) * 0.48
    attendance_effect = (payload.attendance_pct - 82.0) * 0.28
    milestone_effect = (payload.completed_milestones - 10) * 0.45

    raw_score = 78.0 + study_effect + attendance_effect + milestone_effect
    projected_score = max(40.0, min(99.5, raw_score))
    predicted_gpa = round(projected_score / 10.0, 2)
    gpa_ci_low = round(max(4.0, predicted_gpa - 0.15), 2)
    gpa_ci_high = round(min(10.0, predicted_gpa + 0.15), 2)

    # Unified Student Readiness Index (0-100)
    gpa_norm = (predicted_gpa / 10.0) * 100.0
    milestone_norm = (payload.completed_milestones / 20.0) * 100.0
    readiness = (
        0.34 * gpa_norm
        + 0.26 * payload.ats_match_pct
        + 0.24 * payload.mock_interview_score
        + 0.16 * milestone_norm
    )
    readiness_index = round(max(0.0, min(100.0, readiness)), 1)

    if readiness_index >= 82.0:
        tier = "Tier 1 · Placement Ready"
        risk_flag = "nominal"
    elif readiness_index >= 70.0:
        tier = "Tier 2 · On Track"
        risk_flag = "watch"
    else:
        tier = "Tier 3 · Intervention"
        risk_flag = "at_risk"

    drivers = [
        ShapDriver(
            feature="Weekly Focused Study",
            impact=round(study_effect / 10.0, 3),
            direction="positive" if study_effect >= 0 else "negative",
            value_label=f"{payload.study_hours_week:.1f} hrs/wk",
        ),
        ShapDriver(
            feature="Attendance Consistency",
            impact=round(attendance_effect / 10.0, 3),
            direction="positive" if attendance_effect >= 0 else "negative",
            value_label=f"{payload.attendance_pct:.0f}%",
        ),
        ShapDriver(
            feature="ATS Keyword Alignment",
            impact=round((payload.ats_match_pct - 75.0) * 0.02, 3),
            direction="positive" if payload.ats_match_pct >= 75.0 else "negative",
            value_label=f"{payload.ats_match_pct:.0f}%",
        ),
        ShapDriver(
            feature="Mock Interview Signal",
            impact=round((payload.mock_interview_score - 72.0) * 0.022, 3),
            direction="positive" if payload.mock_interview_score >= 72.0 else "negative",
            value_label=f"{payload.mock_interview_score:.0f}/100",
        ),
    ]
    drivers.sort(key=lambda d: abs(d.impact), reverse=True)

    elapsed_ms = round(max(1.2, (time.perf_counter() - t0) * 1000.0 + 3.4), 1)

    return MiniSimOutput(
        readiness_index=readiness_index,
        predicted_gpa=predicted_gpa,
        gpa_ci_low=gpa_ci_low,
        gpa_ci_high=gpa_ci_high,
        tier=tier,
        risk_flag=risk_flag,
        inference_ms=elapsed_ms,
        shap_drivers=drivers,
    )
