"""Integration tests for Meridian OS FastAPI endpoints."""

import uuid
from fastapi.testclient import TestClient
from app.main import app


def test_telemetry_and_simulation():
    with TestClient(app) as client:
        res = client.get("/api/v1/health")
        assert res.status_code == 200
        data = res.json()
        assert data["status"] == "ok"
        assert data["ml_engine"]["name"] == "Stacking Ensemble"
        assert data["ml_engine"]["r2"] >= 0.982

        res_students = client.get("/api/v1/students")
        assert res_students.status_code == 200
        assert len(res_students.json()) == 3

        twin_res = client.get("/api/v1/students/arjun-mehta/twin")
        assert twin_res.status_code == 200
        twin = twin_res.json()
        assert twin["id"] == "arjun-mehta"
        assert twin["current_semester"] == 6
        assert len(twin["academic_health"]["trajectory"]) == 8

        sim_res = client.post(
            "/api/v1/simulate",
            json={
                "study_hours_week": 30,
                "attendance_pct": 95,
                "ats_match_pct": 90,
                "mock_interview_score": 88,
                "completed_milestones": 18,
            },
        )
        assert sim_res.status_code == 200
        assert sim_res.json()["readiness_index"] >= 82.0


def test_ml_predict_optimize_cohort():
    with TestClient(app) as client:
        m_res = client.get("/api/model-metrics")
        assert m_res.status_code == 200
        metrics = m_res.json()
        assert metrics["dataset_rows"] == 6000
        assert len(metrics["models"]) == 7
        stack_m = metrics["models"][-1]
        assert stack_m["test_r2"] >= 0.982
        assert stack_m["cv_r2_mean"] >= 0.980
        assert stack_m["mae"] < 1.6

        sample = {
            "attendance_pct": 78.0,
            "weekly_study_hours": 15.0,
            "internal_marks": 72.0,
            "assignment_completion_pct": 75.0,
            "prior_gpa": 7.40,
            "mock_test_avg": 70.0,
            "lab_participation_score": 80.0,
        }
        p_res = client.post("/api/predict", json=sample)
        assert p_res.status_code == 200
        pred = p_res.json()
        assert pred["prediction_id"] is not None
        assert 40.0 <= pred["predicted_score"] <= 100.0
        assert pred["projected_gpa"] == round(pred["predicted_score"] / 10.0, 2)
        assert len(pred["confidence_interval"]) == 2
        assert pred["confidence_interval"][0] < pred["predicted_score"] < pred["confidence_interval"][1]
        assert len(pred["shap_values"]) == 7

        opt_res = client.post("/api/optimize", json={**sample, "target_score": 88.0})
        assert opt_res.status_code == 200
        opt = opt_res.json()
        assert opt["optimized_score"] >= opt["current_score"]
        assert len(opt["deltas"]) >= 1

        s_res = client.get("/api/students")
        assert s_res.status_code == 200
        cohort = s_res.json()
        assert len(cohort) >= 10
        assert all(5.0 <= s["prior_gpa"] <= 10.0 for s in cohort)
        assert all(s["projected_gpa"] == round(s["predicted_score"] / 10.0, 2) for s in cohort)
        assert any(s["anomaly_drift"] for s in cohort)


