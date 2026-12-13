"""Grounded AI Admission Engine combining deterministic institutional cutoffs with Gemini guidance."""

from __future__ import annotations

import os
from pydantic import BaseModel, Field

INSTITUTIONS_CATALOG: list[dict] = [
    {
        "institution": "Stanford University",
        "program": "M.S. Computer Science (AI Track)",
        "location": "North America",
        "tuition_usd_k": 62.0,
        "min_percentile": 95.0,
        "min_gpa": 9.35,
        "branches": ["AI & Machine Learning", "Computer Science & Systems"],
    },
    {
        "institution": "Carnegie Mellon University",
        "program": "M.S. Machine Learning / Systems",
        "location": "North America",
        "tuition_usd_k": 58.0,
        "min_percentile": 93.5,
        "min_gpa": 9.20,
        "branches": ["AI & Machine Learning", "Computer Science & Systems", "Data Science & Analytics"],
    },
    {
        "institution": "ETH Zurich",
        "program": "M.Sc. Computer Science",
        "location": "Europe",
        "tuition_usd_k": 3.0,
        "min_percentile": 94.0,
        "min_gpa": 9.25,
        "branches": ["AI & Machine Learning", "Computer Science & Systems", "Embedded & Robotics"],
    },
    {
        "institution": "UC San Diego",
        "program": "M.S. Computer Science & Engineering",
        "location": "North America",
        "tuition_usd_k": 38.0,
        "min_percentile": 86.0,
        "min_gpa": 8.55,
        "branches": ["AI & Machine Learning", "Computer Science & Systems", "Embedded & Robotics"],
    },
    {
        "institution": "University of Illinois Urbana-Champaign",
        "program": "M.C.S. / M.S. Computer Science",
        "location": "North America",
        "tuition_usd_k": 36.0,
        "min_percentile": 87.5,
        "min_gpa": 8.70,
        "branches": ["AI & Machine Learning", "Computer Science & Systems", "Data Science & Analytics"],
    },
    {
        "institution": "Technical University of Munich (TUM)",
        "program": "M.Sc. Informatics / Data Engineering",
        "location": "Europe",
        "tuition_usd_k": 8.0,
        "min_percentile": 84.0,
        "min_gpa": 8.35,
        "branches": ["AI & Machine Learning", "Computer Science & Systems", "Data Science & Analytics", "Embedded & Robotics"],
    },
    {
        "institution": "RWTH Aachen University",
        "program": "M.Sc. Software Systems & Embedded",
        "location": "Europe",
        "tuition_usd_k": 4.0,
        "min_percentile": 80.0,
        "min_gpa": 7.90,
        "branches": ["Embedded & Robotics", "Computer Science & Systems"],
    },
    {
        "institution": "IIT Madras (M.Tech / MS)",
        "program": "M.S. Data Science & AI",
        "location": "India / APAC",
        "tuition_usd_k": 4.5,
        "min_percentile": 92.0,
        "min_gpa": 8.85,
        "branches": ["AI & Machine Learning", "Data Science & Analytics", "Computer Science & Systems"],
    },
    {
        "institution": "NUS Singapore",
        "program": "M.Comp. Artificial Intelligence",
        "location": "India / APAC",
        "tuition_usd_k": 34.0,
        "min_percentile": 89.0,
        "min_gpa": 8.75,
        "branches": ["AI & Machine Learning", "Data Science & Analytics", "Computer Science & Systems"],
    },
    {
        "institution": "IIIT Hyderabad",
        "program": "M.Tech Computer Science & Information Security",
        "location": "India / APAC",
        "tuition_usd_k": 5.5,
        "min_percentile": 85.0,
        "min_gpa": 8.20,
        "branches": ["AI & Machine Learning", "Computer Science & Systems"],
    },
    {
        "institution": "Arizona State University",
        "program": "M.S. Computer Science",
        "location": "North America",
        "tuition_usd_k": 31.0,
        "min_percentile": 72.0,
        "min_gpa": 7.45,
        "branches": ["AI & Machine Learning", "Computer Science & Systems", "Data Science & Analytics", "Embedded & Robotics"],
    },
    {
        "institution": "Northeastern University",
        "program": "M.S. Data Science / Software Systems",
        "location": "North America",
        "tuition_usd_k": 39.0,
        "min_percentile": 76.0,
        "min_gpa": 7.75,
        "branches": ["AI & Machine Learning", "Computer Science & Systems", "Data Science & Analytics"],
    },
    {
        "institution": "University of Amsterdam",
        "program": "M.Sc. Artificial Intelligence",
        "location": "Europe",
        "tuition_usd_k": 21.0,
        "min_percentile": 82.0,
        "min_gpa": 8.20,
        "branches": ["AI & Machine Learning", "Data Science & Analytics"],
    },
    {
        "institution": "NTU Singapore",
        "program": "M.Sc. Embedded & AI Systems",
        "location": "India / APAC",
        "tuition_usd_k": 29.0,
        "min_percentile": 81.0,
        "min_gpa": 8.05,
        "branches": ["Embedded & Robotics", "AI & Machine Learning", "Computer Science & Systems"],
    },
    {
        "institution": "TU Delft",
        "program": "M.Sc. Embedded Systems",
        "location": "Europe",
        "tuition_usd_k": 22.0,
        "min_percentile": 83.0,
        "min_gpa": 8.25,
        "branches": ["Embedded & Robotics", "Computer Science & Systems"],
    },
]


