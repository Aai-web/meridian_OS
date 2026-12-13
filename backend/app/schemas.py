"""Pydantic schemas for Meridian OS telemetry, ML inference, resume ATS, and learning roadmaps."""

from typing import Literal
from pydantic import BaseModel, Field


class MlEngineStatus(BaseModel):
    name: str
    version: str = "2.0.0"
    r2: float
    adjusted_r2: float = 0.992
    mae: float
    rmse: float
    mape: float = 1.0
    conformal_q95: float = 1.82
    feature_count: int = 10
    base_learners: list[str]
    status: Literal["nominal", "degraded"]


class HealthResponse(BaseModel):
    status: Literal["ok", "degraded"]
    service: str
    version: str
    ml_engine: MlEngineStatus
    loaded_models: dict[str, str] = Field(default_factory=dict)
    latency_ms: float
    uptime_s: float
    timestamp: str


class ResidualQuantilesOut(BaseModel):
    q025: float
    q05: float
    q50: float
    q95: float
    q975: float
    abs_q95: float


class ModelBenchmarkMetric(BaseModel):
    name: str
    short_name: str = ""
    family: str = ""
    r2: float = 0.0
    test_r2: float
    adjusted_r2: float = 0.0
    cv_r2_mean: float
    cv_r2_std: float
    mae: float
    rmse: float
    mape: float = 0.0
    residual_quantiles: ResidualQuantilesOut | None = None
    train_time_s: float


class ModelMetricsOut(BaseModel):
    active_model: str
    model_version: str = "2.0.0"
    meta_learner: str = "RidgeCV(passthrough=True)"
    base_learners: list[str] = Field(default_factory=list)
    dataset_rows: int
    train_rows: int
    test_rows: int
    features: list[str]
    engineered_features: list[str]
    feature_count: int = 10
    residual_std: float
    conformal_alpha: float = 0.05
    conformal_q95: float = 1.82
    residual_quantiles: ResidualQuantilesOut | None = None
    baseline_input: dict[str, float]
    baseline_prediction: float
    models: list[ModelBenchmarkMetric]
    anomaly_detector: dict[str, str | float | int]
    trained_at: str


class LogoutResponse(BaseModel):
    ok: bool = True


class MiniSimInput(BaseModel):
    study_hours_week: float = Field(default=24.0, ge=0.0, le=60.0)
    attendance_pct: float = Field(default=91.0, ge=0.0, le=100.0)
    ats_match_pct: float = Field(default=84.0, ge=0.0, le=100.0)
    mock_interview_score: float = Field(default=78.0, ge=0.0, le=100.0)
    completed_milestones: int = Field(default=14, ge=0, le=20)


class ShapDriver(BaseModel):
    feature: str
    impact: float
    direction: Literal["positive", "negative"]
    value_label: str


class MiniSimOutput(BaseModel):
    readiness_index: float
    predicted_gpa: float
    gpa_ci_low: float
    gpa_ci_high: float
    tier: Literal["Tier 1 · Placement Ready", "Tier 2 · On Track", "Tier 3 · Intervention"]
    risk_flag: Literal["nominal", "watch", "at_risk"]
    inference_ms: float
    shap_drivers: list[ShapDriver]


class AcademicTermPoint(BaseModel):
    term: str
    actual_gpa: float | None
    predicted_gpa: float


class AcademicHealth(BaseModel):
    predicted_gpa: float
    current_gpa: float
    gpa_delta: float
    r2_confidence: float
    attendance_pct: float
    study_hours_week: float
    risk_status: Literal["nominal", "watch", "at_risk"]
    trajectory: list[AcademicTermPoint]
    shap_drivers: list[ShapDriver]


class AtsSectionScore(BaseModel):
    label: str
    score: int
    max_score: int = 100


class AtsProfile(BaseModel):
    score: int
    target_role: str
    keywords_matched: int
    keywords_total: int
    missing_critical: list[str]
    section_scores: list[AtsSectionScore]


class SkillDomainProgress(BaseModel):
    domain: str
    mastery_pct: int
    verified: int
    total: int


class SkillGraphProgress(BaseModel):
    overall_pct: int
    verified_nodes: int
    total_nodes: int
    in_progress_nodes: int
    next_bottleneck: str
    domains: list[SkillDomainProgress]


class InterviewRadarPoint(BaseModel):
    axis: str
    score: int
    benchmark: int


