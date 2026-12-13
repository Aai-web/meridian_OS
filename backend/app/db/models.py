"""SQLAlchemy ORM models for Student Digital Twins, Prediction Logs, Resume Audits, and Roadmaps."""

from __future__ import annotations

from datetime import datetime, timezone
from sqlalchemy import JSON, Boolean, DateTime, Float, ForeignKey, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.database import Base


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


class StudentRecord(Base):
    __tablename__ = "students"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    slug: Mapped[str] = mapped_column(String(80), unique=True, index=True, nullable=False)
    name: Mapped[str] = mapped_column(String(120), nullable=False)
    cohort: Mapped[str] = mapped_column(String(80), nullable=False)
    program: Mapped[str] = mapped_column(String(140), nullable=False)
    target_role: Mapped[str] = mapped_column(String(120), nullable=False)
    current_semester: Mapped[int] = mapped_column(Integer, default=6, nullable=False)

    # 7 Core ML Features
    attendance_pct: Mapped[float] = mapped_column(Float, nullable=False)
    weekly_study_hours: Mapped[float] = mapped_column(Float, nullable=False)
    internal_marks: Mapped[float] = mapped_column(Float, nullable=False)
    assignment_completion_pct: Mapped[float] = mapped_column(Float, nullable=False)
    prior_gpa: Mapped[float] = mapped_column(Float, nullable=False)
    mock_test_avg: Mapped[float] = mapped_column(Float, nullable=False)
    lab_participation_score: Mapped[float] = mapped_column(Float, nullable=False)

    # ML Inference & IsolationForest Risk Outputs
    predicted_score: Mapped[float] = mapped_column(Float, nullable=False)
    confidence_low: Mapped[float] = mapped_column(Float, nullable=False)
    confidence_high: Mapped[float] = mapped_column(Float, nullable=False)
    risk_level: Mapped[str] = mapped_column(String(24), nullable=False, index=True)
    anomaly_drift: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    anomaly_score: Mapped[float] = mapped_column(Float, default=0.0, nullable=False)
    readiness_index: Mapped[float] = mapped_column(Float, nullable=False)

    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utcnow, onupdate=utcnow
    )

    predictions: Mapped[list["PredictionLog"]] = relationship(
        back_populates="student", cascade="all, delete-orphan"
    )


class PredictionLog(Base):
    __tablename__ = "prediction_logs"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    student_id: Mapped[int | None] = mapped_column(
        Integer, ForeignKey("students.id", ondelete="SET NULL"), nullable=True
    )

    attendance_pct: Mapped[float] = mapped_column(Float, nullable=False)
    weekly_study_hours: Mapped[float] = mapped_column(Float, nullable=False)
    internal_marks: Mapped[float] = mapped_column(Float, nullable=False)
    assignment_completion_pct: Mapped[float] = mapped_column(Float, nullable=False)
    prior_gpa: Mapped[float] = mapped_column(Float, nullable=False)
    mock_test_avg: Mapped[float] = mapped_column(Float, nullable=False)
    lab_participation_score: Mapped[float] = mapped_column(Float, nullable=False)

    predicted_score: Mapped[float] = mapped_column(Float, nullable=False)
    confidence_low: Mapped[float] = mapped_column(Float, nullable=False)
    confidence_high: Mapped[float] = mapped_column(Float, nullable=False)
    risk_level: Mapped[str] = mapped_column(String(24), nullable=False)
    anomaly_drift: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    inference_ms: Mapped[float] = mapped_column(Float, nullable=False)
    shap_contributions: Mapped[list] = mapped_column(JSON, nullable=False)

    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)

    student: Mapped[StudentRecord | None] = relationship(back_populates="predictions")


class ResumeAnalysisRecord(Base):
    __tablename__ = "resume_analyses"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    student_slug: Mapped[str] = mapped_column(String(80), index=True, nullable=False)
    filename: Mapped[str] = mapped_column(String(200), nullable=False)
    target_role: Mapped[str] = mapped_column(String(120), nullable=False)
    ats_score: Mapped[float] = mapped_column(Float, nullable=False)
    deterministic_score: Mapped[float] = mapped_column(Float, nullable=False)
    semantic_score: Mapped[float] = mapped_column(Float, nullable=False)
    matched_skills: Mapped[list] = mapped_column(JSON, nullable=False)
    missing_skills: Mapped[list] = mapped_column(JSON, nullable=False)
    bullet_diffs: Mapped[list] = mapped_column(JSON, nullable=False)
    top_3_career_matches: Mapped[list] = mapped_column(JSON, nullable=False)
    analysis_source: Mapped[str] = mapped_column(String(48), nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)


class RoadmapItemRecord(Base):
    __tablename__ = "roadmap_items"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    student_slug: Mapped[str] = mapped_column(String(80), index=True, nullable=False)
    target_role: Mapped[str] = mapped_column(String(120), nullable=False)
    week: Mapped[int] = mapped_column(Integer, nullable=False)
    order_index: Mapped[int] = mapped_column(Integer, nullable=False)
    title: Mapped[str] = mapped_column(String(160), nullable=False)
    category: Mapped[str] = mapped_column(String(60), nullable=False)
    description: Mapped[str] = mapped_column(Text, nullable=False)
    dependencies: Mapped[list] = mapped_column(JSON, nullable=False)
    priority: Mapped[str] = mapped_column(String(16), nullable=False)
    estimated_hours: Mapped[float] = mapped_column(Float, nullable=False)
    resource_keywords: Mapped[list] = mapped_column(JSON, nullable=False)
    completed: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    completed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)