class _GeminiAdmissionSummary(BaseModel):
    eligibility_verdict: str = Field(description="Concise 1-2 sentence grounded admission verdict.")
    strategic_advice: str = Field(description="Specific actionable note on strengthening Reach odds or funding.")


def evaluate_admissions(
    exam_percentile: float,
    gpa: float,
    target_branch: str,
    budget_usd_k: float,
    location_pref: str,
) -> dict:
    """Evaluate Safe / Target / Reach categories using cutoff rules + optional Gemini advice."""
    # Composite index (0-100) combining exam percentile & 10.0-scale CGPA
    gpa_pct = (gpa / 10.0) * 100.0
    composite_index = round(0.55 * exam_percentile + 0.45 * gpa_pct, 1)

    # Filter by branch + location (fallback to full catalog if strict location leaves < 4 options)
    candidates = [
        inst
        for inst in INSTITUTIONS_CATALOG
        if (target_branch in inst["branches"])
        and (location_pref == "Any" or inst["location"] == location_pref)
    ]
    if len(candidates) < 4:
        candidates = [inst for inst in INSTITUTIONS_CATALOG if target_branch in inst["branches"]]
    if not candidates:
        candidates = list(INSTITUTIONS_CATALOG)

    safe: list[dict] = []
    target: list[dict] = []
    reach: list[dict] = []

    for inst in candidates:
        req_index = 0.55 * inst["min_percentile"] + 0.45 * ((inst["min_gpa"] / 10.0) * 100.0)
        margin = composite_index - req_index
        within_budget = inst["tuition_usd_k"] <= budget_usd_k

        if margin >= 4.5 and within_budget:
            tier = "Safe"
            prob = min(94, int(round(78 + margin * 1.8)))
        elif margin >= -3.5 and (within_budget or inst["tuition_usd_k"] <= budget_usd_k * 1.15):
            tier = "Target"
            prob = min(76, max(44, int(round(60 + margin * 3.0))))
        else:
            tier = "Reach"
            prob = min(43, max(12, int(round(36 + margin * 2.5))))

        budget_note = (
            f"Within ${budget_usd_k:.0f}k budget"
            if within_budget
            else f"+${inst['tuition_usd_k'] - budget_usd_k:.0f}k over budget (scholarship needed)"
        )
        entry = {
            "institution": inst["institution"],
            "program": inst["program"],
            "location": inst["location"],
            "tuition_usd_k": inst["tuition_usd_k"],
            "admit_probability_pct": prob,
            "cutoff_note": f"Min {inst['min_percentile']:.0f}%ile · {inst['min_gpa']:.2f} CGPA · {budget_note}",
            "tier": tier,
        }
        if tier == "Safe":
            safe.append(entry)
        elif tier == "Target":
            target.append(entry)
        else:
            reach.append(entry)

    safe.sort(key=lambda x: x["admit_probability_pct"], reverse=True)
    target.sort(key=lambda x: x["admit_probability_pct"], reverse=True)
    reach.sort(key=lambda x: x["admit_probability_pct"], reverse=True)

    # Ensure balanced representation across Safe / Target / Reach if one bucket is empty
    if not safe and target:
        safe.append({**target.pop(0), "tier": "Safe"})
    if not target and reach:
        target.append({**reach.pop(0), "tier": "Target"})

    verdict = (
        f"Strong Tier-1 Eligibility (Composite {composite_index:.1f})"
        if composite_index >= 88.0
        else f"Competitive Profile (Composite {composite_index:.1f})"
        if composite_index >= 76.0
        else f"Targeted Prep Recommended (Composite {composite_index:.1f})"
    )
    advice = (
        f"With {exam_percentile:.1f}%ile exam standing and {gpa:.2f} GPA targeting {target_branch}, "
        f"prioritize {len(target)} Target and {len(safe)} Safe programs within your ${budget_usd_k:.0f}k/yr cap."
    )
    source = "rule-engine"

    api_key = os.getenv("GEMINI_API_KEY", "").strip()
    if api_key:
        try:
            from google import genai

            client = genai.Client(api_key=api_key)
            prompt = (
                f"Applicant Profile: Exam {exam_percentile}%ile, CGPA {gpa}/10.0, Branch {target_branch}, "
                f"Budget ${budget_usd_k}k/yr, Location {location_pref}.\n"
                f"Safe schools: {[s['institution'] for s in safe[:3]]}\n"
                f"Target schools: {[t['institution'] for t in target[:3]]}\n"
                f"Reach schools: {[r['institution'] for r in reach[:3]]}\n"
                "Provide a grounded 1-sentence eligibility_verdict and 1-sentence strategic_advice."
            )
            interaction = client.interactions.create(
                model="gemini-4-hydrogen",
                input=prompt,
                response_format={
                    "type": "text",
                    "mime_type": "application/json",
                    "schema": _GeminiAdmissionSummary.model_json_schema(),
                },
            )
            parsed = _GeminiAdmissionSummary.model_validate_json(interaction.output_text)
            verdict = parsed.eligibility_verdict
            advice = parsed.strategic_advice
            source = "gemini-4-hydrogen"
        except Exception:
            pass

    timeline = [
        {"phase": "Month 1 · Shortlist & Scores", "window": "Weeks 1–3", "task": "Lock Safe/Target/Reach list and finalize official score reports."},
        {"phase": "Month 2 · SOP & LORs", "window": "Weeks 4–7", "task": "Draft research-aligned Statement of Purpose and secure 3 recommender packets."},
        {"phase": "Month 3 · Submissions & Aid", "window": "Weeks 8–11", "task": "Submit priority applications and merit/RA/TA funding forms before Dec–Jan deadlines."},
        {"phase": "Month 4 · Decisions & Visa", "window": "Weeks 12–16", "task": "Compare net-cost offers, accept primary seat, and initiate financial/visa verification."},
    ]

    checklist = [
        {"item": "Official Transcripts & CGPA Verification", "priority": "Required", "status": "Ready" if gpa >= 7.0 else "Verify"},
        {"item": "Standardized Exam Score Report", "priority": "Required", "status": "Verified"},
        {"item": "Statement of Purpose (Branch-Tailored)", "priority": "Required", "status": "Drafting"},
        {"item": "3 Academic / Technical Letters of Recommendation", "priority": "Required", "status": "Pending"},
        {"item": "Financial Proof / Scholarship Essay", "priority": "Conditional", "status": f"Target <= ${budget_usd_k:.0f}k/yr"},
    ]

    return {
        "composite_index": composite_index,
        "eligibility_verdict": verdict,
        "strategic_advice": advice,
        "safe": safe[:4],
        "target": target[:4],
        "reach": reach[:4],
        "timeline": timeline,
        "document_checklist": checklist,
        "analysis_source": source,
    }


