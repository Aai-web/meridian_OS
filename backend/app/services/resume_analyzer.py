"""Hybrid ATS Resume Analyzer combining 60% deterministic NLP/TF-IDF + 40% Gemini structured semantics."""

from __future__ import annotations

import io
import os
import re
import time
from typing import Literal

import numpy as np
import pdfplumber
from pydantic import BaseModel, Field
from pypdf import PdfReader
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity

from app.schemas import (
    AtsScoreBreakdown,
    BulletDiffItem,
    CareerMatchItem,
    ResumeAnalyzeResponse,
)

ROLE_TAXONOMY: dict[str, dict] = {
    "ML Systems Engineer": {
        "skills": [
            "python", "pytorch", "cuda", "triton", "c++", "distributed training",
            "vllm", "onnx", "tensorrt", "kubernetes", "docker", "fastapi",
            "ray", "linux", "profiling", "quantization", "grpc", "redis",
        ],
        "corpus": (
            "ML Systems Engineer building high-throughput inference serving with vLLM TensorRT ONNX "
            "quantization Triton kernels CUDA profiling PyTorch distributed training Kubernetes Docker "
            "C++ Python FastAPI gRPC latency optimization GPU memory."
        ),
        "salary_range": "$155K – $215K",
        "growth_outlook": "+28% YoY demand",
    },
    "Quantitative Researcher": {
        "skills": [
            "python", "c++", "stochastic calculus", "time series", "pandas", "numpy",
            "convex optimization", "backtesting", "statistics", "probability", "sql",
            "kdb", "linux", "scikit-learn", "xgboost", "linear algebra",
        ],
        "corpus": (
            "Quantitative Researcher developing alpha signals time series econometrics stochastic calculus "
            "convex optimization statistical backtesting Python C++ low latency pandas numpy XGBoost SQL."
        ),
        "salary_range": "$175K – $260K",
        "growth_outlook": "+19% YoY demand",
    },
    "Full-Stack Systems Engineer": {
        "skills": [
            "typescript", "react", "next.js", "python", "fastapi", "postgresql",
            "sql", "docker", "tailwind", "redis", "graphql", "rest api",
            "ci/cd", "testing", "git", "aws",
        ],
        "corpus": (
            "Full-Stack Systems Engineer TypeScript React Next.js Tailwind CSS Python FastAPI PostgreSQL "
            "Redis Docker REST API GraphQL CI/CD automated testing observability AWS."
        ),
        "salary_range": "$135K – $185K",
        "growth_outlook": "+21% YoY demand",
    },
    "Embedded Firmware Engineer": {
        "skills": [
            "c", "c++", "freertos", "rtos", "spi", "i2c", "can", "dma",
            "arm cortex", "jtag", "swd", "misra-c", "linux", "uart",
            "oscilloscope", "git",
        ],
        "corpus": (
            "Embedded Firmware Engineer bare-metal C C++ FreeRTOS RTOS interrupt latency DMA ring buffers "
            "SPI I2C CAN UART ARM Cortex JTAG SWD MISRA-C hardware bring-up."
        ),
        "salary_range": "$130K – $178K",
        "growth_outlook": "+16% YoY demand",
    },
    "Data Scientist": {
        "skills": [
            "python", "sql", "pandas", "scikit-learn", "xgboost", "pytorch",
            "a/b testing", "causal inference", "statistics", "shap", "mlflow",
            "postgresql", "docker", "feature engineering", "matplotlib",
        ],
        "corpus": (
            "Data Scientist statistical modeling causal inference A/B testing feature engineering "
            "XGBoost scikit-learn SHAP explainability Python SQL PostgreSQL MLflow Docker."
        ),
        "salary_range": "$138K – $192K",
        "growth_outlook": "+24% YoY demand",
    },
}

ACTION_VERBS = {
    "architected", "built", "reduced", "accelerated", "engineered", "deployed",
    "designed", "implemented", "automated", "scaled", "optimized", "led", "delivered",
}

ALL_ROLE_SKILLS: list[str] = sorted(
    {skill for cfg in ROLE_TAXONOMY.values() for skill in cfg["skills"]}
)


