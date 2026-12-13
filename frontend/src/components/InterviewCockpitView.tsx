"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowUpRight,
  CheckCircle2,
  MessageSquareCode,
  Mic,
  MicOff,
  RefreshCw,
  Send,
  Volume2,
  VolumeX,
} from "lucide-react";
import {
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  ResponsiveContainer,
  Tooltip,
} from "recharts";
import { evaluateInterviewTurn, startInterviewSession } from "@/lib/api";
import { useMeridian } from "@/context/MeridianContext";
import {
  DifficultyLevel,
  InterviewEvaluateResponse,
  InterviewRubricScores,
} from "@/types/meridian";

const ROLES = [
  "ML Systems Engineer",
  "Quantitative Researcher",
  "Full-Stack Systems Engineer",
  "Embedded Firmware Engineer",
  "Data Scientist",
];

interface SpeechRecognitionInstance {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

interface SpeechRecognitionEventLike {
  results: {
    length: number;
    [idx: number]: {
      isFinal: boolean;
      [subIdx: number]: { transcript: string };
    };
  };
}

export function InterviewCockpitView() {
  const { activeStudentId, activeTwin } = useMeridian();

  const [targetRole, setTargetRole] = useState<string>(
    ROLES.includes(activeTwin.target_role) ? activeTwin.target_role : "ML Systems Engineer"
  );
  const [difficulty, setDifficulty] = useState<DifficultyLevel>("L1");
  const [sessionId, setSessionId] = useState<string>("int-init");
  const [question, setQuestion] = useState<string>(
    "Explain the memory and compute trade-offs between FP32, FP16, and INT8 inference for neural networks."
  );
  const [questionSource, setQuestionSource] = useState<string>("curated-bank");
  const [answerText, setAnswerText] = useState<string>("");
  const [turnNumber, setTurnNumber] = useState<number>(1);
  const [evaluating, setEvaluating] = useState<boolean>(false);
  const [starting, setStarting] = useState<boolean>(false);
  const [latestEval, setLatestEval] = useState<InterviewEvaluateResponse | null>(null);
  const [scores, setScores] = useState<InterviewRubricScores>({
    technical_depth: 74,
    clarity: 76,
    problem_solving: 72,
    communication: 78,
  });

  // Web Speech API state
  const [speechSupported, setSpeechSupported] = useState<boolean>(false);
  const [isListening, setIsListening] = useState<boolean>(false);
  const [voiceOutputEnabled, setVoiceOutputEnabled] = useState<boolean>(false);
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);

  useEffect(() => {
    if (typeof window !== "undefined") {
      const win = window as unknown as Record<string, unknown>;
      setSpeechSupported(Boolean(win.SpeechRecognition || win.webkitSpeechRecognition));
    }
  }, []);

  const speakText = useCallback(
    (text: string) => {
      if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(text);
      utter.rate = 1.02;
      window.speechSynthesis.speak(utter);
    },
    []
  );

  const handleStartSession = useCallback(
    async (roleOverride?: string, diffOverride?: DifficultyLevel) => {
      const useRole = roleOverride ?? targetRole;
      const useDiff = diffOverride ?? difficulty;
      setStarting(true);
      setLatestEval(null);
      setTurnNumber(1);
      setAnswerText("");
      try {
        const res = await startInterviewSession({
          student_slug: activeStudentId,
          target_role: useRole,
          difficulty: useDiff,
        });
        setSessionId(res.session_id);
        setQuestion(res.opening_question);
        setQuestionSource(res.question_source);
        setDifficulty(res.difficulty);
        if (voiceOutputEnabled) {
          speakText(res.opening_question);
        }
      } finally {
        setStarting(false);
      }
    },
    [activeStudentId, difficulty, speakText, targetRole, voiceOutputEnabled]
  );

