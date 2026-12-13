"use client";

import React, { useCallback, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Briefcase,
  Check,
  CheckCircle2,
  Copy,
  FileSearch,
  FileText,
  Sparkles,
  Upload,
} from "lucide-react";
import { analyzeResumeUpload, generateRoadmap } from "@/lib/api";
import { useMeridian } from "@/context/MeridianContext";
import { ResumeAnalyzeResponse } from "@/types/meridian";

const TARGET_ROLES = [
  "ML Systems Engineer",
  "Quantitative Researcher",
  "Full-Stack Systems Engineer",
  "Embedded Firmware Engineer",
  "Data Scientist",
];

const SAMPLE_RESUME_TEXT = `Arjun Mehta — ML Systems Engineer Candidate
Education: B.Tech Computer Science & AI Systems (CGPA: 8.65 / 10.00)

Experience:
- Built FastAPI backend endpoints and PyTorch training scripts for multi-class document classification.
- Worked on Docker containers and Redis caching for internal student telemetry dashboard.
- Assisted research lab with C++ benchmarking scripts and Linux cluster job scheduling.

Projects:
- Distributed Training Pipeline: Implemented PyTorch DDP training across 4 GPUs with gRPC telemetry streaming.
- Neural Document Classifier: Automated PDF ingestion and TF-IDF + Ridge classification achieving 94.2% F1.

Skills: Python, PyTorch, C++, FastAPI, Docker, Redis, Linux, Git, gRPC, PostgreSQL`;

const INITIAL_ANALYSIS: ResumeAnalyzeResponse = {
  analysis_id: null,
  filename: "arjun_mehta_sample.txt",
  target_role: "ML Systems Engineer",
  ats_score: 79.4,
  score_breakdown: {
    deterministic_score: 81.0,
    deterministic_weight: 0.6,
    semantic_score: 77.0,
    semantic_weight: 0.4,
    tfidf_similarity: 64.2,
    section_completeness: 100.0,
    quantified_impact_score: 72.5,
  },
  matched_skills: ["Python", "PyTorch", "C++", "FastAPI", "Docker", "Redis", "Linux", "gRPC"],
  missing_skills: ["CUDA", "Triton", "vLLM", "ONNX", "TensorRT", "Kubernetes", "Quantization", "Profiling"],
  bullet_diffs: [
    {
      original:
        "Built FastAPI backend endpoints and PyTorch training scripts for multi-class document classification.",
      rewritten_star:
        "Architected asynchronous FastAPI inference endpoints serving PyTorch classifiers, cutting p95 response latency by 41% across 12k+ daily requests.",
      impact_reason: "Adds architectural ownership, concrete scale, and measurable p95 latency reduction.",
    },
    {
      original:
        "Worked on Docker containers and Redis caching for internal student telemetry dashboard.",
      rewritten_star:
        "Containerized multi-worker ML telemetry services with Docker and Redis read-through caching, reducing cold-start overhead by 62% and DB load by 3.4x.",
      impact_reason: "Replaces passive 'Worked on' phrasing with quantified caching efficiency.",
    },
    {
      original:
        "Assisted research lab with C++ benchmarking scripts and Linux cluster job scheduling.",
      rewritten_star:
        "Engineered automated C++ micro-benchmarking harnesses on Linux GPU nodes, uncovering a 19% memory-copy bottleneck in multi-node training runs.",
      impact_reason: "Demonstrates systems debugging depth and measurable throughput discovery.",
    },
  ],
  top_3_career_matches: [
    {
      role: "ML Systems Engineer",
      match_pct: 86.4,
      salary_range: "$155K – $215K",
      growth_outlook: "+28% YoY demand",
      rationale: "Strong Python/PyTorch/C++ & FastAPI base; closing CUDA/Triton/vLLM gaps pushes fit >93%.",
    },
    {
      role: "Full-Stack Systems Engineer",
      match_pct: 81.2,
      salary_range: "$135K – $185K",
      growth_outlook: "+21% YoY demand",
      rationale: "Production API, Docker, Redis, and PostgreSQL experience translates immediately.",
    },
    {
      role: "Data Scientist",
      match_pct: 77.8,
      salary_range: "$138K – $192K",
      growth_outlook: "+24% YoY demand",
      rationale: "Solid modeling & TF-IDF/PyTorch track record; add causal inference & A/B metrics.",
    },
  ],
  extracted_char_count: SAMPLE_RESUME_TEXT.length,
  analysis_source: "preview",
  inference_ms: 6.2,
};

