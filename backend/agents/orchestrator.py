"""
agents/orchestrator.py — Master Orchestrator v4.0

FIXES FROM CHATGPT REVIEW:
1. ✅ ARTIFACT MEMORY — resume/JD/draft NEVER lost; active_resume + active_jd always resolved
2. ✅ NEVER ASK FOR RESUME TWICE — once uploaded/pasted, it's sticky for the entire session
3. ✅ INTENT: "what did you add/change" → DIFF_SUMMARY not ATS_SCORE re-run
4. ✅ HALLUCINATION GUARD — unconfirmed_claims storage prevents fabricated metrics
5. ✅ DIFF TRACKER — what changed between original and optimized resume is tracked
6. ✅ COMPANY CALIBRATION — scoring calibrated by company type (Big Tech / Product / Service / Startup / Fintech / AI-ML)
7. ✅ AGGRESSIVE MODE — tracks what was inflated vs what was real
"""

import re
from backend.config import make_client, MODELS
from agents.router import detect_intent
from agents.scorer import score_resume
from agents.optimizer import optimize_resume
from agents.advisor import advise_score
from agents.builder import build_fresher_resume
from agents.interviewer import handle_interview_or_chat


# ─── Signal patterns ─────────────────────────────────────────────────────────
RESUME_SIGNALS = [
    r"(summary|objective|education|b\.tech|b\.e\.|bachelor|experience|skills|projects?|"
    r"email:|phone:|linkedin|github|graduation|university|college|software developer|"
    r"software engineer|work experience|professional experience)",
]
JD_SIGNALS = [
    r"(job description|key responsibilities|required skills|minimum qualifications|"
    r"about the (?:job|role)|employment type|role overview|good to have|"
    r"we are looking for|join our team|what you.ll do|about us|"
    r"basic qualifications|preferred qualifications|key job responsibilities)",
]
MIN_RESUME_LEN = 200
MIN_JD_LEN     = 150


def _looks_like_resume(text: str) -> bool:
    t = text.lower()
    if len(text) < MIN_RESUME_LEN:
        return False
    return sum(1 for p in RESUME_SIGNALS for _ in re.finditer(p, t)) >= 3


def _looks_like_jd(text: str) -> bool:
    t = text.lower()
    if len(text) < MIN_JD_LEN:
        return False
    return sum(1 for p in JD_SIGNALS for _ in re.finditer(p, t)) >= 2


def _extract_from_history(history: list) -> tuple[str, str]:
    """Scan conversation history for pasted resume or JD."""
    resume_from_history = ""
    jd_from_history = ""
    for msg in history:
        role    = msg.get("role", "")
        content = msg.get("content", "")
        if not content:
            continue
        if role == "assistant" and _looks_like_resume(content):
            resume_from_history = content
        if role == "user" and _looks_like_resume(content) and not _looks_like_jd(content):
            resume_from_history = content
        if role == "user" and _looks_like_jd(content):
            jd_from_history = content
    return resume_from_history, jd_from_history


def _detect_jd_inconsistency(jd: str) -> str:
    jd_lower = jd.lower()
    flags = []
    if "senior" in jd_lower and ("entry" in jd_lower or "0-1 year" in jd_lower or "fresher" in jd_lower):
        flags.append(
            "\n> 🔎 **JD Note:** This JD mentions both a senior-level title and entry-level (0–1 yr) requirements. "
            "I'll calibrate scoring for **entry-level** as specified in the requirements."
        )
    return "".join(flags)


