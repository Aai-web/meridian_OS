"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  CheckCircle2,
  Circle,
  GraduationCap,
  MessageSquare,
  Send,
  Sparkles,
} from "lucide-react";
import { evaluateAdmissionsProfile, sendAdmissionsChat } from "@/lib/api";
import { useMeridian } from "@/context/MeridianContext";
import { AdmissionsEvaluateResponse } from "@/types/meridian";

const BRANCHES = [
  "AI & Machine Learning",
  "Computer Science & Systems",
  "Data Science & Analytics",
  "Embedded & Robotics",
];

const LOCATIONS = ["Any", "North America", "Europe", "India / APAC"];

interface ChatTurn {
  role: "user" | "assistant";
  text: string;
  source?: string;
}

export function AdmissionsCopilotView() {
  const { activeStudentId, activeTwin } = useMeridian();

  const [examPercentile, setExamPercentile] = useState<number>(91.5);
  const [gpa, setGpa] = useState<number>(activeTwin.academic_health.current_gpa || 8.65);
  const [targetBranch, setTargetBranch] = useState<string>("AI & Machine Learning");
  const [budgetUsdK, setBudgetUsdK] = useState<number>(42);
  const [locationPref, setLocationPref] = useState<string>("Any");

  const [loading, setLoading] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [result, setResult] = useState<AdmissionsEvaluateResponse | null>(null);
  const [checkedDocs, setCheckedDocs] = useState<Record<string, boolean>>({});

  // Grounded Copilot Chat
  const [chatInput, setChatInput] = useState<string>("");
  const [chatSending, setChatSending] = useState<boolean>(false);
  const [chatHistory, setChatHistory] = useState<ChatTurn[]>([
    {
      role: "assistant",
      text: "Grounded Admission Copilot ready. Run an eligibility evaluation or ask about Safe/Target/Reach strategy, funding, or document deadlines.",
      source: "copilot",
    },
  ]);

  const runEvaluation = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await evaluateAdmissionsProfile({
        student_slug: activeStudentId,
        exam_percentile: examPercentile,
        gpa,
        target_branch: targetBranch,
        budget_usd_k: budgetUsdK,
        location_pref: locationPref,
      });
      setResult(res);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to evaluate admissions");
    } finally {
      setLoading(false);
    }
  }, [activeStudentId, budgetUsdK, examPercentile, gpa, locationPref, targetBranch]);

  useEffect(() => {
    void runEvaluation();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleChatSubmit = async (promptText?: string) => {
    const q = (promptText ?? chatInput).trim();
    if (!q || chatSending) return;

    setChatHistory((prev) => [...prev, { role: "user", text: q }]);
    if (!promptText) setChatInput("");
    setChatSending(true);

    const summary = result
      ? `Exam ${examPercentile}%ile, GPA ${gpa}, Branch ${targetBranch}, Budget $${budgetUsdK}k/yr, Safe: ${result.safe
          .map((s) => s.institution)
          .join(", ")}, Target: ${result.target
          .map((s) => s.institution)
          .join(", ")}, Reach: ${result.reach.map((s) => s.institution).join(", ")}`
      : `Exam ${examPercentile}%ile, GPA ${gpa}, Branch ${targetBranch}, Budget $${budgetUsdK}k/yr`;

    try {
      const reply = await sendAdmissionsChat({ question: q, profile_summary: summary });
      setChatHistory((prev) => [
        ...prev,
        { role: "assistant", text: reply.answer, source: reply.source },
      ]);
    } catch {
      setChatHistory((prev) => [
        ...prev,
        {
          role: "assistant",
          text: "Unable to reach admissions chat endpoint right now; verify FastAPI backend is running.",
          source: "offline",
        },
      ]);
    } finally {
      setChatSending(false);
    }
  };

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 border-b border-hairline pb-5 md:flex-row md:items-end">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-[11px] uppercase tracking-wider text-muted">
              MOD-07 · GROUNDED ADMISSION COPILOT
            </span>
            <span className="rounded border border-emerald/30 bg-emerald-50 px-2 py-0.5 font-mono text-[10px] font-medium text-emerald">
              RULE ENGINE + GEMINI GROUNDED Q&A
            </span>
          </div>
          <h1 className="mt-1.5 text-2xl font-semibold tracking-tight text-ink">
            College Eligibility &amp; Admission Planner
          </h1>
          <p className="mt-0.5 text-xs text-muted">
            Check Safe, Target, and Reach schools for your GPA, exam percentile, and budget, plus an interactive checklist and Q&amp;A copilot.
          </p>
        </div>
      </div>

      {/* Calculator Form */}
      <section className="instrument-card p-5">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-6 items-end">
          <div>
            <label className="block text-[11px] font-medium text-muted">Exam Percentile</label>
            <input
              type="number"
              min={40}
              max={100}
              step={0.5}
              value={examPercentile}
              onChange={(e) => setExamPercentile(Number(e.target.value))}
              className="mt-1 h-9 w-full rounded-pill border border-hairline bg-canvas px-3 font-mono text-xs text-ink"
            />
          </div>

          <div>
            <label className="block text-[11px] font-medium text-muted">Prior CGPA (0–10)</label>
            <input
              type="number"
              min={0}
              max={10.0}
              step={0.1}
              value={gpa}
              onChange={(e) => setGpa(Number(e.target.value))}
              className="mt-1 h-9 w-full rounded-pill border border-hairline bg-canvas px-3 font-mono text-xs text-ink"
            />
          </div>

          <div>
            <label className="block text-[11px] font-medium text-muted">Target Branch</label>
            <select
              value={targetBranch}
              onChange={(e) => setTargetBranch(e.target.value)}
              className="mt-1 h-9 w-full rounded-pill border border-hairline bg-canvas px-2.5 text-xs text-ink"
            >
              {BRANCHES.map((b) => (
                <option key={b} value={b}>
                  {b}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-medium text-muted">Budget ($k/yr)</label>
            <input
              type="number"
              min={2}
              max={120}
              step={1}
              value={budgetUsdK}
              onChange={(e) => setBudgetUsdK(Number(e.target.value))}
              className="mt-1 h-9 w-full rounded-pill border border-hairline bg-canvas px-3 font-mono text-xs text-ink"
            />
          </div>

          <div>
            <label className="block text-[11px] font-medium text-muted">Location</label>
            <select
              value={locationPref}
              onChange={(e) => setLocationPref(e.target.value)}
              className="mt-1 h-9 w-full rounded-pill border border-hairline bg-canvas px-2.5 text-xs text-ink"
            >
              {LOCATIONS.map((loc) => (
                <option key={loc} value={loc}>
                  {loc}
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            onClick={() => void runEvaluation()}
            disabled={loading}
            className="h-9 rounded-pill bg-emerald px-4 text-xs font-medium text-surface hover:bg-emerald-800 disabled:opacity-60"
          >
            {loading ? "Evaluating..." : "Evaluate Eligibility"}
          </button>
        </div>

        {errorMsg && (
          <div className="mt-3 rounded border border-crimson/30 bg-crimson-50 px-3 py-2 text-xs text-crimson-700">
            {errorMsg}
          </div>
        )}
      </section>

      {loading && !result ? (
        <div className="instrument-card p-6 space-y-3 animate-pulse">
          <div className="h-4 w-1/3 rounded bg-canvas" />
          <div className="h-24 w-full rounded bg-canvas" />
        </div>
      ) : result ? (
        <>
          {/* Verdict Banner */}
          <section className="instrument-card p-5 flex flex-col justify-between gap-4 md:flex-row md:items-center">
            <div className="space-y-1">
              <div className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-wider text-emerald">
                <GraduationCap className="h-4 w-4" />
                <span>ELIGIBILITY VERDICT · {result.analysis_source}</span>
              </div>
              <h2 className="text-base font-semibold text-ink">{result.eligibility_verdict}</h2>
              <p className="text-xs text-muted">{result.strategic_advice}</p>
            </div>
            <div className="shrink-0 rounded-pill border border-hairline bg-canvas px-4 py-2.5 text-right">
              <div className="text-[10px] text-muted">Composite Index</div>
              <div className="font-mono text-2xl font-semibold tabular-nums text-ink">
                {result.composite_index.toFixed(1)}
              </div>
            </div>
          </section>

          {/* 3-Column Safe / Target / Reach Grid */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
            {(
              [
                { title: "Safe Institutions", items: result.safe, badgeCls: "border-emerald/30 bg-emerald-50 text-emerald" },
                { title: "Target Institutions", items: result.target, badgeCls: "border-amber/30 bg-amber-50 text-amber-700" },
                { title: "Reach Institutions", items: result.reach, badgeCls: "border-hairline bg-canvas text-ink" },
              ] as const
            ).map((bucket) => (
              <section key={bucket.title} className="instrument-card p-4 space-y-3">
                <div className="flex items-center justify-between border-b border-hairline pb-2.5">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-ink">
                    {bucket.title}
                  </h3>
                  <span className={`rounded border px-1.5 py-0.5 font-mono text-[10px] ${bucket.badgeCls}`}>
                    {bucket.items.length}
                  </span>
                </div>

                {bucket.items.length === 0 ? (
                  <div className="py-4 text-xs text-muted">No schools in this band under current filters.</div>
                ) : (
                  <div className="space-y-2.5">
                    {bucket.items.map((school) => (
                      <div
                        key={school.institution}
                        className="rounded-pill border border-hairline bg-canvas p-3 space-y-1.5"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="text-xs font-semibold text-ink">{school.institution}</div>
                          <span className="font-mono text-xs font-semibold tabular-nums text-emerald">
                            {school.admit_probability_pct}%
                          </span>
                        </div>
                        <div className="text-[11px] text-ink/80">{school.program}</div>
                        <div className="flex items-center justify-between font-mono text-[10px] text-muted">
                          <span>{school.location}</span>
                          <span>${school.tuition_usd_k.toFixed(1)}k/yr</span>
                        </div>
                        <div className="font-mono text-[10px] text-muted pt-1 border-t border-hairline">
                          {school.cutoff_note}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            ))}
          </div>

          {/* Bottom Split: Checklist + Timeline vs Grounded Copilot Chat */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Timeline & Checklist */}
            <div className="lg:col-span-6 space-y-5">
              <section className="instrument-card p-5 space-y-3">
                <h3 className="text-sm font-semibold text-ink">Required Document Checklist</h3>
                <div className="space-y-2">
                  {result.document_checklist.map((doc) => {
                    const isChecked = Boolean(checkedDocs[doc.item]);
                    return (
                      <button
                        key={doc.item}
                        type="button"
                        onClick={() =>
                          setCheckedDocs((prev) => ({ ...prev, [doc.item]: !prev[doc.item] }))
                        }
                        className="flex w-full items-center justify-between rounded-pill border border-hairline bg-canvas px-3 py-2 text-left hover:border-emerald/40"
                      >
                        <span className="flex items-center gap-2 text-xs">
                          {isChecked ? (
                            <CheckCircle2 className="h-4 w-4 text-emerald shrink-0" />
                          ) : (
                            <Circle className="h-4 w-4 text-muted shrink-0" />
                          )}
                          <span className={isChecked ? "line-through text-muted" : "font-medium text-ink"}>
                            {doc.item}
                          </span>
                        </span>
                        <span className="font-mono text-[10px] text-muted">
                          {isChecked ? "Completed" : doc.status}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </section>

              <section className="instrument-card p-5 space-y-3">
                <h3 className="text-sm font-semibold text-ink">Admission Execution Timeline</h3>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {result.timeline.map((phase) => (
                    <div
                      key={phase.phase}
                      className="rounded-pill border border-hairline bg-canvas p-3 space-y-1"
                    >
                      <div className="flex items-center justify-between font-mono text-[10px] text-emerald">
                        <span>{phase.phase}</span>
                        <span className="text-muted">{phase.window}</span>
                      </div>
                      <p className="text-[11px] leading-relaxed text-ink/90">{phase.task}</p>
                    </div>
                  ))}
                </div>
              </section>
            </div>

            {/* Interactive Grounded Copilot Chat */}
            <section className="instrument-card lg:col-span-6 p-5 flex flex-col justify-between min-h-[420px]">
              <div>
                <div className="flex items-center justify-between border-b border-hairline pb-3">
                  <div className="flex items-center gap-2">
                    <Sparkles className="h-4 w-4 text-emerald" />
                    <h3 className="text-sm font-semibold text-ink">Grounded AI Admission Copilot</h3>
                  </div>
                  <MessageSquare className="h-4 w-4 text-muted" />
                </div>

                {/* Quick Chips */}
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {[
                    "Compare Target vs Reach ROI",
                    "Which documents are time-critical?",
                    "How to offset budget gap?",
                  ].map((chip) => (
                    <button
                      key={chip}
                      type="button"
                      onClick={() => void handleChatSubmit(chip)}
                      className="rounded-pill border border-hairline bg-canvas px-2.5 py-1 text-[11px] text-ink hover:border-emerald"
                    >
                      {chip}
                    </button>
                  ))}
                </div>

                {/* Messages */}
                <div className="mt-4 max-h-64 space-y-2.5 overflow-y-auto pr-1">
                  {chatHistory.map((msg, idx) => (
                    <div
                      key={idx}
                      className={`rounded-pill border p-3 text-xs leading-relaxed ${
                        msg.role === "user"
                          ? "ml-8 border-ink/20 bg-surface text-ink"
                          : "mr-6 border-hairline bg-canvas text-ink"
                      }`}
                    >
                      <div className="mb-1 flex items-center justify-between font-mono text-[9px] uppercase text-muted">
                        <span>{msg.role === "user" ? "YOU" : "MERIDIAN COPILOT"}</span>
                        {msg.source && <span>{msg.source}</span>}
                      </div>
                      <p>{msg.text}</p>
                    </div>
                  ))}
                  {chatSending && (
                    <div className="mr-6 rounded-pill border border-hairline bg-canvas p-3 text-xs text-muted animate-pulse">
                      Evaluating grounded response...
                    </div>
                  )}
                </div>
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void handleChatSubmit();
                }}
                className="mt-4 flex items-center gap-2 border-t border-hairline pt-3"
              >
                <input
                  value={chatInput}
                  onChange={(e) => setChatInput(e.target.value)}
                  placeholder="Ask about cutoffs, scholarships, SOP focus, or deadlines..."
                  className="h-9 flex-1 rounded-pill border border-hairline bg-canvas px-3 text-xs text-ink placeholder:text-muted focus:border-emerald focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={chatSending || !chatInput.trim()}
                  className="inline-flex h-9 items-center gap-1.5 rounded-pill bg-emerald px-3.5 text-xs font-medium text-surface hover:bg-emerald-800 disabled:opacity-50"
                >
                  <Send className="h-3.5 w-3.5" />
                  Ask
                </button>
              </form>
            </section>
          </div>
        </>
      ) : null}
    </div>
  );
}
