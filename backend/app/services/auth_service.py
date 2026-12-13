"""Authentication, salted PBKDF2 password hashing, HMAC JWT tokens, and user twin helpers."""

from __future__ import annotations

import base64
import hashlib
import hmac
import json
import os
import re
import secrets
import time
from typing import Any

from fastapi import Cookie, Depends, Header, HTTPException
from sqlalchemy.orm import Session

from app.db.database import get_db
from app.db.models import UserAccount, UserLogicRules, UserProfile
from app.services.ml_engine import ml_engine

JWT_SECRET = os.getenv("MERIDIAN_JWT_SECRET", "meridian-os-dev-jwt-secret-change-in-prod")
JWT_TTL_SECONDS = 60 * 60 * 24 * 7  # 7 days
SESSION_COOKIE_NAME = "meridian_session"


def hash_password(password: str) -> str:
    salt = secrets.token_hex(16)
    dk = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt.encode("utf-8"), 120_000)
    return f"{salt}${dk.hex()}"


def verify_password(password: str, stored_hash: str) -> bool:
    try:
        salt, expected_hex = stored_hash.split("$", 1)
    except ValueError:
        return False
    dk = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt.encode("utf-8"), 120_000)
    return hmac.compare_digest(dk.hex(), expected_hex)


def _b64url_encode(raw: bytes) -> str:
    return base64.urlsafe_b64encode(raw).rstrip(b"=").decode("ascii")


def _b64url_decode(data: str) -> bytes:
    padding = "=" * ((4 - len(data) % 4) % 4)
    return base64.urlsafe_b64decode(data + padding)


def create_access_token(user_id: int, email: str) -> str:
    header = _b64url_encode(json.dumps({"alg": "HS256", "typ": "JWT"}).encode("utf-8"))
    now = int(time.time())
    payload = _b64url_encode(
        json.dumps(
            {
                "sub": str(user_id),
                "email": email,
                "iat": now,
                "exp": now + JWT_TTL_SECONDS,
            }
        ).encode("utf-8")
    )
    signing_input = f"{header}.{payload}".encode("ascii")
    sig = hmac.new(JWT_SECRET.encode("utf-8"), signing_input, hashlib.sha256).digest()
    return f"{header}.{payload}.{_b64url_encode(sig)}"


def decode_access_token(token: str) -> dict[str, Any] | None:
    try:
        parts = token.split(".")
        if len(parts) != 3:
            return None
        header_b64, payload_b64, sig_b64 = parts
        signing_input = f"{header_b64}.{payload_b64}".encode("ascii")
        expected_sig = hmac.new(JWT_SECRET.encode("utf-8"), signing_input, hashlib.sha256).digest()
        actual_sig = _b64url_decode(sig_b64)
        if not hmac.compare_digest(expected_sig, actual_sig):
            return None
        payload = json.loads(_b64url_decode(payload_b64).decode("utf-8"))
        if int(payload.get("exp", 0)) < int(time.time()):
            return None
        return payload
    except Exception:
        return None


def classify_with_rules(
    score: float,
    attendance_pct: float,
    study_hours_week: float,
    rules: UserLogicRules | None,
) -> tuple[str, list[str]]:
    """Compute risk_level and custom rule breach alerts using user's threshold rules."""
    low_risk_min = rules.low_risk_min if rules else 82.0
    at_risk_max = rules.at_risk_max if rules else 65.0
    min_att = rules.min_attendance_pct if rules else 80.0
    min_study = rules.min_study_hours_week if rules else 16.0

    if score >= low_risk_min:
        risk_level = "NOMINAL"
    elif score >= at_risk_max:
        risk_level = "WATCH"
    else:
        risk_level = "AT_RISK"

    alerts: list[str] = []
    if attendance_pct < min_att:
        alerts.append(
            f"Attendance {attendance_pct:.1f}% is below custom floor ({min_att:.0f}%)"
        )
    if study_hours_week < min_study:
        alerts.append(
            f"Study hours {study_hours_week:.1f}h/wk is below custom floor ({min_study:.0f}h/wk)"
        )
    return risk_level, alerts


