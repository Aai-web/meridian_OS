"""Prerequisite-aware 4-week Learning Roadmap generator using Gemini or deterministic DAG topology."""

from __future__ import annotations

import os
from typing import Literal

from pydantic import BaseModel, Field


class _RoadmapItemDraft(BaseModel):
    week: int = Field(ge=1, le=4)
    title: str
    category: Literal["Skill Gap", "Academic Recovery", "System Craft"]
    description: str
    dependencies: list[str]
    priority: Literal["High", "Medium"]
    estimated_hours: float = Field(ge=1.0, le=20.0)
    resource_keywords: list[str]


class _GeminiRoadmapDraft(BaseModel):
    items: list[_RoadmapItemDraft] = Field(min_length=6, max_length=10)


SKILL_PREREQ_BLUEPRINTS: dict[str, dict] = {
    "CUDA": {
        "week": 1,
        "title": "CUDA Memory Hierarchy & Thread Block Fundamentals",
        "deps": ["C++ Pointers & Memory", "Linear Algebra"],
        "hours": 6.0,
        "priority": "High",
        "keywords": ["CUDA Programming Guide", "Shared Memory Coalescing", "Nsight Compute"],
    },
    "Triton": {
        "week": 2,
        "title": "Triton Fused Kernel Authoring & Autotuning",
        "deps": ["CUDA Memory Hierarchy & Thread Block Fundamentals", "PyTorch Internals"],
        "hours": 7.0,
        "priority": "High",
        "keywords": ["OpenAI Triton Tutorials", "Fused Softmax Kernel", "Memory Bandwidth"],
    },
    "Triton Kernels": {
        "week": 2,
        "title": "Triton Fused Kernel Authoring & Autotuning",
        "deps": ["CUDA Memory Hierarchy & Thread Block Fundamentals", "PyTorch Internals"],
        "hours": 7.0,
        "priority": "High",
        "keywords": ["OpenAI Triton Tutorials", "Fused Softmax Kernel", "SRAM Tiling"],
    },
    "VLLM": {
        "week": 3,
        "title": "vLLM PagedAttention & Continuous Batching Serving",
        "deps": ["Triton Fused Kernel Authoring & Autotuning", "FastAPI Async"],
        "hours": 6.5,
        "priority": "High",
        "keywords": ["vLLM Architecture", "KV Cache Management", "Throughput Benchmarking"],
    },
    "vLLM Serving": {
        "week": 3,
        "title": "vLLM PagedAttention & Continuous Batching Serving",
        "deps": ["Triton Fused Kernel Authoring & Autotuning", "FastAPI Async"],
        "hours": 6.5,
        "priority": "High",
        "keywords": ["vLLM Architecture", "KV Cache Management", "Throughput Benchmarking"],
    },
    "ONNX": {
        "week": 3,
        "title": "ONNX Graph Export & INT8 Post-Training Quantization",
        "deps": ["PyTorch Export", "Linear Algebra"],
        "hours": 5.0,
        "priority": "Medium",
        "keywords": ["ONNX Runtime Execution Providers", "PTQ Calibration", "Latency Profiling"],
    },
    "Tensorrt": {
        "week": 4,
        "title": "TensorRT Engine Compilation & End-to-End Inference SLA",
        "deps": ["ONNX Graph Export & INT8 Post-Training Quantization", "vLLM PagedAttention & Continuous Batching Serving"],
        "hours": 6.0,
        "priority": "High",
        "keywords": ["TensorRT Builder", "FP16/INT8 Calibration", "Locust Load Testing"],
    },
    "Kubernetes": {
        "week": 4,
        "title": "Kubernetes GPU Scheduling & Autoscaling Deployment",
        "deps": ["Docker Multi-Stage Builds", "FastAPI Async"],
        "hours": 5.5,
        "priority": "Medium",
        "keywords": ["NVIDIA GPU Operator", "HPA Metrics", "Helm Charts"],
    },
}


def _generate_via_gemini(
    target_role: str,
    missing_skills: list[str],
    weak_academic_metrics: dict[str, float] | None,
) -> tuple[list[dict], str] | None:
    api_key = os.getenv("GEMINI_API_KEY", "").strip()
    if not api_key:
        return None

    try:
        from google import genai

        client = genai.Client(api_key=api_key)
        weak_str = (
            ", ".join(f"{k}={v}" for k, v in weak_academic_metrics.items())
            if weak_academic_metrics
            else "None reported"
        )
        prompt = (
            f"Design a strict 4-week prerequisite-aware learning roadmap for a student targeting {target_role}.\n"
            f"Missing Skills from ATS Audit: {', '.join(missing_skills) if missing_skills else 'Inference Optimization, System Profiling'}\n"
            f"Weak Academic Metrics: {weak_str}\n\n"
            "Rules:\n"
            "- Output 7 to 8 concrete milestones spanning Weeks 1 to 4.\n"
            "- Week 1-2 must cover foundational prerequisites before Week 3-4 applied systems.\n"
            "- Include `dependencies` referencing earlier prerequisite concepts.\n"
            "- If weak academic metrics exist (e.g. attendance < 82 or mock_test_avg < 75), include 1-2 'Academic Recovery' items in Week 1.\n"
            "- Provide realistic `estimated_hours` (3-8 hrs) and 2-3 `resource_keywords` per item."
        )
        interaction = client.interactions.create(
            model="gemini-4-hydrogen",
            input=prompt,
            response_format={
                "type": "text",
                "mime_type": "application/json",
                "schema": _GeminiRoadmapDraft.model_json_schema(),
            },
        )
        parsed = _GeminiRoadmapDraft.model_validate_json(interaction.output_text)
        items = [item.model_dump() for item in parsed.items]
        items.sort(key=lambda x: (x["week"], 0 if x["priority"] == "High" else 1))
        return items, "gemini-4-hydrogen"
    except Exception:
        return None