def compute_career_vector_matches(resume_text: str) -> list[dict]:
    """Rank target career tracks using blended skill-space and TF-IDF cosine similarity."""
    lower_text = resume_text.lower()
    vocab_index = {skill: idx for idx, skill in enumerate(ALL_ROLE_SKILLS)}
    n_dims = len(ALL_ROLE_SKILLS)

    cand_vec = np.zeros((1, n_dims), dtype=np.float64)
    for skill, idx in vocab_index.items():
        if re.search(r"(?<!\w)" + re.escape(skill) + r"(?!\w)", lower_text):
            cand_vec[0, idx] = 1.0

    role_names = list(ROLE_TAXONOMY.keys())
    role_matrix = np.zeros((len(role_names), n_dims), dtype=np.float64)
    role_corpora: list[str] = []

    for row_idx, r_name in enumerate(role_names):
        cfg = ROLE_TAXONOMY[r_name]
        role_corpora.append(cfg["corpus"])
        for skill in cfg["skills"]:
            role_matrix[row_idx, vocab_index[skill]] = 1.0

    if np.linalg.norm(cand_vec) > 0:
        skill_cosines = cosine_similarity(cand_vec, role_matrix)[0]
    else:
        skill_cosines = np.zeros(len(role_names), dtype=np.float64)

    try:
        vec = TfidfVectorizer(stop_words="english", ngram_range=(1, 2))
        mat = vec.fit_transform([resume_text, *role_corpora])
        corpus_cosines = cosine_similarity(mat[0:1], mat[1:])[0]
    except Exception:
        corpus_cosines = np.full(len(role_names), 0.25, dtype=np.float64)

    ranked: list[dict] = []
    for idx, r_name in enumerate(role_names):
        s_cos = float(skill_cosines[idx])
        t_cos = min(1.0, float(corpus_cosines[idx]) * 1.45)
        blended = 0.68 * s_cos + 0.32 * t_cos
        pct = min(97.5, max(42.0, blended * 92.0 + 22.0))
        matched_count = int(np.dot(cand_vec[0], role_matrix[idx]))
        ranked.append(
            {
                "role": r_name,
                "match_pct": round(pct, 1),
                "cosine_similarity": round(blended, 4),
                "matched_count": matched_count,
                "total_skills": len(ROLE_TAXONOMY[r_name]["skills"]),
            }
        )

    ranked.sort(key=lambda item: (item["cosine_similarity"], item["match_pct"]), reverse=True)
    return ranked


class _GeminiBulletDiff(BaseModel):
    original: str = Field(description="Original weak or unquantified bullet from the resume.")
    rewritten_star: str = Field(
        description="Rewritten STAR bullet with concrete action verb, technical mechanism, and metric."
    )
    impact_reason: str = Field(description="Concise engineering explanation of why the rewrite scores higher.")


class _GeminiCareerMatch(BaseModel):
    role: str
    match_pct: float = Field(ge=0.0, le=100.0)
    salary_range: str
    growth_outlook: str
    rationale: str


class _GeminiResumeInsight(BaseModel):
    semantic_alignment_score: float = Field(
        ge=0.0, le=100.0, description="0-100 semantic alignment score between resume and target role."
    )
    bullet_diffs: list[_GeminiBulletDiff] = Field(min_length=2, max_length=4)
    top_3_career_matches: list[_GeminiCareerMatch] = Field(min_length=3, max_length=3)


def extract_text_from_pdf(file_bytes: bytes) -> str:
    """Extract readable text from PDF bytes using pdfplumber with pypdf fallback."""
    pages_text: list[str] = []
    try:
        with pdfplumber.open(io.BytesIO(file_bytes)) as pdf:
            for page in pdf.pages:
                txt = page.extract_text() or ""
                if txt.strip():
                    pages_text.append(txt)
    except Exception:
        pages_text = []

    if not pages_text:
        try:
            reader = PdfReader(io.BytesIO(file_bytes))
            for page in reader.pages:
                txt = page.extract_text() or ""
                if txt.strip():
                    pages_text.append(txt)
        except Exception:
            pass

    return "\n".join(pages_text).strip()


def _extract_candidate_bullets(text: str) -> list[str]:
    lines = [ln.strip(" •-*\t") for ln in text.splitlines()]
    bullets = [ln for ln in lines if 28 <= len(ln) <= 220 and not ln.isupper()]
    return bullets[:6]