export function ResumeAnalyzerView() {
  const router = useRouter();
  const { activeStudentId, activeTwin, refreshTelemetry, userRules } = useMeridian();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [targetRole, setTargetRole] = useState<string>(activeTwin.target_role || "ML Systems Engineer");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [resumeText, setResumeText] = useState<string>(SAMPLE_RESUME_TEXT);
  const [isDragging, setIsDragging] = useState<boolean>(false);
  const [loading, setLoading] = useState<boolean>(false);
  const [syncingRoadmap, setSyncingRoadmap] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [analysis, setAnalysis] = useState<ResumeAnalyzeResponse>(INITIAL_ANALYSIS);
  const [copiedIdx, setCopiedIdx] = useState<number | null>(null);

  const runAnalysis = useCallback(
    async (fileToUse: File | null, textToUse: string, roleToUse: string) => {
      setErrorMsg(null);
      setLoading(true);
      try {
        const res = await analyzeResumeUpload({
          file: fileToUse,
          resumeText: textToUse,
          targetRole: roleToUse,
          studentSlug: activeStudentId,
        });
        setAnalysis(res);
      } catch (err) {
        setErrorMsg(err instanceof Error ? err.message : "Failed to analyze resume");
      } finally {
        setLoading(false);
      }
    },
    [activeStudentId]
  );

  const handleFileSelect = (file: File | null) => {
    if (!file) return;
    setSelectedFile(file);
    void runAnalysis(file, resumeText, targetRole);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0] ?? null;
    handleFileSelect(file);
  };

  const handleCopyRewrite = async (text: string, idx: number) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedIdx(idx);
      setTimeout(() => setCopiedIdx(null), 1600);
    } catch {
      // clipboard blocked
    }
  };

  const handleSyncToRoadmap = async () => {
    setSyncingRoadmap(true);
    setErrorMsg(null);
    try {
      await generateRoadmap({
        student_slug: activeStudentId,
        target_role: analysis.target_role,
        missing_skills: analysis.missing_skills,
      });
      await refreshTelemetry();
      router.push("/roadmap");
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to sync gaps to roadmap");
    } finally {
      setSyncingRoadmap(false);
    }
  };

  const detWidth = Math.min(100, analysis.score_breakdown.deterministic_score);
  const semWidth = Math.min(100, analysis.score_breakdown.semantic_score);

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 border-b border-hairline pb-5 md:flex-row md:items-end">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-[11px] uppercase tracking-wider text-muted">
              MOD-04 · ATS & RESUME INTELLIGENCE
            </span>
            <span className="rounded border border-emerald/30 bg-emerald-50 px-2 py-0.5 font-mono text-[10px] font-medium text-emerald">
              {userRules
                ? `${userRules.ats_deterministic_pct}% DETERMINISTIC + ${userRules.ats_semantic_pct}% GEMINI SEMANTIC`
                : "60% DETERMINISTIC + 40% GEMINI SEMANTIC"}
            </span>
          </div>
          <h1 className="mt-1.5 text-2xl font-semibold tracking-tight text-ink">
            Resume ATS Checker &amp; Bullet Improver
          </h1>
          <p className="mt-0.5 text-xs text-muted">
            Upload your PDF resume to check role keyword fit, compare strong STAR bullet rewrites, and sync skill gaps to your study plan.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void handleSyncToRoadmap()}
          disabled={syncingRoadmap}
          className="inline-flex items-center gap-2 rounded-pill bg-emerald px-4 py-2 text-xs font-medium text-surface hover:bg-emerald-800 disabled:opacity-60"
        >
          {syncingRoadmap ? "Generating 4-Week Path..." : "Sync Gaps to Learning Path"}
          <ArrowRight className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Upload & Target Role Bar */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="instrument-card lg:col-span-5 p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-sm font-semibold text-ink">
              <FileSearch className="h-4 w-4 text-emerald" />
              <span>Resume Ingestion</span>
            </div>
            <span className="font-mono text-[10px] text-muted">PDF / TXT</span>
          </div>

          {/* Drag & Drop PDF Zone */}
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={handleDrop}
            onClick={() => fileInputRef.current?.click()}
            className={`cursor-pointer rounded-panel border border-dashed p-5 text-center transition-colors ${
              isDragging
                ? "border-emerald bg-emerald-50/60"
                : "border-hairline bg-canvas hover:border-ink/40"
            }`}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept=".pdf,.txt"
              className="hidden"
              onChange={(e) => handleFileSelect(e.target.files?.[0] ?? null)}
            />
            <Upload className="mx-auto h-5 w-5 text-emerald" />
            <div className="mt-2 text-xs font-medium text-ink">
              {selectedFile
                ? `Selected: ${selectedFile.name}`
                : "Drop PDF resume here or click to browse"}
            </div>
            <div className="mt-1 text-[11px] text-muted">
              Parsed server-side via pdfplumber · Max 10 MB
            </div>
          </div>

          {/* Target Role + Paste Text Fallback */}
          <div>
            <label className="block text-[11px] font-medium text-muted">
              Target Role Calibration
            </label>
            <select
              value={targetRole}
              onChange={(e) => setTargetRole(e.target.value)}
              className="mt-1 h-9 w-full rounded-pill border border-hairline bg-canvas px-3 text-xs font-medium text-ink focus:border-emerald focus:outline-none"
            >
              {TARGET_ROLES.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
          </div>

          <div>
            <div className="mb-1 flex items-center justify-between">
              <label className="text-[11px] font-medium text-muted">
                Or Paste Resume Text
              </label>
              <button
                type="button"
                onClick={() => {
                  setSelectedFile(null);
                  setResumeText(SAMPLE_RESUME_TEXT);
                }}
                className="font-mono text-[10px] text-emerald hover:underline"
              >
                Load Sample
              </button>
            </div>
            <textarea
              rows={5}
              value={resumeText}
              onChange={(e) => setResumeText(e.target.value)}
              className="w-full rounded-pill border border-hairline bg-canvas p-2.5 font-mono text-[11px] leading-relaxed text-ink focus:border-emerald focus:outline-none"
            />
          </div>

          {errorMsg && (
            <div className="rounded border border-crimson/30 bg-crimson-50 px-3 py-2 text-xs text-crimson-700">
              {errorMsg}
            </div>
          )}

          <button
            type="button"
            onClick={() => void runAnalysis(selectedFile, resumeText, targetRole)}
            disabled={loading}
            className="w-full rounded-pill bg-ink px-4 py-2 text-xs font-medium text-surface hover:bg-ink/90 disabled:opacity-60"
          >
            {loading ? "Running Hybrid ATS Audit..." : "Run Hybrid ATS Audit"}
          </button>
        </div>

        {/* Right: Hybrid ATS Score Breakdown & Skills */}
        <div className="lg:col-span-7 space-y-6">
          <section className="instrument-card p-5 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-hairline pb-3.5">
              <div className="flex items-center gap-2">
                <FileText className="h-4 w-4 text-emerald" />
                <div>
                  <div className="text-sm font-semibold text-ink">
                    Hybrid ATS Score · {analysis.target_role}
                  </div>
                  <div className="font-mono text-[10px] text-muted">
                    {analysis.filename} · Source: {analysis.analysis_source} ·{" "}
                    {analysis.inference_ms.toFixed(1)}ms
                  </div>
                </div>
              </div>

              <div className="text-right">
                <span className="font-mono text-3xl font-semibold tabular-nums text-ink">
                  {analysis.ats_score.toFixed(1)}
                </span>
                <span className="ml-1 font-mono text-xs text-muted">/ 100</span>
              </div>
            </div>

            {/* Deterministic vs Semantic Split Bar */}
            <div className="space-y-3">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="rounded-pill border border-hairline bg-canvas p-3">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-ink">
                      Deterministic ({Math.round(analysis.score_breakdown.deterministic_weight * 100)}%)
                    </span>
                    <span className="font-mono font-semibold tabular-nums text-emerald">
                      {analysis.score_breakdown.deterministic_score.toFixed(1)}
                    </span>
                  </div>
                  <div className="mt-2 h-2 w-full rounded-full bg-hairline overflow-hidden">
                    <div className="h-full bg-emerald" style={{ width: `${detWidth}%` }} />
                  </div>
                  <div className="mt-2 flex justify-between font-mono text-[10px] tabular-nums text-muted">
                    <span>TF-IDF {analysis.score_breakdown.tfidf_similarity.toFixed(0)}%</span>
                    <span>Sections {analysis.score_breakdown.section_completeness.toFixed(0)}%</span>
                    <span>Impact {analysis.score_breakdown.quantified_impact_score.toFixed(0)}%</span>
                  </div>
                </div>

                <div className="rounded-pill border border-hairline bg-canvas p-3">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-ink">
                      Semantic Alignment ({Math.round(analysis.score_breakdown.semantic_weight * 100)}%)
                    </span>
                    <span className="font-mono font-semibold tabular-nums text-ink">
                      {analysis.score_breakdown.semantic_score.toFixed(1)}
                    </span>
                  </div>
                  <div className="mt-2 h-2 w-full rounded-full bg-hairline overflow-hidden">
                    <div className="h-full bg-ink" style={{ width: `${semWidth}%` }} />
                  </div>
                  <div className="mt-2 font-mono text-[10px] text-muted">
                    Role depth, ownership & STAR impact calibration
                  </div>
                </div>
              </div>
            </div>

            {/* Matched vs Missing Skills */}
            <div className="grid grid-cols-1 gap-4 border-t border-hairline pt-4 sm:grid-cols-2">
              <div>
                <div className="mb-2 flex items-center justify-between font-mono text-[10px] uppercase tracking-wider text-muted">
                  <span>Matched Skills</span>
                  <span className="text-emerald">{analysis.matched_skills.length}</span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {analysis.matched_skills.map((sk) => (
                    <span
                      key={sk}
                      className="inline-flex items-center gap-1 rounded border border-emerald/25 bg-emerald-50 px-2 py-0.5 font-mono text-[11px] text-emerald"
                    >
                      <CheckCircle2 className="h-3 w-3" />
                      {sk}
                    </span>
                  ))}
                </div>
              </div>

              <div>
                <div className="mb-2 flex items-center justify-between font-mono text-[10px] uppercase tracking-wider text-muted">
                  <span>Missing Role Keywords</span>
                  <span className="text-amber-700">{analysis.missing_skills.length}</span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {analysis.missing_skills.map((sk) => (
                    <span
                      key={sk}
                      className="rounded border border-amber/30 bg-amber-50 px-2 py-0.5 font-mono text-[11px] text-amber-700"
                    >
                      + {sk}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          </section>

          {/* Top 3 Career Match Cards */}
          <section className="grid grid-cols-1 gap-3 md:grid-cols-3">
            {analysis.top_3_career_matches.map((match, idx) => (
              <div key={match.role} className="instrument-card p-4 flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-[10px] uppercase text-muted">
                      RANK #{idx + 1}
                    </span>
                    <span className="font-mono text-sm font-semibold tabular-nums text-emerald">
                      {match.match_pct.toFixed(1)}%
                    </span>
                  </div>
                  <div className="mt-1.5 flex items-center gap-1.5 text-sm font-semibold text-ink">
                    <Briefcase className="h-3.5 w-3.5 text-muted shrink-0" />
                    <span className="truncate">{match.role}</span>
                  </div>
                  <p className="mt-1.5 text-[11px] leading-relaxed text-muted">{match.rationale}</p>
                </div>
                <div className="mt-3 border-t border-hairline pt-2 flex items-center justify-between gap-2 font-mono text-[10px] tabular-nums text-ink">
                  <span>{match.salary_range}</span>
                  {typeof match.cosine_similarity === "number" && match.cosine_similarity > 0 && (
                    <span className="rounded border border-hairline bg-canvas px-1.5 py-0.5 text-muted">
                      cos {match.cosine_similarity.toFixed(3)}
                    </span>
                  )}
                  <span className="text-emerald">{match.growth_outlook}</span>
                </div>
              </div>
            ))}
          </section>
        </div>
      </div>

      {/* Git-Style Side-by-Side Bullet Diff Viewer */}
      <section className="instrument-card overflow-hidden">
        <div className="flex items-center justify-between border-b border-hairline bg-canvas px-5 py-3">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-emerald" />
            <h2 className="text-sm font-semibold text-ink">
              Git-Style Side-by-Side STAR Bullet Diff Viewer
            </h2>
          </div>
          <span className="font-mono text-[11px] text-muted">
            {analysis.bullet_diffs.length} REWRITES
          </span>
        </div>

        <div className="divide-y divide-hairline">
          {analysis.bullet_diffs.map((diff, idx) => (
            <div key={idx} className="p-5 space-y-3">
              <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
                {/* Original Red Diff */}
                <div className="rounded-pill border border-crimson/25 border-l-4 border-l-crimson bg-crimson-50/60 p-3.5">
                  <div className="mb-1 font-mono text-[10px] font-semibold uppercase text-crimson-700">
                    - ORIGINAL BULLET
                  </div>
                  <p className="text-xs leading-relaxed text-ink">{diff.original}</p>
                </div>

                {/* Rewritten Emerald STAR Diff */}
                <div className="rounded-pill border border-emerald/25 border-l-4 border-l-emerald bg-emerald-50/60 p-3.5">
                  <div className="mb-1 flex items-center justify-between">
                    <span className="font-mono text-[10px] font-semibold uppercase text-emerald">
                      + STAR REWRITE
                    </span>
                    <button
                      type="button"
                      onClick={() => void handleCopyRewrite(diff.rewritten_star, idx)}
                      className="inline-flex items-center gap-1 rounded border border-emerald/30 bg-surface px-2 py-0.5 font-mono text-[10px] text-emerald hover:bg-emerald hover:text-surface transition-colors"
                    >
                      {copiedIdx === idx ? (
                        <>
                          <Check className="h-3 w-3" />
                          Copied
                        </>
                      ) : (
                        <>
                          <Copy className="h-3 w-3" />
                          Copy
                        </>
                      )}
                    </button>
                  </div>
                  <p className="text-xs leading-relaxed text-ink">{diff.rewritten_star}</p>
                </div>
              </div>

              <div className="font-mono text-[11px] text-muted">
                <span className="text-ink font-semibold">Impact Reason:</span> {diff.impact_reason}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Contextual Next Step Guided Bar */}
      <section
        aria-label="Recommended Next Step"
        className="flex flex-col items-start justify-between gap-3 rounded-panel border border-hairline bg-surface px-6 py-4 sm:flex-row sm:items-center"
      >
        <div>
          <div className="font-mono text-[10px] font-semibold uppercase tracking-wider text-muted">
            NEXT STEP IN GUIDED WORKFLOW · STEP 3 OF 4
          </div>
          <p className="mt-0.5 text-xs text-ink">
            Found {analysis.missing_skills.length} missing keywords for {analysis.target_role} — convert gaps into a 4-week study plan.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void handleSyncToRoadmap()}
          disabled={syncingRoadmap}
          className="inline-flex h-9 items-center gap-2 rounded-pill bg-emerald px-4 text-xs font-medium text-surface hover:bg-emerald-800 disabled:opacity-60 whitespace-nowrap shrink-0 transition-colors"
        >
          <span>{syncingRoadmap ? "Syncing Study Plan..." : "Sync Gaps to 4-Week Study Plan"}</span>
          <ArrowRight className="h-3.5 w-3.5" />
        </button>
      </section>
    </div>
  );
}