class InterviewSessionRecord(Base):
    __tablename__ = "interview_sessions"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    session_id: Mapped[str] = mapped_column(String(64), unique=True, index=True, nullable=False)
    student_slug: Mapped[str] = mapped_column(String(80), index=True, nullable=False)
    target_role: Mapped[str] = mapped_column(String(120), nullable=False)
    difficulty: Mapped[str] = mapped_column(String(8), nullable=False)
    turns_count: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    latest_scores: Mapped[dict] = mapped_column(JSON, nullable=False)
    history: Mapped[list] = mapped_column(JSON, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utcnow, onupdate=utcnow
    )


class AdmissionEvalRecord(Base):
    __tablename__ = "admission_evaluations"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    student_slug: Mapped[str] = mapped_column(String(80), index=True, nullable=False)
    exam_percentile: Mapped[float] = mapped_column(Float, nullable=False)
    gpa: Mapped[float] = mapped_column(Float, nullable=False)
    target_branch: Mapped[str] = mapped_column(String(120), nullable=False)
    budget_usd_k: Mapped[float] = mapped_column(Float, nullable=False)
    location_pref: Mapped[str] = mapped_column(String(80), nullable=False)
    verdict: Mapped[str] = mapped_column(String(80), nullable=False)
    results_payload: Mapped[dict] = mapped_column(JSON, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)


class UserAccount(Base):
    __tablename__ = "user_accounts"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    email: Mapped[str] = mapped_column(String(160), unique=True, index=True, nullable=False)
    name: Mapped[str] = mapped_column(String(120), nullable=False)
    role_label: Mapped[str] = mapped_column(String(80), default="Student Twin", nullable=False)
    password_hash: Mapped[str] = mapped_column(String(256), nullable=False)
    is_demo: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)

    profile: Mapped["UserProfile | None"] = relationship(
        back_populates="user", uselist=False, cascade="all, delete-orphan"
    )
    rules: Mapped["UserLogicRules | None"] = relationship(
        back_populates="user", uselist=False, cascade="all, delete-orphan"
    )


class UserProfile(Base):
    __tablename__ = "user_profiles"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    user_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("user_accounts.id", ondelete="CASCADE"), unique=True, nullable=False
    )
    slug: Mapped[str] = mapped_column(String(80), index=True, nullable=False)
    name: Mapped[str] = mapped_column(String(120), nullable=False)
    cohort: Mapped[str] = mapped_column(String(80), default="B.Tech CSE '27", nullable=False)
    program: Mapped[str] = mapped_column(String(140), default="Computer Science & AI Systems", nullable=False)
    target_role: Mapped[str] = mapped_column(String(120), default="ML Systems Engineer", nullable=False)
    current_semester: Mapped[int] = mapped_column(Integer, default=6, nullable=False)

    attendance_pct: Mapped[float] = mapped_column(Float, default=91.0, nullable=False)
    weekly_study_hours: Mapped[float] = mapped_column(Float, default=24.0, nullable=False)
    internal_marks: Mapped[float] = mapped_column(Float, default=85.0, nullable=False)
    assignment_completion_pct: Mapped[float] = mapped_column(Float, default=90.0, nullable=False)
    prior_gpa: Mapped[float] = mapped_column(Float, default=8.65, nullable=False)
    mock_test_avg: Mapped[float] = mapped_column(Float, default=83.0, nullable=False)
    lab_participation_score: Mapped[float] = mapped_column(Float, default=88.0, nullable=False)
    target_exam_score: Mapped[float] = mapped_column(Float, default=92.0, nullable=False)

    predicted_score: Mapped[float] = mapped_column(Float, default=85.4, nullable=False)
    confidence_low: Mapped[float] = mapped_column(Float, default=83.6, nullable=False)
    confidence_high: Mapped[float] = mapped_column(Float, default=87.2, nullable=False)
    risk_level: Mapped[str] = mapped_column(String(24), default="NOMINAL", nullable=False)
    anomaly_drift: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    anomaly_score: Mapped[float] = mapped_column(Float, default=0.08, nullable=False)
    readiness_index: Mapped[float] = mapped_column(Float, default=86.5, nullable=False)

    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utcnow, onupdate=utcnow
    )

    user: Mapped["UserAccount"] = relationship(back_populates="profile")


class UserLogicRules(Base):
    __tablename__ = "user_logic_rules"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    user_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("user_accounts.id", ondelete="CASCADE"), unique=True, nullable=False
    )
    low_risk_min: Mapped[float] = mapped_column(Float, default=82.0, nullable=False)
    at_risk_max: Mapped[float] = mapped_column(Float, default=65.0, nullable=False)
    min_attendance_pct: Mapped[float] = mapped_column(Float, default=80.0, nullable=False)
    min_study_hours_week: Mapped[float] = mapped_column(Float, default=16.0, nullable=False)
    ats_deterministic_pct: Mapped[float] = mapped_column(Float, default=60.0, nullable=False)
    target_readiness_goal: Mapped[float] = mapped_column(Float, default=90.0, nullable=False)

    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utcnow, onupdate=utcnow
    )

    user: Mapped["UserAccount"] = relationship(back_populates="rules")
