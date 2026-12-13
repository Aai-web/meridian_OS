"""AI Interview Preparation Engine with difficulty auto-escalation and Gemini structured evaluation."""

from __future__ import annotations

import os
import re
from typing import Literal

from pydantic import BaseModel, Field

DifficultyLevel = Literal["L1", "L2", "L3"]

QUESTION_BANK: dict[str, dict[DifficultyLevel, list[str]]] = {
    "ML Systems Engineer": {
        "L1": [
            "Explain the memory and compute trade-offs between FP32, FP16, and INT8 inference for neural networks.",
            "How does batch size affect GPU throughput versus single-request p95 latency in model serving?",
        ],
        "L2": [
            "Walk through how PagedAttention reduces KV-cache memory fragmentation in LLM serving engines like vLLM.",
            "Design an asynchronous FastAPI + worker queue inference service that maintains <45ms p95 latency under burst traffic.",
        ],
        "L3": [
            "You observe GPU SM utilization stuck at 34% during autoregressive decoding. Diagnose the bottleneck across memory bandwidth, kernel launch overhead, and continuous batching.",
            "Architect a multi-node distributed inference pipeline with speculative decoding, dynamic batching, and zero-downtime model weight swaps.",
        ],
    },
    "Quantitative Researcher": {
        "L1": [
            "Explain the difference between stationary and non-stationary time series, and how you test for unit roots before modeling.",
            "Why does ordinary least squares fail under heavy multicollinearity, and how does Ridge regularization stabilize beta estimates?",
        ],
        "L2": [
            "How do you prevent look-ahead bias and survivorship bias when backtesting a cross-sectional momentum signal?",
            "Derive how transaction cost slippage alters optimal rebalancing frequency in a mean-reverting statistical arbitrage strategy.",
        ],
        "L3": [
            "Design a walk-forward validation harness for alpha signals with regime shifts, controlling for multiple-hypothesis false discovery rate.",
            "Your live Sharpe ratio drops 45% below backtest expectations despite identical fill prices. Isolate microstructure, decay, and covariance drift causes.",
        ],
    },
    "Full-Stack Systems Engineer": {
        "L1": [
            "Compare optimistic UI updates with pessimistic server confirmation in a collaborative Next.js + PostgreSQL app.",
            "Explain how database indexing speeds up filtered queries and what write amplification cost it introduces.",
        ],
        "L2": [
            "Design a rate-limited, idempotent webhook ingestion API using FastAPI, PostgreSQL, and Redis.",
            "How do you debug and resolve an N+1 query bottleneck and React hydration mismatch across server and client components?",
        ],
        "L3": [
            "Architect a multi-tenant telemetry workspace supporting sub-100ms live filtering over 10M rows with zero downtime schema migrations.",
            "Walk through end-to-end observability, circuit breaking, and graceful degradation when an upstream LLM provider stalls.",
        ],
    },
    "Embedded Firmware Engineer": {
        "L1": [
            "Explain the difference between polling, interrupt-driven I/O, and DMA transfers on an ARM Cortex-M microcontroller.",
            "What causes priority inversion in an RTOS, and how does priority inheritance resolve it?",
        ],
        "L2": [
            "Design a zero-copy DMA ring buffer for high-rate SPI sensor acquisition without dropping frames during flash writes.",
            "How do you measure and bound worst-case interrupt latency across nested ISRs?",
        ],
        "L3": [
            "A field unit suffers sporadic watchdog resets under CAN bus saturation. Outline your JTAG/SWD trace, stack watermark, and fault-register triage.",
            "Architect a fail-safe dual-bank OTA firmware bootloader with cryptographic signature verification and rollback protection.",
        ],
    },
    "Data Scientist": {
        "L1": [
            "Compare tree-based feature importance with SHAP attribution values when features are correlated.",
            "When would you choose MAE over RMSE as your primary validation objective?",
        ],
        "L2": [
            "Design an A/B experiment for a student intervention nudge where cohort network spillover could violate SUTVA.",
            "Explain how Stacking Regressors prevent target leakage during out-of-fold meta-learner training.",
        ],
        "L3": [
            "Your production model exhibits covariate drift while label feedback arrives with a 6-week delay. Design an early-warning monitoring pipeline.",
            "Frame an uplift modeling pipeline to target advisor outreach only to students whose outcomes change due to intervention.",
        ],
    },
}

