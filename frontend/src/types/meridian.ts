export type RiskStatus = "nominal" | "watch" | "at_risk";
export type MlRiskLevel = "NOMINAL" | "WATCH" | "AT_RISK";

export interface ShapDriver {
  feature: string;
  impact: number;
  direction: "positive" | "negative";
  value_label: string;
}

export interface MlEngineStatus {
  name: string;
  version?: string;
  r2: number;
  adjusted_r2?: number;
  mae: number;
  rmse: number;
  mape?: number;
  conformal_q95?: number;
  feature_count?: number;
  base_learners: string[];
  status: "nominal" | "degraded";
}

export interface HealthResponse {
  status: "ok" | "degraded";
  service: string;
  version: string;
  ml_engine: MlEngineStatus;
  loaded_models?: Record<string, string>;
  latency_ms: number;
  uptime_s: number;
  timestamp: string;
}

export interface MiniSimInput {
  study_hours_week: number;
  attendance_pct: number;
  ats_match_pct: number;
  mock_interview_score: number;
  completed_milestones: number;
}

export interface MiniSimOutput {
  readiness_index: number;
  predicted_gpa: number;
  gpa_ci_low: number;
  gpa_ci_high: number;
  tier: "Tier 1 · Placement Ready" | "Tier 2 · On Track" | "Tier 3 · Intervention";
  risk_flag: RiskStatus;
  inference_ms: number;
  shap_drivers: ShapDriver[];
}

export interface AcademicTermPoint {
  term: string;
  actual_gpa: number | null;
  predicted_gpa: number;
}

export interface AcademicHealth {
  predicted_gpa: number;
  current_gpa: number;
  gpa_delta: number;
  r2_confidence: number;
  attendance_pct: number;
  study_hours_week: number;
  risk_status: RiskStatus;
  trajectory: AcademicTermPoint[];
  shap_drivers: ShapDriver[];
}

export interface AtsSectionScore {
  label: string;
  score: number;
  max_score: number;
}

export interface AtsProfile {
  score: number;
  target_role: string;
  keywords_matched: number;
  keywords_total: number;
  missing_critical: list_string;
  section_scores: AtsSectionScore[];
}

type list_string = string[];

export interface SkillDomainProgress {
  domain: string;
  mastery_pct: int_number;
  verified: number;
  total: number;
}

type int_number = number;

export interface SkillGraphProgress {
  overall_pct: number;
  verified_nodes: number;
  total_nodes: number;
  in_progress_nodes: number;
  next_bottleneck: string;
  domains: SkillDomainProgress[];
}

export interface InterviewRadarPoint {
  axis: string;
  score: number;
  benchmark: number;
}

export interface InterviewReadiness {
  overall_score: number;
  sessions_completed: number;
  pass_probability_pct: number;
  radar: InterviewRadarPoint[];
}

export interface StudentSummary {
  id: string;
  name: string;
  cohort: string;
  program: string;
  target_role: string;
  current_semester?: number;
  readiness_index: number;
  readiness_delta: number;
  risk_status: RiskStatus;
}

export interface StudentDigitalTwin {
  id: string;
  name: string;
  cohort: string;
  program: string;
  target_role: string;
  current_semester?: number;
  readiness_index: number;
  readiness_delta: number;
  tier: string;
  last_synced: string;
  academic_health: AcademicHealth;
  ats_profile: AtsProfile;
  skill_graph: SkillGraphProgress;
  interview_readiness: InterviewReadiness;
  admit_probability_pct: number;
}

export interface MeridianModuleNav {
  id: string;
  href: string;
  title: string;
  shortTitle: string;
  code: string;
  description: string;
  shortcut: string;
  stage: string;
}

// --- Academic Prediction, Optimization & Cohort ---

export interface MlFeaturesInput {
  student_id?: number;
  current_semester?: number;
  attendance_pct: number;
  weekly_study_hours: number;
  internal_marks: number;
  assignment_completion_pct: number;
  prior_gpa: number;
  mock_test_avg: number;
  lab_participation_score: number;
}