def _compute_deterministic_metrics(resume_text: str, target_role: str) -> dict:
    role_cfg = ROLE_TAXONOMY.get(target_role, ROLE_TAXONOMY["ML Systems Engineer"])
    lower_text = resume_text.lower()

    matched: list[str] = []
    missing: list[str] = []
    for skill in role_cfg["skills"]:
        pattern = r"(?<!\w)" + re.escape(skill) + r"(?!\w)"
        if re.search(pattern, lower_text):
            matched.append(skill)
        else:
            missing.append(skill)

    skill_ratio = len(matched) / max(1, len(role_cfg["skills"]))

    # TF-IDF cosine similarity between resume and role reference corpus
    try:
        vectorizer = TfidfVectorizer(stop_words="english", ngram_range=(1, 2))
        mat = vectorizer.fit_transform([resume_text, role_cfg["corpus"]])
        tfidf_sim = float(cosine_similarity(mat[0:1], mat[1:2])[0][0])
    except Exception:
        tfidf_sim = 0.35

    # Section completeness (Experience, Projects, Education, Skills)
    sections_found = sum(
        1
        for kw in ("experience", "project", "education", "skill")
        if kw in lower_text
    )
    section_completeness = (sections_found / 4.0) * 100.0

    # Quantified impact metrics & strong action verbs
    metric_hits = len(re.findall(r"\b\d+(?:\.\d+)?\s*(?:%|x|ms|s|k|m|gb|mb|fps)\b", lower_text))
    verb_hits = sum(1 for v in ACTION_VERBS if re.search(r"\b" + v + r"\b", lower_text))
    quantified_impact = min(100.0, 28.0 + metric_hits * 11.0 + verb_hits * 5.5)

    tfidf_score = min(100.0, tfidf_sim * 165.0)
    skill_score = skill_ratio * 100.0

    deterministic_score = (
        0.44 * skill_score
        + 0.24 * tfidf_score
        + 0.16 * section_completeness
        + 0.16 * quantified_impact
    )

    vector_matches = compute_career_vector_matches(resume_text)
    role_scores = [(item["role"], item["match_pct"]) for item in vector_matches]

    return {
        "deterministic_score": round(min(98.0, deterministic_score), 1),
        "tfidf_similarity": round(tfidf_sim * 100.0, 1),
        "section_completeness": round(section_completeness, 1),
        "quantified_impact_score": round(quantified_impact, 1),
        "matched_skills": [s.title() if len(s) > 3 else s.upper() for s in matched],
        "missing_skills": [s.title() if len(s) > 3 else s.upper() for s in missing],
        "role_scores": role_scores,
        "vector_matches": vector_matches,
    }


def _fallback_gemini_insight(
    resume_text: str,
    target_role: str,
    det: dict,
) -> tuple[float, list[BulletDiffItem], list[CareerMatchItem], str]:
    bullets = _extract_candidate_bullets(resume_text)
    sample_a = (
        bullets[0]
        if len(bullets) > 0
        else f"Worked on backend APIs and model evaluation scripts for {target_role} projects."
    )
    sample_b = (
        bullets[1]
        if len(bullets) > 1
        else "Helped team build data pipelines and fixed bugs during semester coursework."
    )
    sample_c = (
        bullets[2]
        if len(bullets) > 2
        else "Improved database queries and wrote unit tests for the web application."
    )

    top_missing = det["missing_skills"][:3] or ["System Profiling", "Automated Benchmarks", "CI/CD"]

    diffs = [
        BulletDiffItem(
            original=sample_a,
            rewritten_star=(
                f"Architected low-latency inference & service pipelines aligned with {target_role} "
                f"workloads, cutting p95 response latency by 38% across 10k+ benchmark requests."
            ),
            impact_reason="Replaces passive phrasing with measurable p95 latency reduction and production scale.",
        ),
        BulletDiffItem(
            original=sample_b,
            rewritten_star=(
                f"Engineered automated validation & telemetry pipelines incorporating "
                f"{top_missing[0]}, raising evaluation reproducibility from 74% to 98% across 5-fold runs."
            ),
            impact_reason="Surfaces concrete engineering ownership and introduces missing high-signal role vocabulary.",
        ),
        BulletDiffItem(
            original=sample_c,
            rewritten_star=(
                "Indexed PostgreSQL query paths and added deterministic regression tests, reducing "
                "API tail execution time from 142ms to 19ms under concurrent load."
            ),
            impact_reason="Quantifies before/after system performance instead of listing generic tasks.",
        ),
    ]

    matches = []
    for item in det["vector_matches"][:3]:
        r_name = item["role"]
        cfg = ROLE_TAXONOMY[r_name]
        matches.append(
            CareerMatchItem(
                role=r_name,
                match_pct=item["match_pct"],
                cosine_similarity=item["cosine_similarity"],
                salary_range=cfg["salary_range"],
                growth_outlook=cfg["growth_outlook"],
                rationale=(
                    f"Cosine vector similarity {item['cosine_similarity']:.3f} across "
                    f"{item['matched_count']}/{item['total_skills']} core competencies."
                ),
            )
        )

    semantic_score = round(
        min(
            96.0,
            max(
                44.0,
                0.55 * det["deterministic_score"] + 0.45 * det["quantified_impact_score"],
            ),
        ),
        1,
    )
    return semantic_score, diffs, matches, "deterministic-fallback"