ROLE_TECHNICAL_TERMS: dict[str, set[str]] = {
    "ML Systems Engineer": {
        "latency", "throughput", "memory", "bandwidth", "gpu", "kv", "cache", "batch",
        "quantization", "int8", "fp16", "triton", "cuda", "vllm", "onnx", "async", "queue",
        "p95", "profiling", "kernel", "sharding", "speculative", "pager", "paging",
    },
    "Quantitative Researcher": {
        "stationary", "adf", "variance", "ridge", "regularization", "sharpe", "slippage",
        "backtest", "look-ahead", "survivorship", "covariance", "regime", "alpha", "fdr",
        "p-value", "bias", "autocorrelation", "cointegration", "turnover", "drawdown",
    },
    "Full-Stack Systems Engineer": {
        "idempotent", "redis", "postgres", "index", "btree", "n+1", "hydration", "cache",
        "rate", "circuit", "migration", "lock", "latency", "p95", "queue", "transaction",
        "schema", "observability", "ssr", "streaming",
    },
    "Embedded Firmware Engineer": {
        "dma", "isr", "interrupt", "rtos", "freertos", "mutex", "priority", "inversion",
        "spi", "can", "ring", "buffer", "volatile", "watchdog", "jtag", "swd", "stack",
        "crc", "bootloader", "rollback",
    },
    "Data Scientist": {
        "shap", "leakage", "out-of-fold", "stacking", "mae", "rmse", "outlier", "sutva",
        "cluster", "randomization", "uplift", "drift", "psi", "ks", "calibration", "roc",
        "variance", "bias", "feature", "cross-validation",
    },
}


class _GeminiRubricScores(BaseModel):
    technical_depth: int = Field(ge=0, le=100)
    clarity: int = Field(ge=0, le=100)
    problem_solving: int = Field(ge=0, le=100)
    communication: int = Field(ge=0, le=100)


class _GeminiInterviewEval(BaseModel):
    rubric_scores: _GeminiRubricScores
    concise_feedback: str = Field(description="2-3 sentence instrument-grade critique of strengths and gaps.")
    ideal_answer_framework: list[str] = Field(
        min_length=3,
        max_length=4,
        description="3-4 concise steps showing the ideal engineering answer structure.",
    )
    next_question: str = Field(description="Tailored follow-up interview question at the target difficulty.")


def get_initial_question(target_role: str, difficulty: DifficultyLevel) -> tuple[str, str]:
    """Return opening interview question using Gemini if configured, else curated role bank."""
    role_bank = QUESTION_BANK.get(target_role, QUESTION_BANK["ML Systems Engineer"])
    fallback_q = role_bank[difficulty][0]

    api_key = os.getenv("GEMINI_API_KEY", "").strip()
    if not api_key:
        return fallback_q, "curated-bank"

    try:
        from google import genai

        client = genai.Client(api_key=api_key)
        prompt = (
            f"You are a principal technical interviewer for {target_role}. "
            f"Generate one crisp, specific opening interview question at difficulty {difficulty} "
            "(L1=Foundational, L2=Applied Systems Design, L3=Production Scale & Edge Cases). "
            "Return only the question text with no preamble."
        )
        interaction = client.interactions.create(
            model="gemini-4-hydrogen",
            input=prompt,
        )
        text = (interaction.output_text or "").strip()
        if len(text) > 20:
            return text, "gemini-4-hydrogen"
    except Exception:
        pass

    return fallback_q, "curated-bank"


def _compute_next_difficulty(
    current: DifficultyLevel,
    avg_score: float,
) -> tuple[DifficultyLevel, bool]:
    if avg_score > 80.0:
        if current == "L1":
            return "L2", True
        if current == "L2":
            return "L3", True
        return "L3", False
    if avg_score < 50.0:
        if current == "L3":
            return "L2", False
        if current == "L2":
            return "L1", False
    return current, False


