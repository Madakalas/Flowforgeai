"""
agents/router.py — Intent Router (gpt-4o-mini, fast & cheap)

Classifies every user message so the Orchestrator sends it
to the right specialist agent.
"""

from backend.config import MODELS

SYSTEM = """You are an intent classifier for a career coaching chatbot.
Read the user message + context and return EXACTLY ONE intent label.
Return ONLY the label — no explanation, no punctuation.

LABELS:
  ATS_SCORE       - wants ATS score / evaluation / analysis of resume vs JD
  OPTIMIZE        - wants resume improved / rewritten / optimized
  SCORE_ADVISOR   - asks max possible score / how far can we push / feasibility
  ROLE_CONVERT    - wants resume changed to a different role/domain
  SKILL_ADD       - mentions a skill they have and wants to add it
  FRESHER_BUILD   - is a fresher / no resume / wants to create one from scratch
  RESUME_EDIT     - wants to edit existing resume (remove/add/change a section or bullet)
  PROJECT_EXPAND  - wants to add more projects or expand projects in resume
  INTERVIEW_PREP  - wants interview questions / how to prepare
  COMPANY_INTEL   - what does this company look for / interview style / culture
  COMPANY_INFO    - asking which companies hire for X role / company recommendations
  JD_ANALYSIS     - analyze the job description / what does this JD require
  CAREER_ADVICE   - should I apply / am I ready / which role suits me / which role fits
  ATS_MODE_SWITCH - wants to switch mode (honest / keyword / aggressive)
  DIFF_SUMMARY    - asks what changed / what was added / what did you do to resume / summary of changes
  GENERAL_CHAT    - greeting / what can you do / about the bot
  OUT_OF_SCOPE    - completely unrelated to career (weather, cooking, math homework, entertainment)

CRITICAL RULES — READ CAREFULLY:
- "how far can we push" / "max score" → SCORE_ADVISOR
- "make it 95" / "target 90" / "push to X" → SCORE_ADVISOR
- "what did you add" / "what did you change" / "what was added" / "summary of changes" / "what you added in my resume" / "give me the summary of what changed" → DIFF_SUMMARY
- "change to testing role" / "make me AI developer" → ROLE_CONVERT
- "I know Docker" / "I've used AWS" / "should I add X" → SKILL_ADD
- "I am a fresher" / "create resume for me" / "I don't have a resume" → FRESHER_BUILD
- "remove certifications" / "remove section" / "change my summary" / "update X" → RESUME_EDIT
- "add more projects" / "add 4 projects" / "expand projects" → PROJECT_EXPAND
- "switch to aggressive mode" / "honest mode" / "keyword mode" → ATS_MODE_SWITCH
- "companies that hire Java" / "where to apply for X" / "which companies hire" → COMPANY_INFO
- "which role fits me" / "where do I fit" / "what role should I target" → CAREER_ADVICE
- "hello" / "hi" / "what can you do" → GENERAL_CHAT

NEVER classify these as OUT_OF_SCOPE:
- Anything about resume editing, sections, bullets, certifications, skills
- Company recommendations for job roles
- Career path questions
- Interview preparation
- "add more X to my resume" type requests
- Any request that continues from a resume conversation

OUT_OF_SCOPE ONLY for: weather, cooking recipes, sports scores, entertainment, math homework,
personal relationships, medical advice, non-career programming help
"""


def detect_intent(user_message: str, has_resume: bool, has_jd: bool,
                  has_draft: bool, history: list, client) -> str:
    """
    has_draft = True if bot generated a resume draft in this session
    """
    ctx = (f"User has uploaded/stored resume: {has_resume}. "
           f"User has uploaded/stored JD: {has_jd}. "
           f"Bot has generated a resume draft in this conversation: {has_draft}.")
    last_msgs = ""
    if history:
        for m in history[-6:]:
            if m.get("role") in ("user", "assistant"):
                last_msgs += f"{m['role']}: {m['content'][:150]}\n"

    try:
        resp = client.chat.completions.create(
            model=MODELS["router"],
            messages=[
                {"role": "system", "content": SYSTEM},
                {"role": "user", "content":
                    f"Context: {ctx}\nRecent history:\n{last_msgs}\n"
                    f"Current user message: {user_message}"}
            ],
            temperature=0,
            max_tokens=20,
        )
        label = resp.choices[0].message.content.strip().upper()
        valid = {
            "ATS_SCORE", "OPTIMIZE", "SCORE_ADVISOR", "ROLE_CONVERT",
            "SKILL_ADD", "FRESHER_BUILD", "RESUME_EDIT", "PROJECT_EXPAND",
            "INTERVIEW_PREP", "COMPANY_INTEL", "COMPANY_INFO",
            "JD_ANALYSIS", "CAREER_ADVICE", "ATS_MODE_SWITCH",
            "DIFF_SUMMARY", "GENERAL_CHAT", "OUT_OF_SCOPE"
        }
        return label if label in valid else "GENERAL_CHAT"
    except Exception:
        return "GENERAL_CHAT"
