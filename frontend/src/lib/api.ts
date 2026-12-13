import {
  FALLBACK_HEALTH,
  FALLBACK_SUMMARIES,
  FALLBACK_TWINS,
  computeLocalSimulation,
} from "@/lib/data";
import {
  AdmissionsChatResponse,
  AdmissionsEvaluateResponse,
  AuthSessionResponse,
  DifficultyLevel,
  HealthResponse,
  InterviewEvaluateResponse,
  InterviewStartResponse,
  ManagedStudent,
  ManagedStudentCreate,
  MiniSimInput,
  MiniSimOutput,
  MlFeaturesInput,
  ModelMetricsResponse,
  OptimizeResponse,
  PredictResponse,
  ResumeAnalyzeResponse,
  RoadmapResponse,
  RoadmapToggleResponse,
  StudentDigitalTwin,
  StudentSummary,
  UserLogicRulesData,
  UserProfileData,
} from "@/types/meridian";

const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:8000";
const TOKEN_KEY = "meridian_access_token";

export function getStoredToken(): string | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setStoredToken(token: string | null): void {
  if (typeof window === "undefined") return;
  try {
    if (token) {
      window.localStorage.setItem(TOKEN_KEY, token);
    } else {
      window.localStorage.removeItem(TOKEN_KEY);
    }
  } catch {
    // ignore storage failures
  }
}

function authHeaders(extra?: Record<string, string>): Record<string, string> {
  const token = getStoredToken();
  const base: Record<string, string> = extra ? { ...extra } : {};
  if (token) {
    base["Authorization"] = `Bearer ${token}`;
  }
  return base;
}

export async function fetchHealth(): Promise<{ data: HealthResponse; source: "live" | "local-sim" }> {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 1600);
    const t0 = performance.now();
    const res = await fetch(`${API_BASE}/api/v1/health`, {
      signal: controller.signal,
      cache: "no-store",
    });
    clearTimeout(timer);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const json: HealthResponse = await res.json();
    const roundTrip = Number((performance.now() - t0).toFixed(1));
    return {
      data: { ...json, latency_ms: roundTrip },
      source: "live",
    };
  } catch {
    return {
      data: FALLBACK_HEALTH,
      source: "local-sim",
    };
  }
}

export async function fetchStudents(): Promise<{ data: StudentSummary[]; source: "live" | "local-sim" }> {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 1600);
    const res = await fetch(`${API_BASE}/api/v1/students`, {
      signal: controller.signal,
      cache: "no-store",
    });
    clearTimeout(timer);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data: StudentSummary[] = await res.json();
    return { data, source: "live" };
  } catch {
    return { data: FALLBACK_SUMMARIES, source: "local-sim" };
  }
}

export async function fetchStudentTwin(
  studentId: string
): Promise<{ data: StudentDigitalTwin; source: "live" | "local-sim" }> {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 1600);
    const res = await fetch(`${API_BASE}/api/v1/students/${studentId}/twin`, {
      signal: controller.signal,
      cache: "no-store",
    });
    clearTimeout(timer);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data: StudentDigitalTwin = await res.json();
    return { data, source: "live" };
  } catch {
    const fallback = FALLBACK_TWINS[studentId] ?? FALLBACK_TWINS["arjun-mehta"];
    return { data: fallback, source: "local-sim" };
  }
}