  useEffect(() => {
    void handleStartSession(targetRole, "L1");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const toggleMic = () => {
    if (typeof window === "undefined") return;
    if (isListening && recognitionRef.current) {
      recognitionRef.current.stop();
      setIsListening(false);
      return;
    }

    const win = window as unknown as Record<string, new () => SpeechRecognitionInstance>;
    const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!SpeechRec) return;

    const recognition = new SpeechRec();
    recognition.continuous = true;
    recognition.interimResults = false;
    recognition.lang = "en-US";

    recognition.onresult = (event: SpeechRecognitionEventLike) => {
      let transcript = "";
      for (let i = 0; i < event.results.length; i++) {
        const item = event.results[i];
        if (item.isFinal) {
          transcript += item[0].transcript + " ";
        }
      }
      if (transcript.trim()) {
        setAnswerText((prev) => (prev ? `${prev.trim()} ${transcript.trim()}` : transcript.trim()));
      }
    };
    recognition.onerror = () => setIsListening(false);
    recognition.onend = () => setIsListening(false);

    recognitionRef.current = recognition;
    recognition.start();
    setIsListening(true);
  };

  const handleSubmitAnswer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (answerText.trim().length < 5 || evaluating) return;
    if (isListening && recognitionRef.current) {
      recognitionRef.current.stop();
      setIsListening(false);
    }

    setEvaluating(true);
    try {
      const res = await evaluateInterviewTurn({
        session_id: sessionId,
        target_role: targetRole,
        current_difficulty: difficulty,
        question,
        answer_text: answerText,
        turn_number: turnNumber,
      });
      setLatestEval(res);
      setScores(res.rubric_scores);
      setDifficulty(res.next_difficulty);
      setQuestion(res.next_question);
      setTurnNumber((t) => t + 1);
      setAnswerText("");
      if (voiceOutputEnabled) {
        speakText(res.next_question);
      }
    } finally {
      setEvaluating(false);
    }
  };

  const radarData = useMemo(
    () => [
      { axis: "Technical Depth", score: scores.technical_depth, benchmark: 80 },
      { axis: "Clarity", score: scores.clarity, benchmark: 78 },
      { axis: "Problem Solving", score: scores.problem_solving, benchmark: 80 },
      { axis: "Communication", score: scores.communication, benchmark: 76 },
    ],
    [scores]
  );