class InterviewReadiness(BaseModel):
    overall_score: int
    sessions_completed: int
    pass_probability_pct: int
    radar: list[InterviewRadarPoint]


class StudentSummary(BaseModel):
    id: str
    name: str
    cohort: str
    program: str
    target_role: str
    current_semester: int = 6
    readiness_index: float
    readiness_delta: float
    risk_status: Literal["nominal", "watch", "at_risk"]


class StudentDigitalTwin(BaseModel):
    id: str
    name: str
    cohort: str
    program: str
    target_role: str
    current_semester: int = 6
    readiness_index: float
    readiness_delta: float
    tier: str
    last_synced: str
    academic_health: AcademicHealth
    ats_profile: AtsProfile
    skill_graph: SkillGraphProgress
    interview_readiness: InterviewReadiness
    admit_probability_pct: int


# --- Academic Prediction, Optimization & Cohort ---


class PredictRequest(BaseModel):
    student_id: int | None = Field(default=None, examples=[1])
    current_semester: int = Field(default=6, ge=1, le=8, examples=[6])
    attendance_pct: float = Field(ge=0.0, le=100.0, examples=[88.5])
    weekly_study_hours: float = Field(ge=0.0, le=60.0, examples=[22.0])
    internal_marks: float = Field(ge=0.0, le=100.0, examples=[84.0])
    assignment_completion_pct: float = Field(ge=0.0, le=100.0, examples=[90.0])
    prior_gpa: float = Field(ge=0.0, le=10.0, examples=[8.45])
    mock_test_avg: float = Field(ge=0.0, le=100.0, examples=[81.0])
    lab_participation_score: float = Field(ge=0.0, le=100.0, examples=[89.0])


class FeatureShapItem(BaseModel):
    feature: str
    label: str
    value: float
    value_label: str
    impact: float
    direction: Literal["positive", "negative"]


class PredictResponse(BaseModel):
    prediction_id: int | None = None
    predicted_score: float
    projected_gpa: float
    baseline_score: float
    confidence_interval: list[float]
    lower_95: float
    upper_95: float
    conformal_q95: float = 0.0
    risk_level: Literal["NOMINAL", "WATCH", "AT_RISK"]
    anomaly_drift: bool
    anomaly_score: float
    inference_ms: float
    shap_values: list[FeatureShapItem]
    rule_alerts: list[str] = Field(default_factory=list)


class OptimizeRequest(PredictRequest):
    target_score: float | None = Field(default=None, ge=50.0, le=99.0)


class OptimizationDelta(BaseModel):
    feature: str
    label: str
    from_value: float
    to_value: float
    delta: float
    delta_label: str


class OptimizeResponse(BaseModel):
    current_score: float
    target_score: float
    optimized_score: float
    target_achieved: bool
    optimized_features: dict[str, float]
    deltas: list[OptimizationDelta]
    inference_ms: float


class ManagedStudentCreate(BaseModel):
    name: str = Field(min_length=2, max_length=120, examples=["Kavya Nair"])
    cohort: str = Field(min_length=2, max_length=80, examples=["B.Tech CSE '27"])
    program: str = Field(min_length=2, max_length=140, examples=["Computer Science & AI Systems"])
    target_role: str = Field(min_length=2, max_length=120, examples=["ML Systems Engineer"])
    current_semester: int = Field(default=6, ge=1, le=8, examples=[6])
    attendance_pct: float = Field(ge=0.0, le=100.0, examples=[91.5])
    weekly_study_hours: float = Field(ge=0.0, le=60.0, examples=[24.0])
    internal_marks: float = Field(ge=0.0, le=100.0, examples=[86.0])
    assignment_completion_pct: float = Field(ge=0.0, le=100.0, examples=[93.0])
    prior_gpa: float = Field(ge=0.0, le=10.0, examples=[8.75])
    mock_test_avg: float = Field(ge=0.0, le=100.0, examples=[84.0])
    lab_participation_score: float = Field(ge=0.0, le=100.0, examples=[90.0])


class ManagedStudentOut(BaseModel):
    id: int
    slug: str
    name: str
    cohort: str
    program: str
    target_role: str
    current_semester: int = 6
    attendance_pct: float
    weekly_study_hours: float
    internal_marks: float
    assignment_completion_pct: float
    prior_gpa: float
    mock_test_avg: float
    lab_participation_score: float
    predicted_score: float
    projected_gpa: float = 0.0
    confidence_low: float
    confidence_high: float
    risk_level: Literal["NOMINAL", "WATCH", "AT_RISK"]
    anomaly_drift: bool
    anomaly_score: float
    readiness_index: float