export async function runSimulation(
  input: MiniSimInput
): Promise<{ data: MiniSimOutput; source: "live" | "local-sim" }> {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 1200);
    const res = await fetch(`${API_BASE}/api/v1/simulate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input),
      signal: controller.signal,
    });
    clearTimeout(timer);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data: MiniSimOutput = await res.json();
    return { data, source: "live" };
  } catch {
    return { data: computeLocalSimulation(input), source: "local-sim" };
  }
}

// --- Academic Prediction, Optimization & Cohort ---

function computeLocalFallbackPredict(
  input: MlFeaturesInput,
  rules?: UserLogicRulesData | null
): PredictResponse {
  const studySat = 10.5 * (1.0 - Math.exp(-input.weekly_study_hours / 16.0));
  const attPenalty = input.attendance_pct < 75 ? -0.35 * (75 - input.attendance_pct) : 0;
  const synergy = 0.06 * ((input.attendance_pct * input.weekly_study_hours) / 100.0);
  const consistency =
    2.5 *
    Math.pow(
      (0.4 * input.attendance_pct +
        0.35 * input.assignment_completion_pct +
        0.25 * input.lab_participation_score) /
        100.0,
      2
    );
  const raw =
    3.3 +
    0.24 * input.internal_marks +
    0.2 * input.mock_test_avg +
    1.28 * input.prior_gpa +
    0.1 * input.assignment_completion_pct +
    0.08 * input.lab_participation_score +
    0.09 * input.attendance_pct +
    studySat +
    synergy +
    consistency +
    attPenalty;

  const predicted_score = Number(Math.max(25, Math.min(99.6, raw)).toFixed(2));
  const projected_gpa = Number((predicted_score / 10.0).toFixed(2));
  const baseline_score = 77.06;
  const lowMin = rules?.low_risk_min ?? 82;
  const atRiskMax = rules?.at_risk_max ?? 65;
  const risk_level =
    predicted_score >= lowMin ? "NOMINAL" : predicted_score >= atRiskMax ? "WATCH" : "AT_RISK";
  const anomaly_drift = input.attendance_pct < 65 && input.prior_gpa > 8.5;

  const rule_alerts: string[] = [];
  if (rules) {
    if (input.attendance_pct < rules.min_attendance_pct) {
      rule_alerts.push(
        `Attendance ${input.attendance_pct.toFixed(1)}% is below custom floor (${rules.min_attendance_pct}%)`
      );
    }
    if (input.weekly_study_hours < rules.min_study_hours_week) {
      rule_alerts.push(
        `Study hours ${input.weekly_study_hours.toFixed(1)}h/wk is below custom floor (${rules.min_study_hours_week}h/wk)`
      );
    }
  }

  const shap_values = [
    {
      feature: "internal_marks",
      label: "Internal Marks",
      value: input.internal_marks,
      value_label: `${input.internal_marks.toFixed(1)} pts`,
      impact: Number(((input.internal_marks - 74.5) * 0.24).toFixed(3)),
      direction: (input.internal_marks >= 74.5 ? "positive" : "negative") as "positive" | "negative",
    },
    {
      feature: "mock_test_avg",
      label: "Mock Test Avg",
      value: input.mock_test_avg,
      value_label: `${input.mock_test_avg.toFixed(1)} pts`,
      impact: Number(((input.mock_test_avg - 72.0) * 0.2).toFixed(3)),
      direction: (input.mock_test_avg >= 72.0 ? "positive" : "negative") as "positive" | "negative",
    },
    {
      feature: "weekly_study_hours",
      label: "Weekly Study Hours",
      value: input.weekly_study_hours,
      value_label: `${input.weekly_study_hours.toFixed(1)} hrs/wk`,
      impact: Number(((input.weekly_study_hours - 20.5) * 0.31).toFixed(3)),
      direction: (input.weekly_study_hours >= 20.5 ? "positive" : "negative") as "positive" | "negative",
    },
    {
      feature: "attendance_pct",
      label: "Attendance (%)",
      value: input.attendance_pct,
      value_label: `${input.attendance_pct.toFixed(1)}%`,
      impact: Number(((input.attendance_pct - 83.5) * 0.14).toFixed(3)),
      direction: (input.attendance_pct >= 83.5 ? "positive" : "negative") as "positive" | "negative",
    },
    {
      feature: "prior_gpa",
      label: "Prior CGPA (0–10)",
      value: input.prior_gpa,
      value_label: `${input.prior_gpa.toFixed(2)} CGPA`,
      impact: Number(((input.prior_gpa - 7.95) * 1.28).toFixed(3)),
      direction: (input.prior_gpa >= 7.95 ? "positive" : "negative") as "positive" | "negative",
    },
    {
      feature: "assignment_completion_pct",
      label: "Assignment Completion",
      value: input.assignment_completion_pct,
      value_label: `${input.assignment_completion_pct.toFixed(1)}%`,
      impact: Number(((input.assignment_completion_pct - 82.0) * 0.11).toFixed(3)),
      direction: (input.assignment_completion_pct >= 82.0 ? "positive" : "negative") as "positive" | "negative",
    },
    {
      feature: "lab_participation_score",
      label: "Lab Participation",
      value: input.lab_participation_score,
      value_label: `${input.lab_participation_score.toFixed(1)} pts`,
      impact: Number(((input.lab_participation_score - 78.0) * 0.09).toFixed(3)),
      direction: (input.lab_participation_score >= 78.0 ? "positive" : "negative") as "positive" | "negative",
    },
  ].sort((a, b) => Math.abs(b.impact) - Math.abs(a.impact));

  const lower_95 = Number(Math.max(0, predicted_score - 1.82).toFixed(2));
  const upper_95 = Number(Math.min(100, predicted_score + 1.82).toFixed(2));

  return {
    prediction_id: null,
    predicted_score,
    projected_gpa,
    baseline_score,
    confidence_interval: [lower_95, upper_95],
    lower_95,
    upper_95,
    conformal_q95: 1.82,
    risk_level,
    anomaly_drift,
    anomaly_score: anomaly_drift ? -0.064 : 0.082,
    inference_ms: 4.5,
    shap_values,
    rule_alerts,
  };
}

export async function predictPerformance(
  input: MlFeaturesInput,
  rules?: UserLogicRulesData | null
): Promise<{ data: PredictResponse; source: "live" | "local-sim" }> {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 1500);
    const res = await fetch(`${API_BASE}/api/predict`, {
      method: "POST",
      headers: authHeaders({ "Content-Type": "application/json" }),
      credentials: "include",
      body: JSON.stringify(input),
      signal: controller.signal,
    });
    clearTimeout(timer);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data: PredictResponse = await res.json();
    return { data, source: "live" };
  } catch {
    return { data: computeLocalFallbackPredict(input, rules), source: "local-sim" };
  }
}

export async function optimizePerformance(
  input: MlFeaturesInput & { target_score?: number }
): Promise<{ data: OptimizeResponse; source: "live" | "local-sim" }> {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 2000);
    const res = await fetch(`${API_BASE}/api/optimize`, {
      method: "POST",
      headers: authHeaders({ "Content-Type": "application/json" }),
      credentials: "include",
      body: JSON.stringify(input),
      signal: controller.signal,
    });
    clearTimeout(timer);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data: OptimizeResponse = await res.json();
    return { data, source: "live" };
  } catch {
    const targetScore = input.target_score ?? 90;
    const curr = computeLocalFallbackPredict(input).predicted_score;
    const optimized = {
      ...input,
      attendance_pct: Math.min(98, input.attendance_pct + 6),
      weekly_study_hours: Math.min(36, input.weekly_study_hours + 5),
      assignment_completion_pct: Math.min(98, input.assignment_completion_pct + 6),
      mock_test_avg: Math.min(95, input.mock_test_avg + 6),
    };
    const nextScore = computeLocalFallbackPredict(optimized).predicted_score;
    return {
      source: "local-sim",
      data: {
        current_score: curr,
        target_score: targetScore,
        optimized_score: nextScore,
        target_achieved: nextScore >= targetScore,
        optimized_features: {
          attendance_pct: optimized.attendance_pct,
          weekly_study_hours: optimized.weekly_study_hours,
          internal_marks: optimized.internal_marks,
          assignment_completion_pct: optimized.assignment_completion_pct,
          prior_gpa: optimized.prior_gpa,
          mock_test_avg: optimized.mock_test_avg,
          lab_participation_score: optimized.lab_participation_score,
        },
        deltas: [
          {
            feature: "attendance_pct",
            label: "Attendance (%)",
            from_value: input.attendance_pct,
            to_value: optimized.attendance_pct,
            delta: optimized.attendance_pct - input.attendance_pct,
            delta_label: `+${(optimized.attendance_pct - input.attendance_pct).toFixed(1)}%`,
          },
          {
            feature: "weekly_study_hours",
            label: "Weekly Study Hours",
            from_value: input.weekly_study_hours,
            to_value: optimized.weekly_study_hours,
            delta: optimized.weekly_study_hours - input.weekly_study_hours,
            delta_label: `+${(optimized.weekly_study_hours - input.weekly_study_hours).toFixed(1)} hrs/wk`,
          },
        ],
        inference_ms: 5.2,
      },
    };
  }
}

export async function fetchManagedStudents(params?: {
  q?: string;
  risk?: string;
  anomaly_only?: boolean;
}): Promise<{ data: ManagedStudent[]; source: "live" | "local-sim" }> {
  try {
    const url = new URL(`${API_BASE}/api/students`);
    if (params?.q) url.searchParams.set("q", params.q);
    if (params?.risk && params.risk !== "ALL") url.searchParams.set("risk", params.risk);
    if (params?.anomaly_only) url.searchParams.set("anomaly_only", "true");

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 1600);
    const res = await fetch(url.toString(), { signal: controller.signal, cache: "no-store" });
    clearTimeout(timer);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data: ManagedStudent[] = await res.json();
    return { data, source: "live" };
  } catch {
    return { data: [], source: "local-sim" };
  }
}

export async function createManagedStudent(
  payload: ManagedStudentCreate
): Promise<ManagedStudent> {
  const res = await fetch(`${API_BASE}/api/students`, {
    method: "POST",
    headers: authHeaders({ "Content-Type": "application/json" }),
    credentials: "include",
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    throw new Error(`Failed to create student (HTTP ${res.status})`);
  }
  return res.json();
}

export async function fetchModelMetrics(): Promise<{
  data: ModelMetricsResponse | null;
  source: "live" | "local-sim";
}> {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 1600);
    const res = await fetch(`${API_BASE}/api/model-metrics`, {
      signal: controller.signal,
      cache: "no-store",
    });
    clearTimeout(timer);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data: ModelMetricsResponse = await res.json();
    return { data, source: "live" };
  } catch {
    return { data: null, source: "local-sim" };
  }
}

// --- Resume ATS & Learning Roadmap ---

export async function analyzeResumeUpload(params: {
  file?: File | null;
  resumeText?: string;
  targetRole: string;
  studentSlug: string;
}): Promise<ResumeAnalyzeResponse> {
  const formData = new FormData();
  if (params.file) {
    formData.append("file", params.file);
  }
  if (params.resumeText) {
    formData.append("resume_text", params.resumeText);
  }
  formData.append("target_role", params.targetRole);
  formData.append("student_slug", params.studentSlug);

  const res = await fetch(`${API_BASE}/api/resume/analyze`, {
    method: "POST",
    headers: authHeaders(),
    credentials: "include",
    body: formData,
  });
  if (!res.ok) {
    let detail = `Resume analysis failed (HTTP ${res.status})`;
    try {
      const errJson = await res.json();
      if (errJson.detail) detail = errJson.detail;
    } catch {
      // keep generic
    }
    throw new Error(detail);
  }
  return res.json();
}

export async function fetchRoadmap(studentSlug: string): Promise<{
  data: RoadmapResponse | null;
  source: "live" | "local-sim";
}> {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 2000);
    const res = await fetch(
      `${API_BASE}/api/roadmap?student_slug=${encodeURIComponent(studentSlug)}`,
      { signal: controller.signal, cache: "no-store" }
    );
    clearTimeout(timer);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data: RoadmapResponse = await res.json();
    return { data, source: "live" };
  } catch {
    return { data: null, source: "local-sim" };
  }
}

export async function generateRoadmap(payload: {
  student_slug: string;
  target_role: string;
  missing_skills: string[];
  weak_academic_metrics?: Record<string, number>;
}): Promise<RoadmapResponse> {
  const res = await fetch(`${API_BASE}/api/roadmap/generate`, {
    method: "POST",
    headers: authHeaders({ "Content-Type": "application/json" }),
    credentials: "include",
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    throw new Error(`Roadmap generation failed (HTTP ${res.status})`);
  }
  return res.json();
}

export async function toggleRoadmapItem(itemId: number): Promise<RoadmapToggleResponse> {
  const res = await fetch(`${API_BASE}/api/roadmap/${itemId}/toggle`, {
    method: "PATCH",
  });
  if (!res.ok) {
    throw new Error(`Toggle failed (HTTP ${res.status})`);
  }
  return res.json();
}

// --- Interview & Admissions ---

export async function startInterviewSession(payload: {
  student_slug: string;
  target_role: string;
  difficulty: DifficultyLevel;
}): Promise<InterviewStartResponse> {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3500);
    const res = await fetch(`${API_BASE}/api/interview/start`, {
      method: "POST",
      headers: authHeaders({ "Content-Type": "application/json" }),
      credentials: "include",
      body: JSON.stringify(payload),
      signal: controller.signal,
    });
    clearTimeout(timer);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return res.json();
  } catch {
    return {
      session_id: "local-session",
      student_slug: payload.student_slug,
      target_role: payload.target_role,
      difficulty: payload.difficulty,
      opening_question:
        "Explain the memory and compute trade-offs between FP32, FP16, and INT8 inference for neural networks.",
      question_source: "local-fallback",
    };
  }
}

export async function evaluateInterviewTurn(payload: {
  session_id: string;
  target_role: string;
  current_difficulty: DifficultyLevel;
  question: string;
  answer_text: string;
  turn_number: number;
}): Promise<InterviewEvaluateResponse> {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    const res = await fetch(`${API_BASE}/api/interview/evaluate`, {
      method: "POST",
      headers: authHeaders({ "Content-Type": "application/json" }),
      credentials: "include",
      body: JSON.stringify(payload),
      signal: controller.signal,
    });
    clearTimeout(timer);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return res.json();
  } catch {
    const len = payload.answer_text.trim().split(/\s+/).length;
    const base = Math.min(88, 56 + Math.floor(len / 2));
    const escalated = base > 80 && payload.current_difficulty !== "L3";
    const nextDiff: DifficultyLevel =
      escalated && payload.current_difficulty === "L1"
        ? "L2"
        : escalated && payload.current_difficulty === "L2"
        ? "L3"
        : payload.current_difficulty;
    return {
      session_id: payload.session_id,
      rubric_scores: {
        technical_depth: base,
        clarity: Math.min(92, base + 2),
        problem_solving: Math.max(50, base - 2),
        communication: Math.min(90, base + 1),
      },
      average_score: base,
      concise_feedback:
        "Local offline evaluation: strengthen quantitative latency/memory trade-offs to accelerate escalation.",
      ideal_answer_framework: [
        "1. Mechanism & Bottleneck: Define the core systems constraint directly.",
        "2. Architectural Trade-Off: Compare alternatives with latency/memory bounds.",
        "3. Production Verification: State telemetry metrics confirming improvement.",
      ],
      next_difficulty: nextDiff,
      escalated,
      next_question:
        "Design an asynchronous FastAPI + worker queue inference service that maintains <45ms p95 latency under burst traffic.",
      evaluation_source: "local-fallback",
    };
  }
}

export async function evaluateAdmissionsProfile(payload: {
  student_slug: string;
  exam_percentile: number;
  gpa: number;
  target_branch: string;
  budget_usd_k: number;
  location_pref: string;
}): Promise<AdmissionsEvaluateResponse> {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3500);
    const res = await fetch(`${API_BASE}/api/admissions/evaluate`, {
      method: "POST",
      headers: authHeaders({ "Content-Type": "application/json" }),
      credentials: "include",
      body: JSON.stringify(payload),
      signal: controller.signal,
    });
    clearTimeout(timer);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return res.json();
  } catch {
    const composite = Number((0.55 * payload.exam_percentile + 0.45 * ((payload.gpa / 10) * 100)).toFixed(1));
    return {
      evaluation_id: null,
      composite_index: composite,
      eligibility_verdict: `Local Rule Evaluation (Composite ${composite})`,
      strategic_advice: `Targeting ${payload.target_branch} within $${payload.budget_usd_k}k/yr budget.`,
      safe: [
        {
          institution: "Arizona State University",
          program: `M.S. ${payload.target_branch}`,
          location: "North America",
          tuition_usd_k: 31,
          admit_probability_pct: 89,
          cutoff_note: "Min 72%ile · 7.45 CGPA",
          tier: "Safe",
        },
      ],
      target: [
        {
          institution: "Technical University of Munich (TUM)",
          program: `M.Sc. ${payload.target_branch}`,
          location: "Europe",
          tuition_usd_k: 8,
          admit_probability_pct: 68,
          cutoff_note: "Min 84%ile · 8.35 CGPA",
          tier: "Target",
        },
      ],
      reach: [
        {
          institution: "ETH Zurich",
          program: "M.Sc. Computer Science",
          location: "Europe",
          tuition_usd_k: 3,
          admit_probability_pct: 36,
          cutoff_note: "Min 94%ile · 9.25 CGPA",
          tier: "Reach",
        },
      ],
      timeline: [
        { phase: "Month 1 · Shortlist", window: "Weeks 1–3", task: "Finalize Safe/Target/Reach list and score sends." },
        { phase: "Month 2 · SOP & LORs", window: "Weeks 4–7", task: "Draft Statement of Purpose and secure 3 LORs." },
      ],
      document_checklist: [
        { item: "Official Transcripts & GPA Conversion", priority: "Required", status: "Ready" },
        { item: "Standardized Exam Score Report", priority: "Required", status: "Verified" },
        { item: "Statement of Purpose", priority: "Required", status: "Drafting" },
      ],
      analysis_source: "local-fallback",
    };
  }
}

export async function sendAdmissionsChat(payload: {
  question: string;
  profile_summary: string;
}): Promise<AdmissionsChatResponse> {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3500);
    const res = await fetch(`${API_BASE}/api/admissions/chat`, {
      method: "POST",
      headers: authHeaders({ "Content-Type": "application/json" }),
      credentials: "include",
      body: JSON.stringify(payload),
      signal: controller.signal,
    });
    clearTimeout(timer);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return res.json();
  } catch {
    return {
      answer: `Grounded in your profile (${payload.profile_summary}), focus 60% of applications on Target programs within budget and submit early for merit aid consideration.`,
      source: "local-fallback",
    };
  }
}

// --- Auth, Profile & Custom Rules ---

export async function loginDemoJudge(): Promise<AuthSessionResponse> {
  const res = await fetch(`${API_BASE}/api/auth/demo`, {
    method: "POST",
    credentials: "include",
  });
  if (!res.ok) throw new Error(`Demo login failed (HTTP ${res.status})`);
  const data: AuthSessionResponse = await res.json();
  setStoredToken(data.access_token);
  return data;
}

export async function loginWithPassword(payload: {
  email: string;
  password: string;
}): Promise<AuthSessionResponse> {
  const res = await fetch(`${API_BASE}/api/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "include",
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    let detail = "Invalid email or password";
    try {
      const err = await res.json();
      if (err.detail) detail = err.detail;
    } catch {
      // ignore
    }
    throw new Error(detail);
  }
  const data: AuthSessionResponse = await res.json();
  setStoredToken(data.access_token);
  return data;
}