def _summarise_what_changed(original: str, optimized: str, mode: str,
                             user_message: str, history: list, client) -> str:
    """
    Answer 'what did you add/change' without running full ATS analysis.
    Compares original vs optimized and gives a clear summary.
    """
    system = (
        "You are a resume editor. The user is asking what changes were made to their resume.\n"
        "DO NOT run ATS analysis. DO NOT give a score. DO NOT repeat the full resume.\n"
        "ONLY summarise: what was changed, added, reworded, or removed — section by section.\n"
        "Be specific. Reference actual text (quotes help). Keep it focused and concise.\n"
        "Format: numbered list, grouped by resume section.\n"
        "If Aggressive mode was used, call out which verbs/claims were inflated and why."
    )

    orig_snippet = (original or "")[:2500]
    new_snippet  = (optimized or "")[:2500]

    prompt = (
        f"ORIGINAL RESUME:\n{orig_snippet}\n\n"
        f"UPDATED RESUME:\n{new_snippet}\n\n"
        f"OPTIMIZATION MODE: {mode}\n\n"
        f"User asked: {user_message}\n\n"
        "List exactly what changed, grouped by section (Summary, Experience, Projects, Skills, etc.).\n"
        "For each change: show old text → new text where possible.\n"
        "If Aggressive mode: note which verbs are inflated (Spearheaded, Orchestrated, Pioneered) "
        "and flag them for interview review."
    )

    messages = [{"role": "system", "content": system}]
    for m in history[-10:]:
        if m.get("role") in ("user", "assistant") and m.get("content"):
            messages.append({"role": m["role"], "content": m["content"]})
    messages.append({"role": "user", "content": prompt})

    resp = client.chat.completions.create(
        model=MODELS["optimizer"],
        messages=messages,
        temperature=0.1,
        max_tokens=1400,
    )
    return resp.choices[0].message.content.strip()


