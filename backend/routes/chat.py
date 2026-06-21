"""
UNIFIX - Menu-driven AI Chat Routes
Provides issue-aware responses for students/faculty and a FAQ assistant.
"""

from collections import Counter
from flask import Blueprint, jsonify, request
from models import Issues
from utils.auth import login_required, get_current_user


chat_bp = Blueprint("chat", __name__)


FAQ_ITEMS = [
    {
        "id": "faq_raise_issue",
        "question": "How do I raise a new issue?",
        "answer": "Go to + Report Issue, fill in title/description, and submit. The system auto-assigns priority and department suggestions.",
        "keywords": ["raise issue", "submit issue", "report issue", "new complaint"],
    },
    {
        "id": "faq_edit_issue",
        "question": "Can I edit or delete my issue after submission?",
        "answer": "You can delete your own issue only while it is Pending. Once the issue moves beyond Pending, deletion is blocked.",
        "keywords": ["edit issue", "delete issue", "change complaint", "remove issue"],
    },
    {
        "id": "faq_priority",
        "question": "What do issue priorities mean?",
        "answer": "High means urgent/safety impact, Medium means service disruption, and Low means minor or cosmetic concerns.",
        "keywords": ["priority", "high medium low", "sla", "meaning of priority"],
    },
    {
        "id": "faq_visibility",
        "question": "What is the difference between public and private issue visibility?",
        "answer": "Private issues are visible only to you and admins handling them. Public issues are visible to other users as well.",
        "keywords": ["public private", "visibility", "private issue", "public issue"],
    },
    {
        "id": "faq_approval",
        "question": "Why am I unable to login right after registration?",
        "answer": "New student/faculty accounts require admin approval before login access is granted.",
        "keywords": ["unable to login", "not able to login", "approval", "account not approved"],
    },
    {
        "id": "faq_notifications",
        "question": "How do notifications work in UNIFIX?",
        "answer": "You receive in-app notifications for key updates such as issue submission, status changes, and admin actions.",
        "keywords": ["notifications", "alerts", "updates", "notification bell"],
    },
    {
        "id": "faq_lostfound",
        "question": "Can I use chat for Lost & Found items?",
        "answer": "This chat currently focuses on issue tracking and platform FAQs. Use Lost & Found page to post, track, and resolve lost/found items.",
        "keywords": ["lost and found", "lost item", "found item", "lostfound"],
    },
    {
        "id": "faq_change_password",
        "question": "How can I change my password?",
        "answer": "Use the account settings/password flow in the app and provide your current password to set a new strong password.",
        "keywords": ["change password", "reset password", "update password"],
    },
    {
        "id": "faq_processing_time",
        "question": "How long does issue resolution usually take?",
        "answer": "Resolution time depends on priority and department SLA. High priority issues are handled faster than Medium and Low.",
        "keywords": ["how long", "resolution time", "sla", "when resolved", "turnaround"],
    },
]


MENU_QUESTIONS = [
    {"id": "last_issue_status", "question": "What is the status of my last issue?", "category": "issues"},
    {"id": "issue_count", "question": "How many issues have I uploaded?", "category": "issues"},
    {"id": "all_issues_status", "question": "Show status of all my issues", "category": "issues"},
    {"id": "open_issues", "question": "How many of my issues are still open?", "category": "issues"},
    {"id": "resolved_issues", "question": "How many of my issues are resolved/closed?", "category": "issues"},
    {"id": "last_3_issues", "question": "Show my latest 3 issues", "category": "issues"},
    {"id": "top_department", "question": "Which department gets most of my issues?", "category": "issues"},
]


def _all_menu_items():
    faq_menu = [{"id": f["id"], "question": f["question"], "category": "faq"} for f in FAQ_ITEMS]
    return MENU_QUESTIONS + faq_menu


def _normalize(text: str) -> str:
    return " ".join((text or "").strip().lower().split())


def _status_summary(issues):
    counts = Counter((i.get("status") or "Unknown") for i in issues)
    return {
        "Pending": counts.get("Pending", 0),
        "In Progress": counts.get("In Progress", 0),
        "Resolved": counts.get("Resolved", 0),
        "Closed": counts.get("Closed", 0),
    }


def _issue_line(issue):
    issue_id = (issue.get("id") or "")[:8]
    title = issue.get("title") or "Untitled"
    status = issue.get("status") or "Unknown"
    prio = issue.get("priority") or "Unknown"
    created = (issue.get("created_at") or "")[:10]
    return f"#{issue_id} | {title} | {status} | {prio} | {created}"


def _faq_by_id(item_id):
    return next((f for f in FAQ_ITEMS if f["id"] == item_id), None)