# --- Resume ATS & Learning Roadmap ---


class AtsScoreBreakdown(BaseModel):
    deterministic_score: float
    deterministic_weight: float = 0.6
    semantic_score: float
    semantic_weight: float = 0.4
    tfidf_similarity: float
    section_completeness: float
    quantified_impact_score: float


class BulletDiffItem(BaseModel):
    original: str
    rewritten_star: str
    impact_reason: str


class CareerMatchItem(BaseModel):
    role: str
    match_pct: float
    cosine_similarity: float = 0.0
    salary_range: str
    growth_outlook: str
    rationale: str


class ResumeAnalyzeResponse(BaseModel):
    analysis_id: int | None = None
    filename: str
    target_role: str
    ats_score: float
    score_breakdown: AtsScoreBreakdown
    matched_skills: list[str]
    missing_skills: list[str]
    bullet_diffs: list[BulletDiffItem]
    top_3_career_matches: list[CareerMatchItem]
    extracted_char_count: int
    analysis_source: str
    inference_ms: float


class RoadmapGenerateRequest(BaseModel):
    student_slug: str = Field(default="arjun-mehta", min_length=2, max_length=80, examples=["arjun-mehta"])
    target_role: str = Field(default="ML Systems Engineer", min_length=2, max_length=120, examples=["ML Systems Engineer"])
    missing_skills: list[str] = Field(default_factory=list, examples=[["CUDA", "Triton", "vLLM"]])
    weak_academic_metrics: dict[str, float] | None = Field(default=None, examples=[{"attendance_pct": 79.0, "mock_test_avg": 74.0}])


class RoadmapItemOut(BaseModel):
    id: int
    student_slug: str
    target_role: str
    week: int
    order_index: int
    title: str
    category: str
    description: str
    dependencies: list[str]
    priority: Literal["High", "Medium"]
    estimated_hours: float
    resource_keywords: list[str]
    completed: bool


class RoadmapResponse(BaseModel):
    student_slug: str
    target_role: str
    items: list[RoadmapItemOut]
    total_items: int
    completed_items: int
    total_hours: float
    completed_hours: float
    completion_pct: float
    readiness_index: float
    generation_source: str


class RoadmapToggleResponse(BaseModel):
    item: RoadmapItemOut
    completed_items: int
    total_items: int
    completed_hours: float
    total_hours: float
    completion_pct: float
    readiness_index: float


# --- Interview & Admissions ---


class InterviewStartRequest(BaseModel):
    student_slug: str = Field(default="arjun-mehta", min_length=2, max_length=80, examples=["arjun-mehta"])
    target_role: str = Field(default="ML Systems Engineer", min_length=2, max_length=120, examples=["ML Systems Engineer"])
    difficulty: Literal["L1", "L2", "L3"] = Field(default="L1", examples=["L1"])


class InterviewStartResponse(BaseModel):
    session_id: str
    student_slug: str
    target_role: str
    difficulty: Literal["L1", "L2", "L3"]
    opening_question: str
    question_source: str


class InterviewEvaluateRequest(BaseModel):
    session_id: str = Field(min_length=2, max_length=64)
    target_role: str = Field(default="ML Systems Engineer")
    current_difficulty: Literal["L1", "L2", "L3"] = Field(default="L1")
    question: str = Field(min_length=5)
    answer_text: str = Field(min_length=3)
    turn_number: int = Field(default=1, ge=1)


class InterviewRubricScores(BaseModel):
    technical_depth: int
    clarity: int
    problem_solving: int
    communication: int


class InterviewEvaluateResponse(BaseModel):
    session_id: str
    rubric_scores: InterviewRubricScores
    average_score: float
    concise_feedback: str
    ideal_answer_framework: list[str]
    next_difficulty: Literal["L1", "L2", "L3"]
    escalated: bool
    next_question: str
    evaluation_source: str


class AdmissionsEvaluateRequest(BaseModel):
    student_slug: str = Field(default="arjun-mehta")
    exam_percentile: float = Field(default=91.0, ge=0.0, le=100.0)
    gpa: float = Field(default=8.65, ge=0.0, le=10.0)
    target_branch: str = Field(default="AI & Machine Learning")
    budget_usd_k: float = Field(default=42.0, ge=1.0, le=150.0)
    location_pref: str = Field(default="Any")