def answer_admission_question(
    question: str,
    profile_summary: str,
) -> tuple[str, str]:
    """Answer grounded Q&A about admissions strategy using Gemini or deterministic fallback."""
    api_key = os.getenv("GEMINI_API_KEY", "").strip()
    if api_key:
        try:
            from google import genai

            client = genai.Client(api_key=api_key)
            prompt = (
                "You are the Meridian OS Grounded Admission Copilot. Answer concisely (3-4 sentences max) "
                "using ONLY the applicant's evaluated profile and institutional facts below.\n\n"
                f"Evaluated Profile:\n{profile_summary}\n\n"
                f"User Question: {question}"
            )
            interaction = client.interactions.create(
                model="gemini-4-hydrogen",
                input=prompt,
            )
            txt = (interaction.output_text or "").strip()
            if txt:
                return txt, "gemini-4-hydrogen"
        except Exception:
            pass

    q_lower = question.lower()
    if "budget" in q_lower or "tuition" in q_lower or "scholarship" in q_lower or "roi" in q_lower:
        reply = (
            f"Based on your evaluated profile ({profile_summary}), public European programs (ETH Zurich, TUM, RWTH Aachen) "
            "and Indian Tier-1 institutes offer the lowest tuition footprint (<$10k/yr). For North American Reach/Target "
            "programs above your budget cap, apply before priority deadlines to qualify for Graduate Research Assistantships (GRA)."
        )
    elif "document" in q_lower or "checklist" in q_lower or "lor" in q_lower or "sop" in q_lower:
        reply = (
            "Your critical-path documents are official transcripts, standardized exam score sends, 3 technical Letters of "
            "Recommendation (request at least 4 weeks early), and a Statement of Purpose referencing specific faculty labs "
            "in your target branch."
        )
    else:
        reply = (
            f"Grounded in your current evaluation ({profile_summary}), focus 60% of applications on your Target tier "
            "and maintain 2 Safe options within budget. Highlight quantified engineering project outcomes in your SOP to "
            "improve Reach admit probability."
        )
    return reply, "grounded-rule-copilot"