def recompute_user_profile_metrics(
    profile: UserProfile,
    rules: UserLogicRules | None,
) -> dict[str, Any]:
    """Run ML inference on a UserProfile and persist updated score, risk, and readiness."""
    features = {
        "attendance_pct": profile.attendance_pct,
        "weekly_study_hours": profile.weekly_study_hours,
        "internal_marks": profile.internal_marks,
        "assignment_completion_pct": profile.assignment_completion_pct,
        "prior_gpa": profile.prior_gpa,
        "mock_test_avg": profile.mock_test_avg,
        "lab_participation_score": profile.lab_participation_score,
    }
    pred = ml_engine.predict(features)
    risk_level, alerts = classify_with_rules(
        pred["predicted_score"],
        profile.attendance_pct,
        profile.weekly_study_hours,
        rules,
    )
    readiness = round(
        min(99.5, max(35.0, 0.72 * pred["predicted_score"] + 0.28 * profile.attendance_pct)),
        1,
    )
    profile.predicted_score = pred["predicted_score"]
    profile.confidence_low = pred["confidence_interval"][0]
    profile.confidence_high = pred["confidence_interval"][1]
    profile.risk_level = risk_level
    profile.anomaly_drift = pred["anomaly_drift"]
    profile.anomaly_score = pred["anomaly_score"]
    profile.readiness_index = readiness
    return {"pred": pred, "rule_alerts": alerts}


def create_user_with_defaults(
    db: Session,
    email: str,
    name: str,
    password: str,
    role_label: str = "Student Twin",
    is_demo: bool = False,
    target_role: str = "ML Systems Engineer",
) -> UserAccount:
    slug_base = re.sub(r"[^a-z0-9]+", "-", name.lower()).strip("-") or "user"
    user = UserAccount(
        email=email.strip().lower(),
        name=name.strip(),
        role_label=role_label,
        password_hash=hash_password(password),
        is_demo=is_demo,
    )
    db.add(user)
    db.flush()

    rules = UserLogicRules(
        user_id=user.id,
        low_risk_min=82.0,
        at_risk_max=65.0,
        min_attendance_pct=80.0,
        min_study_hours_week=16.0,
        ats_deterministic_pct=60.0,
        target_readiness_goal=90.0,
    )
    db.add(rules)

    profile = UserProfile(
        user_id=user.id,
        slug=f"user-{user.id}-{slug_base[:24]}",
        name=name.strip(),
        cohort="B.Tech CSE '27",
        program="Computer Science & AI Systems",
        target_role=target_role,
        current_semester=6,
        attendance_pct=91.5,
        weekly_study_hours=25.0,
        internal_marks=86.0,
        assignment_completion_pct=92.0,
        prior_gpa=8.65,
        mock_test_avg=84.5,
        lab_participation_score=90.0,
        target_exam_score=92.0,
    )
    recompute_user_profile_metrics(profile, rules)
    db.add(profile)
    db.commit()
    db.refresh(user)
    return user


def get_or_create_demo_judge(db: Session) -> UserAccount:
    demo_email = "judge@meridian-os.dev"
    existing = db.query(UserAccount).filter(UserAccount.email == demo_email).first()
    if existing:
        if not existing.profile or not existing.rules:
            if not existing.rules:
                db.add(UserLogicRules(user_id=existing.id))
            if not existing.profile:
                p = UserProfile(
                    user_id=existing.id,
                    slug="my-twin",
                    name=existing.name,
                )
                recompute_user_profile_metrics(p, existing.rules)
                db.add(p)
            db.commit()
            db.refresh(existing)
        return existing

    return create_user_with_defaults(
        db=db,
        email=demo_email,
        name="Judge Demo Twin",
        password="meridian-judge-demo",
        role_label="Demo Judge · Evaluator",
        is_demo=True,
        target_role="ML Systems Engineer",
    )


def get_optional_user(
    authorization: str | None = Header(default=None),
    meridian_session: str | None = Cookie(default=None),
    db: Session = Depends(get_db),
) -> UserAccount | None:
    """Resolve authenticated UserAccount from Bearer token or HttpOnly session cookie."""
    token: str | None = None
    if authorization and authorization.lower().startswith("bearer "):
        token = authorization.split(" ", 1)[1].strip()
    elif meridian_session:
        token = meridian_session.strip()

    if not token:
        return None

    payload = decode_access_token(token)
    if not payload or "sub" not in payload:
        return None

    try:
        user_id = int(payload["sub"])
    except ValueError:
        return None

    return db.query(UserAccount).filter(UserAccount.id == user_id).first()


def require_user(user: UserAccount | None = Depends(get_optional_user)) -> UserAccount:
    if user is None:
        raise HTTPException(status_code=401, detail="Authentication required")
    return user