export async function registerUserAccount(payload: {
  name: string;
  email: string;
  password: string;
  target_role: string;
}): Promise<AuthSessionResponse> {
  const res = await fetch(`${API_BASE}/api/auth/register`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "include",
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    let detail = "Registration failed";
    try {
      const err = await res.json();
      if (err.detail) detail = err.detail;
    } catch {
      // ignore
    }
    throw new Error(detail);
  }
  const data: AuthSessionResponse = await res.json();
  setStoredToken(data.access_token);
  return data;
}

export async function fetchCurrentSession(): Promise<AuthSessionResponse | null> {
  try {
    const token = getStoredToken();
    if (!token) return null;
    const res = await fetch(`${API_BASE}/api/auth/me`, {
      headers: authHeaders(),
      credentials: "include",
      cache: "no-store",
    });
    if (!res.ok) {
      if (res.status === 401) setStoredToken(null);
      return null;
    }
    return res.json();
  } catch {
    return null;
  }
}

export async function logoutSession(): Promise<void> {
  setStoredToken(null);
  try {
    await fetch(`${API_BASE}/api/auth/logout`, {
      method: "POST",
      credentials: "include",
    });
  } catch {
    // ignore
  }
}

export async function fetchUserTwin(): Promise<StudentDigitalTwin | null> {
  try {
    const res = await fetch(`${API_BASE}/api/user/twin`, {
      headers: authHeaders(),
      credentials: "include",
      cache: "no-store",
    });
    if (!res.ok) return null;
    return res.json();
  } catch {
    return null;
  }
}