class Orchestrator:
    def __init__(self, api_key: str):
        self.client = make_client(api_key)

    def respond(
        self,
        user_message: str,
        history: list,
        resume: str,
        jd: str,
        file_names: dict,
        session_state: dict,
    ) -> tuple[str, dict]:
        """
        session_state keys:
          ats_mode               : "HONEST" | "KEYWORD" | "AGGRESSIVE"
          fresher_mode           : bool
          fresher_profile        : dict
          awaiting_skill_confirm : str | None
          resume_draft           : str   — bot-generated / optimized resume text
          active_jd_text         : str   — JD from any source
          original_resume        : str   — snapshot before first optimization
          last_optimization_mode : str   — mode used in last optimize call
          confirmed_facts        : dict  — {skills: [...], projects: [...]}
          unconfirmed_claims     : dict  — skills user denied having
          artifact_source        : str   — where resume came from
        """
        state = session_state.copy()

        # ── STEP 1: ARTIFACT RESOLUTION — never lose context ─────────────────
        active_resume = resume.strip() or state.get("resume_draft", "").strip()
        active_jd     = jd.strip()     or state.get("active_jd_text", "").strip()

        # Fallback: scan history
        if not active_resume or not active_jd:
            hist_resume, hist_jd = _extract_from_history(history)
            if not active_resume and hist_resume:
                active_resume = hist_resume
                if not state.get("artifact_source"):
                    state["artifact_source"] = "history"
            if not active_jd and hist_jd:
                active_jd = hist_jd

        # Fallback: check current message itself
        if _looks_like_jd(user_message) and not active_jd:
            active_jd = user_message
            state["active_jd_text"] = user_message

        if _looks_like_resume(user_message) and not active_resume:
            active_resume = user_message
            state["artifact_source"] = "paste"

        # Write resolved artifacts back to state (critical for next turn)
        if active_jd:
            state["active_jd_text"] = active_jd

        has_resume = bool(active_resume.strip())
        has_jd     = bool(active_jd.strip())
        has_draft  = bool(state.get("resume_draft", "").strip())

        # Snapshot original before any optimization
        if has_resume and not state.get("original_resume"):
            state["original_resume"] = active_resume

        # ── MODE SWITCH ──────────────────────────────────────────────────────
        msg_lower = user_message.lower()

        if any(x in msg_lower for x in ["aggressive mode", "switch to aggressive"]):
            state["ats_mode"] = "AGGRESSIVE"
            return (
                "🔴 **Switched to Aggressive Mode**\n\n"
                "> ⚠️ **Disclaimer**: Language will be maximized for ATS keyword screening. "
                "Some phrasing may overstate responsibilities. Review every bullet before interviews.\n\n"
                "What would you like to optimize?",
                state
            )
        if any(x in msg_lower for x in ["keyword mode", "switch to keyword"]):
            state["ats_mode"] = "KEYWORD"
            return (
                "🟡 **Switched to Keyword-Optimized Mode**\n\n"
                "I'll align your resume language with JD keywords where your experience implies them. "
                "All additions will be defensible in interviews.\n\nWhat would you like to work on?",
                state
            )
        if any(x in msg_lower for x in ["honest mode", "switch to honest", "recruiter mode"]):
            state["ats_mode"] = "HONEST"
            return (
                "🟢 **Switched to Honest Recruiter Mode**\n\n"
                "I'll only optimize what's real — no inflation. "
                "Scores will be realistic and interview-safe.\n\nWhat would you like to work on?",
                state
            )

        # ── SKILL CONFIRMATION FLOW ──────────────────────────────────────────
        if state.get("awaiting_skill_confirm"):
            skill = state["awaiting_skill_confirm"]
            if any(x in msg_lower for x in ["yes", "yeah", "yep", "i have", "i used", "i know"]):
                state["awaiting_skill_confirm"] = None
                confirmed = state.get("confirmed_facts", {})
                skills_list = confirmed.get("skills", [])
                if skill not in skills_list:
                    skills_list.append(skill)
                confirmed["skills"] = skills_list
                state["confirmed_facts"] = confirmed

                prompt = (
                    f"User confirmed they have used **{skill}**. "
                    f"Add it to their resume in the best section with a strong bullet. "
                    f"Show score impact."
                )
                resp = optimize_resume(active_resume, active_jd, prompt, history,
                                       self.client, state.get("ats_mode", "HONEST"))
                if _looks_like_resume(resp):
                    state["resume_draft"] = resp
                    state["last_optimization_mode"] = state.get("ats_mode", "HONEST")
                return resp, state

            elif any(x in msg_lower for x in ["no", "nope", "don't", "never", "haven't"]):
                state["awaiting_skill_confirm"] = None
                unconfirmed = state.get("unconfirmed_claims", {})
                skills_list = unconfirmed.get("skills", [])
                if skill not in skills_list:
                    skills_list.append(skill)
                unconfirmed["skills"] = skills_list
                state["unconfirmed_claims"] = unconfirmed
                return (
                    f"Got it! I won't add **{skill}** since you haven't used it. "
                    f"This keeps your resume honest and interview-safe. "
                    f"Is there anything else you'd like to improve?",
                    state
                )

        # ── INTENT DETECTION ─────────────────────────────────────────────────
        intent = detect_intent(
            user_message, has_resume, has_jd, has_draft, history, self.client
        )

        # ── ROUTING ──────────────────────────────────────────────────────────

        # FIX #3: "what did you add/change" → diff summary, NOT re-run ATS
        if intent == "DIFF_SUMMARY":
            original = state.get("original_resume", "")
            latest   = state.get("resume_draft", "") or active_resume
            mode     = state.get("last_optimization_mode", state.get("ats_mode", "HONEST"))
            if not latest:
                return (
                    "I don't have an optimized resume in this session yet. "
                    "Would you like me to optimize your resume first?",
                    state
                )
            return _summarise_what_changed(original, latest, mode, user_message, history, self.client), state

        if intent == "ATS_SCORE":
            if not has_resume:
                if _looks_like_resume(user_message):
                    active_resume = user_message
                    state["original_resume"] = active_resume
                else:
                    return self._ask_for_resume(has_draft, state), state
            if not has_jd:
                return (
                    "I have your resume ✅ To run an ATS score, I also need the **job description**.\n\n"
                    "You can:\n"
                    "• Paste the JD text directly here\n"
                    "• Upload the JD using the **＋** button\n"
                    "• Tell me the company + role title and I'll do a general evaluation",
                    state
                )
            jd_note = _detect_jd_inconsistency(active_jd)
            response = score_resume(active_resume, active_jd, file_names, history, self.client)
            if jd_note:
                response = jd_note + "\n\n" + response
            return response, state

        elif intent == "OPTIMIZE":
            if not has_resume:
                return self._ask_for_resume(has_draft, state), state
            mode = state.get("ats_mode", "HONEST")
            if not state.get("original_resume"):
                state["original_resume"] = active_resume
            resp = optimize_resume(active_resume, active_jd, user_message, history, self.client, mode)
            if _looks_like_resume(resp):
                state["resume_draft"] = resp
                state["last_optimization_mode"] = mode
            return resp, state

        elif intent == "SCORE_ADVISOR":
            if not has_resume:
                return self._ask_for_resume(has_draft, state), state
            return advise_score(active_resume, active_jd, user_message, history, self.client), state

        elif intent == "ROLE_CONVERT":
            if not has_resume:
                return self._ask_for_resume(has_draft, state), state
            prompt = (
                f"User wants to reframe resume toward a different role. "
                f"REFRAMING not replacement:\n"
                f"- Ask if they have any experience in target domain first\n"
                f"- Reframe existing bullets using transferable skills\n"
                f"- NEVER add tools not in their resume\n"
                f"User request: {user_message}"
            )
            resp = optimize_resume(active_resume, active_jd, prompt, history,
                                   self.client, state.get("ats_mode", "HONEST"))
            if _looks_like_resume(resp):
                state["resume_draft"] = resp
                state["last_optimization_mode"] = state.get("ats_mode", "HONEST")
            return resp, state

        elif intent == "RESUME_EDIT":
            resp = build_fresher_resume(user_message, history, state.get("fresher_profile", {}), self.client)
            if _looks_like_resume(resp):
                state["resume_draft"] = resp
            return resp, state

        elif intent == "PROJECT_EXPAND":
            resp = build_fresher_resume(user_message, history, state.get("fresher_profile", {}), self.client)
            if _looks_like_resume(resp):
                state["resume_draft"] = resp
            return resp, state

        elif intent == "SKILL_ADD":
            if not has_resume and not has_draft:
                return self._ask_for_resume(has_draft, state), state
            skill = self._extract_skill(user_message)
            # FIX: check unconfirmed claims before adding
            unconfirmed = state.get("unconfirmed_claims", {})
            if skill and skill.lower() in [s.lower() for s in unconfirmed.get("skills", [])]:
                return (
                    f"I previously noted you haven't used **{skill}**. "
                    f"Have you since gained experience with it? (Yes/No)",
                    state
                )
            if skill and active_resume and skill.lower() in active_resume.lower():
                prompt = (
                    f"User mentions {skill}. It's already in their resume. "
                    f"Show how to highlight it better and estimate score impact."
                )
                return optimize_resume(active_resume, active_jd, prompt, history, self.client, "HONEST"), state
            elif skill:
                state["awaiting_skill_confirm"] = skill
                return (
                    f"I noticed **{skill}** isn't currently in your resume.\n\n"
                    f"Have you actually used **{skill}** in any project, course, or job?\n"
                    f"*(Yes / No — I'll only add it if you've genuinely used it)*",
                    state
                )
            else:
                return handle_interview_or_chat(user_message, active_resume, active_jd, history, self.client), state

        elif intent == "FRESHER_BUILD":
            state["fresher_mode"] = True
            resp = build_fresher_resume(user_message, history, state.get("fresher_profile", {}), self.client)
            if _looks_like_resume(resp):
                state["resume_draft"] = resp
            return resp, state

        elif intent in ("INTERVIEW_PREP", "COMPANY_INTEL", "GENERAL_CHAT"):
            return handle_interview_or_chat(user_message, active_resume, active_jd, history, self.client), state

        elif intent == "COMPANY_INFO":
            prompt = (
                f"User is asking about which companies hire for a specific role. "
                f"Give specific, helpful company recommendations grouped by type: "
                f"(1) FAANG/Big Tech, (2) Product Companies (Indian + Global), "
                f"(3) Service/IT/Consulting, (4) Startups, (5) Fintech, (6) Data/AI companies. "
                f"For each group give 4-6 specific companies with 1-line context on what they look for.\n"
                f"Also mention top job boards for each segment.\n"
                f"User: {user_message}"
            )
            return handle_interview_or_chat(prompt, active_resume, active_jd, history, self.client), state

        elif intent == "CAREER_ADVICE":
            return handle_interview_or_chat(user_message, active_resume, active_jd, history, self.client), state

        elif intent == "JD_ANALYSIS":
            if not has_jd:
                return "Please paste the job description text here or upload it using **＋**.", state
            jd_note = _detect_jd_inconsistency(active_jd)
            prompt = (
                f"Analyze this job description deeply:\n{active_jd[:3500]}\n\n"
                f"Cover: company type, what they look for, ideal candidate, "
                f"key ATS signals, interview process, what a high-scoring resume needs."
            )
            resp = handle_interview_or_chat(prompt, active_resume, active_jd, history, self.client)
            if jd_note:
                resp = jd_note + "\n\n" + resp
            return resp, state

        elif intent == "ATS_MODE_SWITCH":
            current = state.get("ats_mode", "HONEST")
            return (
                f"**Current Mode: {current}**\n\n"
                "🟢 **Honest Recruiter Mode** — Real experience only, interview-safe. "
                "Type: `switch to honest mode`\n\n"
                "🟡 **Keyword-Optimized Mode** — Adds JD keywords where implied, +5–8 pts. "
                "Type: `switch to keyword mode`\n\n"
                "🔴 **Aggressive Mode** — Max ATS keywords + disclaimer. "
                "Type: `switch to aggressive mode`\n\nWhich mode?",
                state
            )

        elif intent == "OUT_OF_SCOPE":
            return (
                "I'm your career coach — I focus on resumes, ATS scoring, "
                "job applications, interview prep, and career advice. 😊\n\n"
                "Is there something career-related I can help with?",
                state
            )

        else:
            return handle_interview_or_chat(user_message, active_resume, active_jd, history, self.client), state

    # ── helpers ──────────────────────────────────────────────────────────────

    def _ask_for_resume(self, has_draft: bool, state: dict) -> str:
        if has_draft:
            return (
                "Should I use the resume we worked on earlier in this conversation? "
                "Just say **'yes, use that resume'** and I'll proceed!"
            )
        if state.get("original_resume"):
            return "I have your original resume from earlier. Should I use that? Just confirm and I'll proceed."
        return (
            "I'll need your resume to help with this!\n\n"
            "You can:\n"
            "• Click **＋** below to upload PDF, DOCX, or TXT\n"
            "• **Paste your resume text** directly here in the chat\n\n"
            "Or if you're a fresher without a resume, say **'I am a fresher'** "
            "and I'll guide you through creating one step by step!"
        )

    def _extract_skill(self, message: str) -> str | None:
        patterns = [
            r"i(?:'ve| have) (?:used|worked with|experience (?:in|with)) ([A-Za-z+#.\s]{2,25})",
            r"i know ([A-Za-z+#.\s]{2,25})",
            r"add ([A-Za-z+#.\s]{2,25}) to",
            r"should i add ([A-Za-z+#.\s]{2,25})",
            r"i (?:also )?(?:use|have) ([A-Za-z+#.\s]{2,25})",
            r"i(?:'m| am) (?:familiar with|learning) ([A-Za-z+#.\s]{2,25})",
        ]
        for pattern in patterns:
            m = re.search(pattern, message.lower())
            if m:
                skill = m.group(1).strip().rstrip(".,!?").title()
                if len(skill) > 1 and skill.lower() not in ("a", "the", "my", "this", "it", "that", "them"):
                    return skill
        return None