export interface FeatureShapItem {
  feature: string;
  label: string;
  value: number;
  value_label: string;
  impact: number;
  direction: "positive" | "negative";
}

export interface PredictResponse {
  prediction_id: number | null;
  predicted_score: number;
  projected_gpa?: number;
  baseline_score: number;
  confidence_interval: [number, number];
  lower_95?: number;
  upper_95?: number;
  conformal_q95?: number;
  risk_level: MlRiskLevel;
  anomaly_drift: boolean;
  anomaly_score: number;
  inference_ms: number;
  shap_values: FeatureShapItem[];
  rule_alerts?: string[];
}

export interface OptimizationDelta {
  feature: string;
  label: string;
  from_value: number;
  to_value: number;
  delta: number;
  delta_label: string;
}

export interface OptimizeResponse {
  current_score: number;
  target_score: number;
  optimized_score: number;
  target_achieved: boolean;
  optimized_features: Record<string, number>;
  deltas: OptimizationDelta[];
  inference_ms: number;
}

export interface ManagedStudent {
  id: number;
  slug: string;
  name: string;
  cohort: string;
  program: string;
  target_role: string;
  current_semester?: number;
  attendance_pct: number;
  weekly_study_hours: number;
  internal_marks: number;
  assignment_completion_pct: number;
  prior_gpa: number;
  mock_test_avg: number;
  lab_participation_score: number;
  predicted_score: number;
  projected_gpa?: number;
  confidence_low: number;
  confidence_high: number;
  risk_level: MlRiskLevel;
  anomaly_drift: boolean;
  anomaly_score: number;
  readiness_index: number;
}

export interface ManagedStudentCreate {
  name: string;
  cohort: string;
  program: string;
  target_role: string;
  current_semester?: number;
  attendance_pct: number;
  weekly_study_hours: number;
  internal_marks: number;
  assignment_completion_pct: number;
  prior_gpa: number;
  mock_test_avg: number;
  lab_participation_score: number;
}

export interface ResidualQuantiles {
  q025: number;
  q05: number;
  q50: number;
  q95: number;
  q975: number;
  abs_q95: number;
}

export interface ModelBenchmarkItem {
  name: string;
  short_name?: string;
  family?: string;
  r2?: number;
  test_r2: number;
  adjusted_r2?: number;
  cv_r2_mean: number;
  cv_r2_std: number;
  mae: number;
  rmse: number;
  mape?: number;
  residual_quantiles?: ResidualQuantiles;
  train_time_s: number;
}

export interface ModelMetricsResponse {
  active_model: string;
  model_version?: string;
  meta_learner?: string;
  base_learners?: string[];
  dataset_rows: number;
  train_rows: number;
  test_rows: number;
  features: string[];
  engineered_features: string[];
  feature_count?: number;
  residual_std: number;
  conformal_alpha?: number;
  conformal_q95?: number;
  residual_quantiles?: ResidualQuantiles;
  models: ModelBenchmarkItem[];
  anomaly_detector: {
    algorithm: string;
    contamination: number;
    n_estimators: number;
  };
  trained_at: string;
}

// --- Resume ATS & Learning Roadmap ---

export interface AtsScoreBreakdown {
  deterministic_score: number;
  deterministic_weight: number;
  semantic_score: number;
  semantic_weight: number;
  tfidf_similarity: number;
  section_completeness: number;
  quantified_impact_score: number;
}

export interface BulletDiffItem {
  original: string;
  rewritten_star: string;
  impact_reason: string;
}

export interface CareerMatchItem {
  role: string;
  match_pct: number;
  cosine_similarity?: number;
  salary_range: string;
  growth_outlook: string;
  rationale: string;
}

export interface ResumeAnalyzeResponse {
  analysis_id: number | null;
  filename: string;
  target_role: string;
  ats_score: number;
  score_breakdown: AtsScoreBreakdown;
  matched_skills: string[];
  missing_skills: string[];
  bullet_diffs: BulletDiffItem[];
  top_3_career_matches: CareerMatchItem[];
  extracted_char_count: number;
  analysis_source: string;
  inference_ms: number;
}