def _deterministic_evaluate(
    target_role: str,
    current_difficulty: DifficultyLevel,
    question: str,
    answer_text: str,
    turn_number: int,
) -> dict:
    lower = answer_text.lower()
    words = re.findall(r"[a-zA-Z0-9\-\+\/]+", lower)
    word_count = len(words)

    terms = ROLE_TECHNICAL_TERMS.get(target_role, ROLE_TECHNICAL_TERMS["ML Systems Engineer"])
    term_hits = sum(1 for t in terms if t in lower)

    # Reasoning & structural cues
    structure_cues = sum(
        1
        for cue in (
            "first", "second", "because", "therefore", "trade-off", "tradeoff",
            "bottleneck", "measure", "benchmark", "latency", "memory", "scale",
            "complexity", "however", "whereas", "for example",
        )
        if cue in lower
    )
    quant_hits = len(re.findall(r"\b\d+(?:\.\d+)?\s*(?:%|x|ms|s|gb|mb|kb|hz)?\b", lower))

    technical_depth = min(96, max(38, 42 + term_hits * 9 + quant_hits * 4))
    problem_solving = min(96, max(40, 44 + structure_cues * 8 + term_hits * 5))
    clarity = min(95, max(42, 48 + min(26, word_count // 3) + min(18, structure_cues * 5)))
    communication = min(95, max(45, 50 + min(24, word_count // 4) + (12 if word_count >= 25 else 0)))

    # Penalize ultra-short answers
    if word_count < 12:
        technical_depth = min(technical_depth, 46)
        problem_solving = min(problem_solving, 45)
        clarity = min(clarity, 52)
        communication = min(communication, 54)

    avg_score = round((technical_depth + clarity + problem_solving + communication) / 4.0, 1)
    next_diff, escalated = _compute_next_difficulty(current_difficulty, avg_score)

    role_bank = QUESTION_BANK.get(target_role, QUESTION_BANK["ML Systems Engineer"])
    next_pool = role_bank[next_diff]
    next_question = next_pool[turn_number % len(next_pool)]
    if next_question == question and len(next_pool) > 1:
        next_question = next_pool[(turn_number + 1) % len(next_pool)]

    if avg_score >= 82:
        feedback = (
            f"Strong {current_difficulty} response ({term_hits} domain concepts cited). "
            f"Clear trade-off framing; auto-escalating follow-up to {next_diff}."
        )
    elif avg_score >= 65:
        feedback = (
            f"Solid foundational grasp ({term_hits} domain markers), but strengthen quantitative "
            "bounds (p95 latency, memory footprint, or complexity) to cross the >80 escalation threshold."
        )
    else:
        feedback = (
            "Answer is too brief or misses core systems mechanisms. Anchor your explanation in a concrete "
            "bottleneck, step-by-step mitigation, and measurable verification metric."
        )

    framework = [
        f"1. Mechanism & Bottleneck: Define the core {target_role} constraint directly.",
        "2. Architectural Trade-Off: Compare two concrete alternatives with latency/memory/accuracy bounds.",
        "3. Production Verification: State exact telemetry metric (e.g., p95 ms, throughput, or CV delta) to confirm fix.",
    ]

    return {
        "rubric_scores": {
            "technical_depth": int(technical_depth),
            "clarity": int(clarity),
            "problem_solving": int(problem_solving),
            "communication": int(communication),
        },
        "average_score": avg_score,
        "concise_feedback": feedback,
        "ideal_answer_framework": framework,
        "next_difficulty": next_diff,
        "escalated": escalated,
        "next_question": next_question,
        "evaluation_source": "deterministic-rubric",
    }


def evaluate_interview_response(
    target_role: str,
    current_difficulty: DifficultyLevel,
    question: str,
    answer_text: str,
    turn_number: int,
) -> dict:
    """Evaluate answer via Gemini structured output if GEMINI_API_KEY is set, else deterministic rubric."""
    api_key = os.getenv("GEMINI_API_KEY", "").strip()
    if not api_key:
        return _deterministic_evaluate(
            target_role, current_difficulty, question, answer_text, turn_number
        )

    try:
        from google import genai

        client = genai.Client(api_key=api_key)
        prompt = (
            f"You are a principal technical interviewer evaluating a candidate for {target_role} "
            f"at difficulty {current_difficulty}.\n"
            f"Question: {question}\n"
            f"Candidate Answer: {answer_text[:4000]}\n\n"
            "Score strictly from 0-100 across technical_depth, clarity, problem_solving, communication.\n"
            "Provide concise_feedback (2-3 sentences), ideal_answer_framework (3-4 steps), and a tailored "
            "next_question (escalated if average > 80)."
        )
        interaction = client.interactions.create(
            model="gemini-4-hydrogen",
            input=prompt,
            response_format={
                "type": "text",
                "mime_type": "application/json",
                "schema": _GeminiInterviewEval.model_json_schema(),
            },
        )
        parsed = _GeminiInterviewEval.model_validate_json(interaction.output_text)
        scores = parsed.rubric_scores.model_dump()
        avg_score = round(sum(scores.values()) / 4.0, 1)
        next_diff, escalated = _compute_next_difficulty(current_difficulty, avg_score)
        return {
            "rubric_scores": scores,
            "average_score": avg_score,
            "concise_feedback": parsed.concise_feedback,
            "ideal_answer_framework": parsed.ideal_answer_framework,
            "next_difficulty": next_diff,
            "escalated": escalated,
            "next_question": parsed.next_question,
            "evaluation_source": "gemini-4-hydrogen",
        }
    except Exception:
        return _deterministic_evaluate(
            target_role, current_difficulty, question, answer_text, turn_number
        )
