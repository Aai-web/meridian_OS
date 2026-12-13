"""Seed initial Student Digital Twin cohort into SQLAlchemy database using 10.0 Indian CGPA scale."""

from __future__ import annotations

from sqlalchemy.orm import Session

from app.db.models import RoadmapItemRecord, StudentRecord, UserProfile
from app.services.auth_service import recompute_user_profile_metrics
from app.services.ml_engine import ml_engine
from app.services.roadmap_generator import generate_roadmap_items

SEED_STUDENTS: list[dict] = [
    {
        "slug": "arjun-mehta",
        "name": "Arjun Mehta",
        "cohort": "B.Tech CSE '27",
        "program": "Computer Science & AI Systems",
        "target_role": "ML Systems Engineer",
        "current_semester": 6,
        "attendance_pct": 93.5,
        "weekly_study_hours": 26.5,
        "internal_marks": 88.0,
        "assignment_completion_pct": 94.0,
        "prior_gpa": 8.65,
        "mock_test_avg": 86.5,
        "lab_participation_score": 92.0,
    },
    {
        "slug": "claire-vance",
        "name": "Claire Vance",
        "cohort": "M.S. Data Science '26",
        "program": "Statistical Learning & Quantitative Finance",
        "target_role": "Quantitative Researcher",
        "current_semester": 7,
        "attendance_pct": 96.0,
        "weekly_study_hours": 31.0,
        "internal_marks": 93.0,
        "assignment_completion_pct": 97.0,
        "prior_gpa": 9.20,
        "mock_test_avg": 92.0,
        "lab_participation_score": 95.0,
    },
    {
        "slug": "marcus-chen",
        "name": "Marcus Chen",
        "cohort": "B.S. CompEng '27",
        "program": "Embedded & Real-Time Hardware Systems",
        "target_role": "Embedded Firmware Engineer",
        "current_semester": 5,
        "attendance_pct": 78.0,
        "weekly_study_hours": 14.5,
        "internal_marks": 71.0,
        "assignment_completion_pct": 74.0,
        "prior_gpa": 7.40,
        "mock_test_avg": 68.0,
        "lab_participation_score": 82.0,
    },
    {
        "slug": "priya-nair",
        "name": "Priya Nair",
        "cohort": "B.Tech CSE '27",
        "program": "Distributed Cloud & Infrastructure",
        "target_role": "Site Reliability Engineer",
        "current_semester": 6,
        "attendance_pct": 91.0,
        "weekly_study_hours": 24.0,
        "internal_marks": 84.5,
        "assignment_completion_pct": 90.0,
        "prior_gpa": 8.45,
        "mock_test_avg": 82.0,
        "lab_participation_score": 89.0,
    },
    {
        "slug": "devon-brooks",
        "name": "Devon Brooks",
        "cohort": "B.S. Data Analytics '27",
        "program": "Applied Machine Learning & BI",
        "target_role": "Analytics Engineer",
        "current_semester": 6,
        "attendance_pct": 54.0,
        "weekly_study_hours": 6.5,
        "internal_marks": 81.0,
        "assignment_completion_pct": 62.0,
        "prior_gpa": 8.75,
        "mock_test_avg": 76.0,
        "lab_participation_score": 60.0,
    },
    {
        "slug": "elena-rostova",
        "name": "Elena Rostova",
        "cohort": "M.S. CS '26",
        "program": "Systems Security & Cryptography",
        "target_role": "Security Systems Architect",
        "current_semester": 7,
        "attendance_pct": 94.5,
        "weekly_study_hours": 29.0,
        "internal_marks": 90.5,
        "assignment_completion_pct": 95.0,
        "prior_gpa": 9.05,
        "mock_test_avg": 89.0,
        "lab_participation_score": 93.0,
    },
    {
        "slug": "rohan-kapoor",
        "name": "Rohan Kapoor",
        "cohort": "B.Tech ECE '27",
        "program": "VLSI & Hardware Verification",
        "target_role": "ASIC Verification Engineer",
        "current_semester": 6,
        "attendance_pct": 85.0,
        "weekly_study_hours": 19.5,
        "internal_marks": 76.5,
        "assignment_completion_pct": 82.0,
        "prior_gpa": 7.85,
        "mock_test_avg": 74.0,
        "lab_participation_score": 84.0,
    },
    {
        "slug": "hana-takahashi",
        "name": "Hana Takahashi",
        "cohort": "B.S. CS '28",
        "program": "Human-Computer Interaction & Frontend",
        "target_role": "Design Systems Engineer",
        "current_semester": 4,
        "attendance_pct": 89.0,
        "weekly_study_hours": 22.0,
        "internal_marks": 82.0,
        "assignment_completion_pct": 88.0,
        "prior_gpa": 8.25,
        "mock_test_avg": 80.5,
        "lab_participation_score": 87.0,
    },
    {
        "slug": "lucas-meyer",
        "name": "Lucas Meyer",
        "cohort": "B.Tech CSE '27",
        "program": "Backend & Database Internals",
        "target_role": "Database Kernel Engineer",
        "current_semester": 5,
        "attendance_pct": 63.0,
        "weekly_study_hours": 9.5,
        "internal_marks": 58.0,
        "assignment_completion_pct": 59.0,
        "prior_gpa": 6.45,
        "mock_test_avg": 55.0,
        "lab_participation_score": 61.0,
    },
    {
        "slug": "sophia-alvarez",
        "name": "Sophia Alvarez",
        "cohort": "M.S. AI '26",
        "program": "NLP & Multimodal Retrieval",
        "target_role": "Applied AI Scientist",
        "current_semester": 7,
        "attendance_pct": 51.0,
        "weekly_study_hours": 8.0,
        "internal_marks": 87.0,
        "assignment_completion_pct": 70.0,
        "prior_gpa": 8.95,
        "mock_test_avg": 84.0,
        "lab_participation_score": 64.0,
    },
]