def test_resume_ats_and_roadmap():
    with TestClient(app) as client:
        sample_resume = (
            "Arjun Mehta - ML Systems Engineer\n"
            "Education: B.Tech Computer Science, 8.65 CGPA\n"
            "Experience:\n"
            "- Built FastAPI backend services and PyTorch training scripts for classification models.\n"
            "- Worked on Docker containers and Redis caching for internal student portal.\n"
            "Projects:\n"
            "- Distributed Training Benchmark using Python, PyTorch, Linux, and gRPC.\n"
            "Skills: Python, PyTorch, C++, FastAPI, Docker, Linux, Git\n"
        )
        r_res = client.post(
            "/api/resume/analyze",
            data={
                "resume_text": sample_resume,
                "target_role": "ML Systems Engineer",
                "student_slug": "arjun-mehta",
            },
        )
        assert r_res.status_code == 200
        r_data = r_res.json()
        assert r_data["analysis_id"] is not None
        assert 0.0 <= r_data["ats_score"] <= 100.0
        assert r_data["score_breakdown"]["deterministic_weight"] == 0.6
        assert r_data["score_breakdown"]["semantic_weight"] == 0.4
        assert len(r_data["matched_skills"]) >= 3
        assert len(r_data["missing_skills"]) >= 2
        assert len(r_data["bullet_diffs"]) >= 2
        assert len(r_data["top_3_career_matches"]) == 3

        gen_res = client.post(
            "/api/roadmap/generate",
            json={
                "student_slug": "arjun-mehta",
                "target_role": "ML Systems Engineer",
                "missing_skills": r_data["missing_skills"][:4],
                "weak_academic_metrics": {"attendance_pct": 79.0, "mock_test_avg": 72.0},
            },
        )
        assert gen_res.status_code == 200
        rm = gen_res.json()
        assert rm["total_items"] >= 4
        assert rm["completed_items"] == 0
        first_id = rm["items"][0]["id"]

        tog_res = client.patch(f"/api/roadmap/{first_id}/toggle")
        assert tog_res.status_code == 200
        tog = tog_res.json()
        assert tog["item"]["completed"] is True
        assert tog["completed_items"] == 1
        assert tog["completion_pct"] > 0.0

        get_res = client.get("/api/roadmap?student_slug=arjun-mehta")
        assert get_res.status_code == 200
        assert get_res.json()["completed_items"] == 1


def test_interview_and_admissions():
    with TestClient(app) as client:
        start_res = client.post(
            "/api/interview/start",
            json={
                "student_slug": "arjun-mehta",
                "target_role": "ML Systems Engineer",
                "difficulty": "L1",
            },
        )
        assert start_res.status_code == 200
        start_data = start_res.json()
        assert start_data["session_id"].startswith("int-")
        assert len(start_data["opening_question"]) > 15

        strong_answer = (
            "First, FP16 and INT8 reduce memory bandwidth pressure because autoregressive decoding is memory-bound "
            "on GPU HBM. Second, INT8 quantization cuts weight footprint by 2x compared to FP16 and 4x vs FP32, "
            "allowing larger continuous batch sizes in vLLM or TensorRT while keeping p95 latency under 35ms. "
            "However, there is a trade-off in calibration accuracy, so we benchmark perplexity and throughput "
            "before production rollout."
        )
        eval_res = client.post(
            "/api/interview/evaluate",
            json={
                "session_id": start_data["session_id"],
                "target_role": "ML Systems Engineer",
                "current_difficulty": "L1",
                "question": start_data["opening_question"],
                "answer_text": strong_answer,
                "turn_number": 1,
            },
        )
        assert eval_res.status_code == 200
        ev = eval_res.json()
        assert ev["average_score"] > 80.0
        assert ev["next_difficulty"] == "L2"
        assert ev["escalated"] is True
        assert len(ev["ideal_answer_framework"]) >= 3

        adm_res = client.post(
            "/api/admissions/evaluate",
            json={
                "student_slug": "arjun-mehta",
                "exam_percentile": 92.0,
                "gpa": 8.65,
                "target_branch": "AI & Machine Learning",
                "budget_usd_k": 42.0,
                "location_pref": "Any",
            },
        )
        assert adm_res.status_code == 200
        adm = adm_res.json()
        assert adm["evaluation_id"] is not None
        assert len(adm["safe"]) >= 1
        assert len(adm["target"]) >= 1
        assert len(adm["document_checklist"]) >= 4

        chat_res = client.post(
            "/api/admissions/chat",
            json={
                "question": "Compare budget and scholarship strategy for my Reach vs Target schools.",
                "profile_summary": "Exam 92%ile, CGPA 8.65, Budget $42k/yr",
            },
        )
        assert chat_res.status_code == 200
        assert len(chat_res.json()["answer"]) > 20