export interface RoadmapItem {
  id: number;
  student_slug: string;
  target_role: string;
  week: number;
  order_index: number;
  title: string;
  category: string;
  description: string;
  dependencies: string[];
  priority: "High" | "Medium";
  estimated_hours: number;
  resource_keywords: string[];
  completed: boolean;
}

export interface RoadmapResponse {
  student_slug: string;
  target_role: string;
  items: RoadmapItem[];
  total_items: number;
  completed_items: number;
  total_hours: number;
  completed_hours: number;
  completion_pct: number;
  readiness_index: number;
  generation_source: string;
}

export interface RoadmapToggleResponse {
  item: RoadmapItem;
  completed_items: number;
  total_items: number;
  completed_hours: number;
  total_hours: number;
  completion_pct: number;
  readiness_index: number;
}

// --- Interview & Admissions ---

export type DifficultyLevel = "L1" | "L2" | "L3";

export interface InterviewStartResponse {
  session_id: string;
  student_slug: string;
  target_role: string;
  difficulty: DifficultyLevel;
  opening_question: string;
  question_source: string;
}

export interface InterviewRubricScores {
  technical_depth: number;
  clarity: number;
  problem_solving: number;
  communication: number;
}

export interface InterviewEvaluateResponse {
  session_id: string;
  rubric_scores: InterviewRubricScores;
  average_score: number;
  concise_feedback: string;
  ideal_answer_framework: string[];
  next_difficulty: DifficultyLevel;
  escalated: boolean;
  next_question: string;
  evaluation_source: string;
}

export interface AdmissionSchoolItem {
  institution: string;
  program: string;
  location: string;
  tuition_usd_k: number;
  admit_probability_pct: number;
  cutoff_note: string;
  tier: "Safe" | "Target" | "Reach";
}

export interface AdmissionTimelinePhase {
  phase: string;
  window: string;
  task: string;
}

export interface AdmissionChecklistItem {
  item: string;
  priority: string;
  status: string;
}

export interface AdmissionsEvaluateResponse {
  evaluation_id: number | null;
  composite_index: number;
  eligibility_verdict: string;
  strategic_advice: string;
  safe: AdmissionSchoolItem[];
  target: AdmissionSchoolItem[];
  reach: AdmissionSchoolItem[];
  timeline: AdmissionTimelinePhase[];
  document_checklist: AdmissionChecklistItem[];
  analysis_source: string;
}

export interface AdmissionsChatResponse {
  answer: string;
  source: string;
}

// --- Auth, Profile & Custom Rules ---

export interface AuthUser {
  id: number;
  email: string;
  name: string;
  role_label: string;
  is_demo: boolean;
  profile_slug: string;
}

export interface UserProfileData {
  id: number;
  user_id: number;
  slug: string;
  name: string;
  cohort: string;
  program: string;
  target_role: string;
  current_semester?: number;
  attendance_pct: number;
  weekly_study_hours: number;
  internal_marks: number;
  assignment_completion_pct: number;
  prior_gpa: number;
  mock_test_avg: number;
  lab_participation_score: number;
  target_exam_score: number;
  predicted_score: number;
  confidence_low: number;
  confidence_high: number;
  risk_level: MlRiskLevel;
  anomaly_drift: boolean;
  anomaly_score: number;
  readiness_index: number;
  rule_alerts: string[];
}

export interface UserLogicRulesData {
  low_risk_min: number;
  at_risk_max: number;
  min_attendance_pct: number;
  min_study_hours_week: number;
  ats_deterministic_pct: number;
  ats_semantic_pct: number;
  target_readiness_goal: number;
}

export interface AuthSessionResponse {
  access_token: string;
  token_type: string;
  user: AuthUser;
  profile: UserProfileData;
  rules: UserLogicRulesData;
}