def _generate_deterministic_roadmap(
    target_role: str,
    missing_skills: list[str],
    weak_academic_metrics: dict[str, float] | None,
) -> tuple[list[dict], str]:
    items: list[dict] = []
    seen_titles: set[str] = set()

    # Academic recovery nodes when attendance or mock scores lag
    if weak_academic_metrics:
        att = weak_academic_metrics.get("attendance_pct", 100.0)
        mock = weak_academic_metrics.get("mock_test_avg", 100.0)
        study = weak_academic_metrics.get("weekly_study_hours", 25.0)
        if att < 82.0 or study < 18.0:
            items.append(
                {
                    "week": 1,
                    "title": "Structured Attendance & 22h/wk Deep-Work Cadence",
                    "category": "Academic Recovery",
                    "description": (
                        "Lock daily 90-minute focus blocks and eliminate missed lecture streaks to "
                        "reverse negative SHAP attendance momentum."
                    ),
                    "dependencies": ["Time-Blocked Calendar"],
                    "priority": "High",
                    "estimated_hours": 4.0,
                    "resource_keywords": ["Time Blocking", "Spaced Repetition", "SHAP Attendance Recovery"],
                }
            )
            seen_titles.add("Structured Attendance & 22h/wk Deep-Work Cadence")
        if mock < 75.0:
            items.append(
                {
                    "week": 1,
                    "title": "Timed Mock Exam Error-Log Remediation",
                    "category": "Academic Recovery",
                    "description": (
                        "Audit lowest-scoring mock test topics and complete 3 timed 45-minute problem sets."
                    ),
                    "dependencies": ["Core Syllabus Notes"],
                    "priority": "High",
                    "estimated_hours": 5.0,
                    "resource_keywords": ["Error Log Matrix", "Timed Practice Sets"],
                }
            )
            seen_titles.add("Timed Mock Exam Error-Log Remediation")

    # Prerequisite-ordered skill gap nodes
    normalized_skills = missing_skills or [
        "CUDA",
        "Triton Kernels",
        "vLLM Serving",
        "ONNX",
        "Kubernetes",
    ]

    # Ensure foundational CUDA precedes Triton if Triton is requested
    if any("triton" in s.lower() for s in normalized_skills) and not any(
        "cuda" in s.lower() for s in normalized_skills
    ):
        normalized_skills = ["CUDA", *normalized_skills]

    for idx, raw_skill in enumerate(normalized_skills[:6]):
        blueprint = None
        for bp_key, bp_val in SKILL_PREREQ_BLUEPRINTS.items():
            if bp_key.lower() == raw_skill.lower() or bp_key.lower() in raw_skill.lower():
                blueprint = bp_val
                break

        if blueprint:
            if blueprint["title"] in seen_titles:
                continue
            seen_titles.add(blueprint["title"])
            items.append(
                {
                    "week": blueprint["week"],
                    "title": blueprint["title"],
                    "category": "Skill Gap",
                    "description": f"Hands-on lab mastery closing the '{raw_skill}' requirement for {target_role}.",
                    "dependencies": blueprint["deps"],
                    "priority": blueprint["priority"],
                    "estimated_hours": blueprint["hours"],
                    "resource_keywords": blueprint["keywords"],
                }
            )
        else:
            week = min(4, 1 + (idx // 2))
            title = f"{raw_skill} Production Foundations & Applied Lab"
            if title in seen_titles:
                continue
            seen_titles.add(title)
            prev_dep = items[-1]["title"] if items and week > 1 else "Core Programming Foundations"
            items.append(
                {
                    "week": week,
                    "title": title,
                    "category": "Skill Gap",
                    "description": (
                        f"Implement a reproducible benchmark module demonstrating {raw_skill} "
                        f"aligned with {target_role} expectations."
                    ),
                    "dependencies": [prev_dep],
                    "priority": "High" if idx < 3 else "Medium",
                    "estimated_hours": 5.0 if idx < 3 else 4.0,
                    "resource_keywords": [raw_skill, "Official Docs", "Benchmark Suite"],
                }
            )

    # Week 4 capstone integration node
    capstone_title = f"{target_role} End-to-End Capstone & Resume STAR Verification"
    if capstone_title not in seen_titles:
        deps = [it["title"] for it in items[-2:]] if items else ["Core Foundations"]
        items.append(
            {
                "week": 4,
                "title": capstone_title,
                "category": "System Craft",
                "description": (
                    "Package benchmarked latency/accuracy metrics into a reproducible repo and "
                    "update resume bullets with quantified STAR outcomes."
                ),
                "dependencies": deps,
                "priority": "High",
                "estimated_hours": 6.0,
                "resource_keywords": ["System Architecture Diagram", "Load Benchmark", "STAR Resume Diff"],
            }
        )

    items.sort(key=lambda x: (x["week"], 0 if x["priority"] == "High" else 1))
    return items, "deterministic-dag"


def generate_roadmap_items(
    target_role: str,
    missing_skills: list[str],
    weak_academic_metrics: dict[str, float] | None = None,
) -> tuple[list[dict], str]:
    """Generate prerequisite-aware 4-week roadmap using Gemini when configured or deterministic DAG."""
    gemini_out = _generate_via_gemini(target_role, missing_skills, weak_academic_metrics)
    if gemini_out is not None:
        return gemini_out
    return _generate_deterministic_roadmap(target_role, missing_skills, weak_academic_metrics)
