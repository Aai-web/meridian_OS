"""Automated unit and integration test suite for Meridian OS FastAPI endpoints."""

from __future__ import annotations

from fastapi.testclient import TestClient

from app.main import app
from app.services.resume_analyzer import compute_career_vector_matches


def test_health_endpoint() -> None:
    """Verify GET /health exposes service status, model version, feature count, and validation metrics."""
    with TestClient(app) as client:
        res = client.get("/health")
        assert res.status_code == 200
        body = res.json()
        assert body["status"] == "ok"
        assert body["service"] == "meridian-os-api"
        assert body["ml_engine"]["name"] == "Stacking Ensemble"
        assert body["ml_engine"]["feature_count"] == 10
        assert body["ml_engine"]["r2"] >= 0.985
        assert body["ml_engine"]["adjusted_r2"] >= 0.985
        assert body["ml_engine"]["mae"] < 1.6
        assert len(body["ml_engine"]["base_learners"]) >= 4


def test_predict_and_conformal_bounds() -> None:
    """Verify POST /api/predict returns predicted score, conformal lower_95/upper_95, and SHAP values."""
    with TestClient(app) as client:
        payload = {
            "current_semester": 6,
            "attendance_pct": 89.0,
            "weekly_study_hours": 24.0,
            "internal_marks": 85.0,
            "assignment_completion_pct": 91.0,
            "prior_gpa": 8.6,
            "mock_test_avg": 82.0,
            "lab_participation_score": 88.0,
        }
        res = client.post("/api/predict", json=payload)
        assert res.status_code == 200
        data = res.json()
        assert 50.0 <= data["predicted_score"] <= 100.0
        assert data["lower_95"] <= data["predicted_score"] <= data["upper_95"]
        assert data["confidence_interval"] == [data["lower_95"], data["upper_95"]]
        assert data["conformal_q95"] > 0.0
        assert len(data["shap_values"]) == 7


def test_optimize_counterfactual_endpoint() -> None:
    """Verify POST /api/optimize solves realistic habit adjustments toward target score."""
    with TestClient(app) as client:
        res = client.post(
            "/api/optimize",
            json={
                "attendance_pct": 76.0,
                "weekly_study_hours": 14.0,
                "internal_marks": 72.0,
                "assignment_completion_pct": 74.0,
                "prior_gpa": 7.5,
                "mock_test_avg": 70.0,
                "lab_participation_score": 78.0,
                "target_score": 88.0,
            },
        )
        assert res.status_code == 200
        data = res.json()
        assert data["optimized_score"] >= data["current_score"]
        assert isinstance(data["deltas"], list) and len(data["deltas"]) >= 1


def test_resume_analyze_and_cosine_career_vectors() -> None:
    """Verify POST /api/resume/analyze and cosine similarity career vector ranking."""
    resume_text = (
        "Arjun Mehta\n"
        "Education: B.Tech Computer Science, CGPA 8.75\n"
        "Experience:\n"
        "- Engineered CUDA and PyTorch distributed training pipelines reducing latency by 42%.\n"
        "- Deployed FastAPI, Docker, Kubernetes, and Triton inference services on Linux.\n"
        "Projects:\n"
        "- vLLM & TensorRT ONNX quantization benchmark throughput suite.\n"
        "Skills: Python, PyTorch, CUDA, C++, FastAPI, Docker, Kubernetes, Linux, vLLM, ONNX\n"
    )
    ranked = compute_career_vector_matches(resume_text)
    assert len(ranked) >= 3
    assert ranked[0]["role"] == "ML Systems Engineer"
    assert 0.0 < ranked[0]["cosine_similarity"] <= 1.0

    with TestClient(app) as client:
        res = client.post(
            "/api/resume/analyze",
            data={
                "resume_text": resume_text,
                "target_role": "ML Systems Engineer",
                "student_slug": "arjun-mehta",
            },
        )
        assert res.status_code == 200
        body = res.json()
        assert body["ats_score"] > 50.0
        assert len(body["top_3_career_matches"]) == 3
        assert body["top_3_career_matches"][0]["cosine_similarity"] > 0.0


def test_roadmap_generate_endpoint() -> None:
    """Verify POST /api/roadmap/generate builds and persists a 4-week prerequisite study plan."""
    with TestClient(app) as client:
        res = client.post(
            "/api/roadmap/generate",
            json={
                "student_slug": "arjun-mehta",
                "target_role": "ML Systems Engineer",
                "missing_skills": ["Triton", "TensorRT", "gRPC"],
                "weak_academic_metrics": {"attendance_pct": 80.0, "mock_test_avg": 74.0},
            },
        )
        assert res.status_code == 200
        data = res.json()
        assert data["total_items"] >= 4
        assert data["total_hours"] > 0


def test_interview_start_endpoint() -> None:
    """Verify POST /api/interview/start initializes a persistent interview session."""
    with TestClient(app) as client:
        res = client.post(
            "/api/interview/start",
            json={
                "student_slug": "arjun-mehta",
                "target_role": "ML Systems Engineer",
                "difficulty": "L1",
            },
        )
        assert res.status_code == 200
        data = res.json()
        assert data["session_id"].startswith("int-")
        assert data["difficulty"] == "L1"
        assert len(data["opening_question"]) > 15