class AdmissionSchoolItem(BaseModel):
    institution: str
    program: str
    location: str
    tuition_usd_k: float
    admit_probability_pct: int
    cutoff_note: str
    tier: Literal["Safe", "Target", "Reach"]


class AdmissionTimelinePhase(BaseModel):
    phase: str
    window: str
    task: str


class AdmissionChecklistItem(BaseModel):
    item: str
    priority: str
    status: str


class AdmissionsEvaluateResponse(BaseModel):
    evaluation_id: int | None = None
    composite_index: float
    eligibility_verdict: str
    strategic_advice: str
    safe: list[AdmissionSchoolItem]
    target: list[AdmissionSchoolItem]
    reach: list[AdmissionSchoolItem]
    timeline: list[AdmissionTimelinePhase]
    document_checklist: list[AdmissionChecklistItem]
    analysis_source: str


class AdmissionsChatRequest(BaseModel):
    question: str = Field(min_length=2, max_length=1000)
    profile_summary: str = Field(default="Exam 91%ile, CGPA 8.65, AI & Machine Learning, Budget $42k/yr")


class AdmissionsChatResponse(BaseModel):
    answer: str
    source: str


# --- Auth, Profile & Custom Rules ---


class AuthRegisterRequest(BaseModel):
    name: str = Field(min_length=2, max_length=120)
    email: str = Field(min_length=4, max_length=160)
    password: str = Field(min_length=6, max_length=128)
    target_role: str = Field(default="ML Systems Engineer", min_length=2, max_length=120)


class AuthLoginRequest(BaseModel):
    email: str = Field(min_length=4, max_length=160)
    password: str = Field(min_length=1, max_length=128)


class AuthUserOut(BaseModel):
    id: int
    email: str
    name: str
    role_label: str
    is_demo: bool
    profile_slug: str


class UserProfileOut(BaseModel):
    id: int
    user_id: int
    slug: str
    name: str
    cohort: str
    program: str
    target_role: str
    current_semester: int = 6
    attendance_pct: float
    weekly_study_hours: float
    internal_marks: float
    assignment_completion_pct: float
    prior_gpa: float
    mock_test_avg: float
    lab_participation_score: float
    target_exam_score: float
    predicted_score: float
    confidence_low: float
    confidence_high: float
    risk_level: Literal["NOMINAL", "WATCH", "AT_RISK"]
    anomaly_drift: bool
    anomaly_score: float
    readiness_index: float
    rule_alerts: list[str] = Field(default_factory=list)


class UserProfileUpdate(BaseModel):
    name: str = Field(min_length=2, max_length=120)
    cohort: str = Field(min_length=2, max_length=80)
    program: str = Field(min_length=2, max_length=140)
    target_role: str = Field(min_length=2, max_length=120)
    current_semester: int = Field(default=6, ge=1, le=8)
    attendance_pct: float = Field(ge=0.0, le=100.0)
    weekly_study_hours: float = Field(ge=0.0, le=60.0)
    internal_marks: float = Field(ge=0.0, le=100.0)
    assignment_completion_pct: float = Field(ge=0.0, le=100.0)
    prior_gpa: float = Field(ge=0.0, le=10.0)
    mock_test_avg: float = Field(ge=0.0, le=100.0)
    lab_participation_score: float = Field(ge=0.0, le=100.0)
    target_exam_score: float = Field(ge=50.0, le=100.0)


class UserLogicRulesOut(BaseModel):
    low_risk_min: float
    at_risk_max: float
    min_attendance_pct: float
    min_study_hours_week: float
    ats_deterministic_pct: float
    ats_semantic_pct: float
    target_readiness_goal: float


class UserLogicRulesUpdate(BaseModel):
    low_risk_min: float = Field(ge=60.0, le=95.0)
    at_risk_max: float = Field(ge=35.0, le=85.0)
    min_attendance_pct: float = Field(ge=40.0, le=98.0)
    min_study_hours_week: float = Field(ge=2.0, le=45.0)
    ats_deterministic_pct: float = Field(ge=0.0, le=100.0)
    target_readiness_goal: float = Field(ge=60.0, le=99.0)


class AuthSessionResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: AuthUserOut
    profile: UserProfileOut
    rules: UserLogicRulesOut