  const avgScore = Math.round(
    (scores.technical_depth + scores.clarity + scores.problem_solving + scores.communication) / 4
  );

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      {/* Distraction-Free Cockpit Header */}
      <div className="flex flex-col justify-between gap-4 border-b border-hairline pb-5 md:flex-row md:items-end">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-[11px] uppercase tracking-wider text-muted">
              MOD-06 · VOICE-ENABLED INTERVIEW LAB
            </span>
            <span className="rounded border border-hairline bg-surface px-2 py-0.5 font-mono text-[10px] font-semibold text-ink">
              DIFFICULTY: {difficulty}
            </span>
            {latestEval?.escalated && (
              <span className="inline-flex items-center gap-1 rounded border border-emerald/30 bg-emerald-50 px-2 py-0.5 font-mono text-[10px] font-semibold text-emerald">
                <ArrowUpRight className="h-3 w-3" />
                AUTO-ESCALATED TO {latestEval.next_difficulty}
              </span>
            )}
          </div>
          <h1 className="mt-1.5 text-2xl font-semibold tracking-tight text-ink">
            AI Mock Interview Practice
          </h1>
          <p className="mt-0.5 text-xs text-muted">
            Speak or type your answers for instant rubric scoring and automatic difficulty progression (L1 → L3).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Interview Target Role"
            value={targetRole}
            onChange={(e) => {
              const nextRole = e.target.value;
              setTargetRole(nextRole);
              void handleStartSession(nextRole, "L1");
            }}
            className="h-8 rounded-pill border border-hairline bg-surface px-2.5 text-xs font-medium text-ink focus:border-emerald focus:outline-none"
          >
            {ROLES.map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => setVoiceOutputEnabled((v) => !v)}
            className={`inline-flex h-8 items-center gap-1.5 rounded-pill border px-2.5 text-xs font-medium ${
              voiceOutputEnabled
                ? "border-emerald/40 bg-emerald-50 text-emerald"
                : "border-hairline bg-surface text-muted hover:text-ink"
            }`}
          >
            {voiceOutputEnabled ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
            {voiceOutputEnabled ? "AI Voice On" : "AI Voice Off"}
          </button>

          <button
            type="button"
            onClick={() => void handleStartSession(targetRole, "L1")}
            disabled={starting}
            className="inline-flex h-8 items-center gap-1.5 rounded-pill border border-hairline bg-surface px-3 text-xs font-medium text-ink hover:border-ink/40"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${starting ? "animate-spin" : ""}`} />
            Reset L1
          </button>
        </div>
      </div>

      {/* Main Two-Column Cockpit */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left: Prompt, Voice Mic & Answer Editor */}
        <div className="lg:col-span-7 space-y-5">
          {/* Active Question Card */}
          <section className="instrument-card p-5 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-wider text-muted">
                <MessageSquareCode className="h-3.5 w-3.5 text-emerald" />
                <span>TURN #{turnNumber} · {difficulty} PROMPT</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="font-mono text-[10px] text-muted">{questionSource}</span>
                <button
                  type="button"
                  onClick={() => speakText(question)}
                  className="inline-flex items-center gap-1 rounded border border-hairline bg-canvas px-2 py-0.5 font-mono text-[10px] text-ink hover:border-emerald"
                >
                  <Volume2 className="h-3 w-3 text-emerald" />
                  Read
                </button>
              </div>
            </div>

            {starting ? (
              <div className="space-y-2 py-2 animate-pulse">
                <div className="h-4 w-5/6 rounded bg-canvas" />
                <div className="h-4 w-2/3 rounded bg-canvas" />
              </div>
            ) : (
              <p className="text-base font-medium leading-relaxed text-ink">{question}</p>
            )}
          </section>

          {/* Answer Input + Web Speech Mic */}
          <form onSubmit={(e) => void handleSubmitAnswer(e)} className="instrument-card p-5 space-y-4">
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold text-ink">Your Response</label>
              <button
                type="button"
                onClick={toggleMic}
                disabled={!speechSupported}
                title={
                  speechSupported
                    ? "Dictate answer using Web Speech API"
                    : "Web Speech API unsupported in this browser"
                }
                className={`inline-flex items-center gap-1.5 rounded-pill border px-2.5 py-1 text-xs font-medium transition-colors ${
                  isListening
                    ? "border-crimson bg-crimson-50 text-crimson-700"
                    : speechSupported
                    ? "border-hairline bg-canvas text-ink hover:border-emerald"
                    : "border-hairline bg-canvas text-muted opacity-60 cursor-not-allowed"
                }`}
              >
                {isListening ? <MicOff className="h-3.5 w-3.5" /> : <Mic className="h-3.5 w-3.5 text-emerald" />}
                {isListening ? "Stop Mic (Listening...)" : speechSupported ? "Voice Dictate" : "Mic Unavailable"}
              </button>
            </div>

            <textarea
              rows={6}
              value={answerText}
              onChange={(e) => setAnswerText(e.target.value)}
              placeholder="Explain the core mechanism, architectural trade-offs (latency/memory/throughput), and how you verify it in production..."
              className="w-full rounded-pill border border-hairline bg-canvas p-3 text-xs leading-relaxed text-ink placeholder:text-muted focus:border-emerald focus:outline-none"
            />

            <div className="flex items-center justify-between">
              <span className="font-mono text-[11px] tabular-nums text-muted">
                {answerText.trim() ? answerText.trim().split(/\s+/).length : 0} words
              </span>
              <button
                type="submit"
                disabled={evaluating || answerText.trim().length < 5}
                className="inline-flex items-center gap-2 rounded-pill bg-emerald px-4 py-2 text-xs font-medium text-surface hover:bg-emerald-800 disabled:opacity-50"
              >
                <Send className="h-3.5 w-3.5" />
                {evaluating ? "Evaluating Rubric..." : "Evaluate Response"}
              </button>
            </div>
          </form>

          {/* Skeleton Loader or Structured Evaluation Feedback */}
          {evaluating && (
            <section className="instrument-card p-5 space-y-3 animate-pulse">
              <div className="h-3 w-40 rounded bg-canvas" />
              <div className="h-4 w-full rounded bg-canvas" />
              <div className="h-4 w-4/5 rounded bg-canvas" />
            </section>
          )}

          {!evaluating && latestEval && (
            <section className="instrument-card p-5 space-y-4">
              <div className="flex items-center justify-between border-b border-hairline pb-3">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-emerald" />
                  <h2 className="text-sm font-semibold text-ink">Evaluation Critique & Ideal Framework</h2>
                </div>
                <span className="font-mono text-[10px] text-muted">
                  {latestEval.evaluation_source} · Avg {latestEval.average_score.toFixed(1)}
                </span>
              </div>

              <p className="text-xs leading-relaxed text-ink">{latestEval.concise_feedback}</p>

              <div className="rounded-pill border border-hairline bg-canvas p-3.5 space-y-1.5">
                <div className="font-mono text-[10px] font-medium uppercase tracking-wider text-muted">
                  Ideal Answer Framework
                </div>
                {latestEval.ideal_answer_framework.map((step, idx) => (
                  <div key={idx} className="text-xs text-ink/90">
                    {step}
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>

        {/* Right: Live 4-Axis Recharts Radar Chart */}
        <section className="instrument-card lg:col-span-5 p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between border-b border-hairline pb-3">
              <div>
                <h2 className="text-sm font-semibold text-ink">Live 4-Axis Rubric Radar</h2>
                <p className="text-[11px] text-muted">Updates automatically after each evaluated answer</p>
              </div>
              <span className="rounded border border-emerald/30 bg-emerald-50 px-2 py-0.5 font-mono text-xs font-semibold tabular-nums text-emerald">
                {avgScore}/100
              </span>
            </div>

            <div className="mt-4 h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <RadarChart cx="50%" cy="50%" outerRadius="72%" data={radarData}>
                  <PolarGrid stroke="#E6E4DF" />
                  <PolarAngleAxis dataKey="axis" tick={{ fill: "#141413", fontSize: 11 }} />
                  <PolarRadiusAxis
                    angle={30}
                    domain={[0, 100]}
                    tick={{ fill: "#6B6A66", fontSize: 10 }}
                    axisLine={false}
                  />
                  <Radar
                    name="Escalation Bar (80)"
                    dataKey="benchmark"
                    stroke="#6B6A66"
                    strokeDasharray="4 3"
                    fill="#6B6A66"
                    fillOpacity={0.05}
                  />
                  <Radar
                    name="Candidate Score"
                    dataKey="score"
                    stroke="#0F766E"
                    strokeWidth={2}
                    fill="#0F766E"
                    fillOpacity={0.2}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "#FFFFFF",
                      borderColor: "#E6E4DF",
                      borderRadius: "6px",
                      fontSize: "12px",
                    }}
                  />
                </RadarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2 border-t border-hairline pt-4">
            {(
              [
                ["Technical Depth", scores.technical_depth],
                ["Clarity", scores.clarity],
                ["Problem Solving", scores.problem_solving],
                ["Communication", scores.communication],
              ] as const
            ).map(([label, val]) => (
              <div key={label} className="rounded-pill border border-hairline bg-canvas p-2.5">
                <div className="text-[10px] text-muted">{label}</div>
                <div className="mt-0.5 font-mono text-lg font-semibold tabular-nums text-ink">
                  {val}
                  <span className="text-xs font-normal text-muted">/100</span>
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