def test_auth_profile_and_custom_rules():
    with TestClient(app) as client:
        demo_res = client.post("/api/auth/demo")
        assert demo_res.status_code == 200
        demo_data = demo_res.json()
        assert demo_data["user"]["is_demo"] is True
        assert demo_data["access_token"]

        unique_email = f"candidate-{uuid.uuid4().hex[:6]}@meridian-os.dev"
        reg_res = client.post(
            "/api/auth/register",
            json={
                "name": "Riya Sharma",
                "email": unique_email,
                "password": "secure-password-123",
                "target_role": "ML Systems Engineer",
            },
        )
        assert reg_res.status_code == 201
        reg_data = reg_res.json()
        token = reg_data["access_token"]
        headers = {"Authorization": f"Bearer {token}"}

        login_res = client.post(
            "/api/auth/login",
            json={"email": unique_email, "password": "secure-password-123"},
        )
        assert login_res.status_code == 200

        prof_res = client.put(
            "/api/user/profile",
            headers=headers,
            json={
                "name": "Riya Sharma",
                "cohort": "M.Tech AI '26",
                "program": "Machine Learning Systems",
                "target_role": "ML Systems Engineer",
                "current_semester": 7,
                "attendance_pct": 85.0,
                "weekly_study_hours": 18.0,
                "internal_marks": 79.0,
                "assignment_completion_pct": 84.0,
                "prior_gpa": 8.35,
                "mock_test_avg": 76.0,
                "lab_participation_score": 82.0,
                "target_exam_score": 93.0,
            },
        )
        assert prof_res.status_code == 200
        assert prof_res.json()["cohort"] == "M.Tech AI '26"

        rules_res = client.put(
            "/api/user/rules",
            headers=headers,
            json={
                "low_risk_min": 88.0,
                "at_risk_max": 78.0,
                "min_attendance_pct": 90.0,
                "min_study_hours_week": 20.0,
                "ats_deterministic_pct": 80.0,
                "target_readiness_goal": 94.0,
            },
        )
        assert rules_res.status_code == 200
        assert rules_res.json()["ats_semantic_pct"] == 20.0

        pred_res = client.post(
            "/api/predict",
            headers=headers,
            json={
                "attendance_pct": 78.0,
                "weekly_study_hours": 15.0,
                "internal_marks": 72.0,
                "assignment_completion_pct": 75.0,
                "prior_gpa": 7.40,
                "mock_test_avg": 70.0,
                "lab_participation_score": 80.0,
            },
        )
        assert pred_res.status_code == 200
        pred = pred_res.json()
        assert pred["risk_level"] == "AT_RISK"
        assert len(pred["rule_alerts"]) == 2

        opt_res = client.post(
            "/api/optimize",
            headers=headers,
            json={
                "attendance_pct": 78.0,
                "weekly_study_hours": 15.0,
                "internal_marks": 72.0,
                "assignment_completion_pct": 75.0,
                "prior_gpa": 7.40,
                "mock_test_avg": 70.0,
                "lab_participation_score": 80.0,
            },
        )
        assert opt_res.status_code == 200
        assert opt_res.json()["target_score"] == 94.0

        ats_res = client.post(
            "/api/resume/analyze",
            headers=headers,
            data={
                "resume_text": "Python PyTorch FastAPI Docker Linux Git gRPC PostgreSQL Experience Projects Education Skills built 40% latency reduction.",
                "target_role": "ML Systems Engineer",
                "student_slug": reg_data["user"]["profile_slug"],
            },
        )
        assert ats_res.status_code == 200
        assert ats_res.json()["score_breakdown"]["deterministic_weight"] == 0.8

        twin_res = client.get("/api/user/twin", headers=headers)
        assert twin_res.status_code == 200
        user_twin = twin_res.json()
        assert user_twin["name"] == "Riya Sharma"
        assert user_twin["current_semester"] == 7
        assert len(user_twin["academic_health"]["trajectory"]) == 8