export async function updateUserProfile(payload: {
  name: string;
  cohort: string;
  program: string;
  target_role: string;
  current_semester: number;
  attendance_pct: number;
  weekly_study_hours: number;
  internal_marks: number;
  assignment_completion_pct: number;
  prior_gpa: number;
  mock_test_avg: number;
  lab_participation_score: number;
  target_exam_score: number;
}): Promise<UserProfileData> {
  const res = await fetch(`${API_BASE}/api/user/profile`, {
    method: "PUT",
    headers: authHeaders({ "Content-Type": "application/json" }),
    credentials: "include",
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    let detail = `Profile update failed (HTTP ${res.status})`;
    try {
      const err = await res.json();
      if (err.detail) detail = err.detail;
    } catch {
      // ignore
    }
    throw new Error(detail);
  }
  return res.json();
}

export async function updateUserLogicRules(payload: {
  low_risk_min: number;
  at_risk_max: number;
  min_attendance_pct: number;
  min_study_hours_week: number;
  ats_deterministic_pct: number;
  target_readiness_goal: number;
}): Promise<UserLogicRulesData> {
  const res = await fetch(`${API_BASE}/api/user/rules`, {
    method: "PUT",
    headers: authHeaders({ "Content-Type": "application/json" }),
    credentials: "include",
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    let detail = `Rules update failed (HTTP ${res.status})`;
    try {
      const err = await res.json();
      if (err.detail) detail = err.detail;
    } catch {
      // ignore
    }
    throw new Error(detail);
  }
  return res.json();
}