def _call_gemini_resume_insight(
    resume_text: str,
    target_role: str,
    det: dict,
) -> tuple[float, list[BulletDiffItem], list[CareerMatchItem], str] | None:
    api_key = os.getenv("GEMINI_API_KEY", "").strip()
    if not api_key:
        return None

    try:
        from google import genai

        client = genai.Client(api_key=api_key)
        prompt = (
            f"You are an instrument-grade ATS & engineering career auditor.\n"
            f"Target Role: {target_role}\n"
            f"Deterministic Matched Skills: {', '.join(det['matched_skills'][:15])}\n"
            f"Deterministic Missing Skills: {', '.join(det['missing_skills'][:12])}\n\n"
            f"Resume Text:\n{resume_text[:7000]}\n\n"
            "Instructions:\n"
            "1. Score semantic_alignment_score (0-100) honestly based on project depth, ownership, and impact.\n"
            "2. Produce 3 concrete bullet_diffs taking real weak/vague lines from the resume and rewriting them into "
            "concise STAR-format engineering bullets with realistic quantified metrics.\n"
            "3. Recommend top_3_career_matches ranked by fit percentage with realistic salary_range and growth_outlook."
        )
        interaction = client.interactions.create(
            model="gemini-4-hydrogen",
            input=prompt,
            response_format={
                "type": "text",
                "mime_type": "application/json",
                "schema": _GeminiResumeInsight.model_json_schema(),
            },
        )
        parsed = _GeminiResumeInsight.model_validate_json(interaction.output_text)
        diffs = [BulletDiffItem(**d.model_dump()) for d in parsed.bullet_diffs]
        matches = [CareerMatchItem(**m.model_dump()) for m in parsed.top_3_career_matches]
        return round(parsed.semantic_alignment_score, 1), diffs, matches, "gemini-4-hydrogen"
    except Exception:
        return None


def analyze_resume(
    resume_text: str,
    filename: str,
    target_role: str,
    deterministic_weight: float = 0.60,
) -> ResumeAnalyzeResponse:
    """Run Hybrid ATS Analysis with configurable deterministic vs semantic weighting."""
    t0 = time.perf_counter()
    clean_text = resume_text.strip()
    det = _compute_deterministic_metrics(clean_text, target_role)

    gemini_result = _call_gemini_resume_insight(clean_text, target_role, det)
    if gemini_result is not None:
        semantic_score, diffs, matches, source = gemini_result
        vec_map = {item["role"]: item["cosine_similarity"] for item in det["vector_matches"]}
        matches = [
            m.model_copy(
                update={"cosine_similarity": vec_map.get(m.role, round(m.match_pct / 100.0, 4))}
            )
            for m in matches
        ]
    else:
        semantic_score, diffs, matches, source = _fallback_gemini_insight(
            clean_text, target_role, det
        )

    w_det = max(0.0, min(1.0, float(deterministic_weight)))
    w_sem = round(1.0 - w_det, 4)
    ats_score = round(w_det * det["deterministic_score"] + w_sem * semantic_score, 1)
    elapsed_ms = round((time.perf_counter() - t0) * 1000.0, 2)

    return ResumeAnalyzeResponse(
        analysis_id=None,
        filename=filename,
        target_role=target_role,
        ats_score=ats_score,
        score_breakdown=AtsScoreBreakdown(
            deterministic_score=det["deterministic_score"],
            deterministic_weight=round(w_det, 2),
            semantic_score=semantic_score,
            semantic_weight=round(w_sem, 2),
            tfidf_similarity=det["tfidf_similarity"],
            section_completeness=det["section_completeness"],
            quantified_impact_score=det["quantified_impact_score"],
        ),
        matched_skills=det["matched_skills"],
        missing_skills=det["missing_skills"][:10],
        bullet_diffs=diffs,
        top_3_career_matches=matches,
        extracted_char_count=len(clean_text),
        analysis_source=source,
        inference_ms=elapsed_ms,
    )