def _score_student_row(record: StudentRecord) -> None:
    features = {
        "attendance_pct": record.attendance_pct,
        "weekly_study_hours": record.weekly_study_hours,
        "internal_marks": record.internal_marks,
        "assignment_completion_pct": record.assignment_completion_pct,
        "prior_gpa": record.prior_gpa,
        "mock_test_avg": record.mock_test_avg,
        "lab_participation_score": record.lab_participation_score,
    }
    result = ml_engine.predict(features)
    pred_score = result["predicted_score"]
    readiness = round(min(99.5, max(35.0, 0.72 * pred_score + 0.28 * record.attendance_pct)), 1)
    record.predicted_score = pred_score
    record.confidence_low = result["confidence_interval"][0]
    record.confidence_high = result["confidence_interval"][1]
    record.risk_level = result["risk_level"]
    record.anomaly_drift = result["anomaly_drift"]
    record.anomaly_score = result["anomaly_score"]
    record.readiness_index = readiness


def seed_students_if_empty(db: Session) -> None:
    """Populate initial cohort or migrate any legacy 4.0-scale rows onto 10.0 CGPA scale."""
    existing = db.query(StudentRecord).all()
    if not existing:
        for item in SEED_STUDENTS:
            record = StudentRecord(
                slug=item["slug"],
                name=item["name"],
                cohort=item["cohort"],
                program=item["program"],
                target_role=item["target_role"],
                current_semester=item.get("current_semester", 6),
                attendance_pct=item["attendance_pct"],
                weekly_study_hours=item["weekly_study_hours"],
                internal_marks=item["internal_marks"],
                assignment_completion_pct=item["assignment_completion_pct"],
                prior_gpa=item["prior_gpa"],
                mock_test_avg=item["mock_test_avg"],
                lab_participation_score=item["lab_participation_score"],
                predicted_score=80.0,
                confidence_low=78.0,
                confidence_high=82.0,
                risk_level="NOMINAL",
                anomaly_drift=False,
                anomaly_score=0.0,
                readiness_index=80.0,
            )
            _score_student_row(record)
            db.add(record)
        db.commit()
        return

    # Migrate any legacy <= 4.5 GPA rows cleanly onto 10.0 CGPA scale
    seed_by_slug = {s["slug"]: s["prior_gpa"] for s in SEED_STUDENTS}
    changed = False
    for row in existing:
        if row.prior_gpa <= 4.5:
            row.prior_gpa = seed_by_slug.get(row.slug, round(min(9.9, row.prior_gpa * 2.35), 2))
            _score_student_row(row)
            changed = True
    for prof in db.query(UserProfile).all():
        if prof.prior_gpa <= 4.5:
            prof.prior_gpa = round(min(9.9, prof.prior_gpa * 2.35), 2)
            recompute_user_profile_metrics(prof, prof.user.rules if prof.user else None)
            changed = True
    if changed:
        db.commit()


def seed_roadmap_if_empty(db: Session) -> None:
    """Populate initial 4-week prerequisite-aware roadmap for arjun-mehta if empty."""
    if db.query(RoadmapItemRecord).count() > 0:
        return

    draft_items, _source = generate_roadmap_items(
        target_role="ML Systems Engineer",
        missing_skills=["CUDA", "Triton Kernels", "vLLM Serving", "ONNX", "Kubernetes"],
        weak_academic_metrics=None,
    )
    for idx, item in enumerate(draft_items):
        db.add(
            RoadmapItemRecord(
                student_slug="arjun-mehta",
                target_role="ML Systems Engineer",
                week=item["week"],
                order_index=idx + 1,
                title=item["title"],
                category=item["category"],
                description=item["description"],
                dependencies=item["dependencies"],
                priority=item["priority"],
                estimated_hours=item["estimated_hours"],
                resource_keywords=item["resource_keywords"],
                completed=idx < 2,
            )
        )
    db.commit()