def _detect_intent(question: str):
    q = _normalize(question)
    if not q:
        return "help", None

    if q in {"hi", "hello", "hey", "hii", "yo", "good morning", "good afternoon", "good evening"}:
        return "greeting", None
    if any(k in q for k in ["thank you", "thanks", "thx"]):
        return "gratitude", None

    for faq in FAQ_ITEMS:
        if any(k in q for k in faq["keywords"]):
            return "faq", faq

    if any(k in q for k in ["last issue", "latest issue", "recent issue"]):
        return "last_issue_status", None
    if any(k in q for k in ["how many issues", "number of issues", "issues i have uploaded", "total issues"]):
        return "issue_count", None
    if any(k in q for k in ["status of all", "all my issues", "list my issues", "show all issues"]):
        return "all_issues_status", None
    if any(k in q for k in ["open issues", "still open", "pending issues", "in progress issues", "not resolved"]):
        return "open_issues", None
    if any(k in q for k in ["resolved issues", "closed issues", "completed issues"]):
        return "resolved_issues", None
    if any(k in q for k in ["latest 3", "last 3", "recent 3", "latest issues"]):
        return "last_3_issues", None
    if any(k in q for k in ["which department", "most of my issues", "top department", "department has most"]):
        return "top_department", None

    if any(k in q for k in ["help", "what can you do", "how can you help", "options", "menu"]):
        return "help", None

    return "help", None


def _answer_for_intent(intent: str, issues, faq_item=None):
    if intent == "greeting":
        return (
            "Hi. I can help with your issue tracking and quick FAQs. You can ask things like:\n"
            "1) What is the status of my last issue?\n"
            "2) How many issues have I uploaded?\n"
            "3) Show status of all my issues",
            {"kind": "greeting"},
        )

    if intent == "gratitude":
        return "You are welcome. Ask anytime if you want a status summary of your issues.", {"kind": "gratitude"}

    if intent == "faq" and faq_item:
        return faq_item["answer"], {"faq_id": faq_item["id"]}

    total = len(issues)
    summary = _status_summary(issues)
    open_count = summary["Pending"] + summary["In Progress"]
    resolved_count = summary["Resolved"] + summary["Closed"]

    if intent == "last_issue_status":
        if total == 0:
            return "You have not uploaded any issues yet.", {"total": 0}
        last_issue = issues[0]
        line = _issue_line(last_issue)
        return f"Your latest issue status is: {last_issue.get('status', 'Unknown')}\n\n{line}", {"last_issue": last_issue}

    if intent == "issue_count":
        return f"You have uploaded {total} issues in total.", {"total": total}

    if intent == "all_issues_status":
        if total == 0:
            return "You have not uploaded any issues yet.", {"total": 0, "status_summary": summary}
        lines = [_issue_line(i) for i in issues[:15]]
        more = "" if total <= 15 else f"\n\nShowing latest 15 of {total} issues."
        text = (
            "Here is the status of your issues:\n"
            f"Pending: {summary['Pending']}, In Progress: {summary['In Progress']}, "
            f"Resolved: {summary['Resolved']}, Closed: {summary['Closed']}\n\n"
            + "\n".join(lines)
            + more
        )
        return text, {"total": total, "status_summary": summary, "issues": issues[:15]}

    if intent == "open_issues":
        return (
            f"You currently have {open_count} open issues (Pending: {summary['Pending']}, In Progress: {summary['In Progress']}).",
            {"open": open_count, "status_summary": summary},
        )

    if intent == "resolved_issues":
        return (
            f"You have {resolved_count} resolved/closed issues (Resolved: {summary['Resolved']}, Closed: {summary['Closed']}).",
            {"resolved": resolved_count, "status_summary": summary},
        )

    if intent == "last_3_issues":
        if total == 0:
            return "You have not uploaded any issues yet.", {"total": 0}
        latest = issues[:3]
        lines = [_issue_line(i) for i in latest]
        return "Your latest issues are:\n\n" + "\n".join(lines), {"issues": latest, "total": total}

    if intent == "top_department":
        if total == 0:
            return "You have not uploaded any issues yet.", {"total": 0}
        c = Counter((i.get("department_name") or "Unassigned") for i in issues)
        dept, cnt = c.most_common(1)[0]
        return f"Most of your issues are in: {dept} ({cnt} issues).", {"department": dept, "count": cnt}

    hint = (
        "I did not fully understand that yet. Try one of these:\n"
        "1) What is the status of my last issue?\n"
        "2) How many issues have I uploaded?\n"
        "3) Show status of all my issues\n"
        "4) How many of my issues are still open?"
    )
    return hint, {"status_summary": summary, "total": total}


@chat_bp.route("/menu", methods=["GET"])
@login_required
def menu():
    return jsonify({
        "welcome": "Ask about your issues or choose a quick question.",
        "menu": _all_menu_items(),
    }), 200


@chat_bp.route("/ask", methods=["POST"])
@login_required
def ask():
    payload = get_current_user()
    data = request.get_json(silent=True) or {}
    template_id = (data.get("template_id") or "").strip()
    question = (data.get("question") or "").strip()

    issues = Issues().find_by_user(payload["sub"], {})

    faq_item = _faq_by_id(template_id) if template_id else None
    if faq_item:
        intent = "faq"
    elif template_id:
        intent = template_id
    else:
        intent, faq_item = _detect_intent(question)

    answer, meta = _answer_for_intent(intent, issues, faq_item=faq_item)
    return jsonify({
        "answer": answer,
        "intent": intent,
        "meta": meta,
    }), 200
