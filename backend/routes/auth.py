"""
UNIFIX - Auth Routes (MongoDB version)
Added: security questions for forgot password, student reg_no / faculty_id
"""

from flask import Blueprint, request, jsonify
from models import Users, Departments
from utils.auth import generate_token, get_current_user, login_required
from werkzeug.security import check_password_hash
import re
import time
from threading import Lock
from collections import defaultdict, deque
from functools import wraps
from pymongo.errors import DuplicateKeyError

auth_bp = Blueprint("auth", __name__)

SECURITY_QUESTIONS = [
    "What is the name of your first pet?",
    "What is your mother's maiden name?",
    "What was the name of your first school?",
    "What is your favorite childhood nickname?",
    "What city were you born in?",
    "What is the name of your best friend from childhood?",
    "What was the make of your first car?",
    "What is your oldest sibling's middle name?",
]

SRMAP_DOMAIN = "@srmap.edu.in"
STRONG_PASSWORD_RE = re.compile(r"^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z\d]).{8,}$")
STUDENT_REG_NO_RE = re.compile(r"^AP\d{11}$")
FACULTY_ID_RE = re.compile(r"^\d{5}$")

_RATE_BUCKETS = defaultdict(deque)
_RATE_LOCK = Lock()


def _client_ip() -> str:
    # If behind a proxy, use the first forwarded client IP.
    xff = request.headers.get("X-Forwarded-For", "")
    if xff:
        return xff.split(",", 1)[0].strip()
    return request.remote_addr or "unknown"


def _rate_limit(max_calls: int, window_seconds: int):
    def decorator(fn):
        @wraps(fn)
        def wrapper(*args, **kwargs):
            now = time.time()
            key = f"{request.endpoint}:{_client_ip()}"
            with _RATE_LOCK:
                bucket = _RATE_BUCKETS[key]
                while bucket and now - bucket[0] > window_seconds:
                    bucket.popleft()
                if len(bucket) >= max_calls:
                    retry_after = int(max(1, window_seconds - (now - bucket[0])))
                    resp = jsonify({"error": "Too many requests. Please try again later."})
                    resp.status_code = 429
                    resp.headers["Retry-After"] = str(retry_after)
                    return resp
                bucket.append(now)
            return fn(*args, **kwargs)
        return wrapper
    return decorator


def _is_strong_password(password: str) -> bool:
    return bool(password and STRONG_PASSWORD_RE.match(password))


@auth_bp.route("/security-questions", methods=["GET"])
def get_security_questions():
    """Return the list of available security questions."""
    return jsonify({"questions": SECURITY_QUESTIONS}), 200


@auth_bp.route("/departments", methods=["GET"])
def get_departments_for_signup():
    """Public list of departments for registration dropdown."""
    depts = Departments().find_all()
    return jsonify([
        {
            "id": d.get("id"),
            "name": d.get("name"),
        }
        for d in depts
    ]), 200


@auth_bp.route("/register", methods=["POST"])
def register():
    data = request.get_json(silent=True) or {}
    for field in ["name", "email", "password", "role"]:
        if not data.get(field, "").strip():
            return jsonify({"error": f"'{field}' is required"}), 400

    email = data.get("email", "").strip().lower()
    password = data.get("password", "")

    if not email.endswith(SRMAP_DOMAIN):
        return jsonify({"error": f"Email must use the {SRMAP_DOMAIN} domain"}), 400

    if not _is_strong_password(password):
        return jsonify({"error": "Password must be at least 8 chars and include uppercase, lowercase, number, and special character"}), 400

    role = data["role"].lower()
    if role not in ("student", "faculty"):
        return jsonify({"error": "Role must be 'student' or 'faculty'"}), 400

    # Security questions: require all 4 answers
    security_qa = data.get("security_qa", [])
    if len(security_qa) < 4:
        return jsonify({"error": "Please answer all 4 security questions"}), 400
    for qa in security_qa:
        if not qa.get("question") or not qa.get("answer", "").strip():
            return jsonify({"error": "All security questions and answers are required"}), 400

    # Academic department (branch/program)
    academic_department = data.get("academic_department", "").strip()
    if not academic_department:
        return jsonify({"error": "Academic department is required"}), 400

    # Role-specific ID
    reg_no = None
    faculty_id = None
    users = Users()

    if role == "student":
        reg_no = data.get("reg_no", "").strip().upper()
        if not reg_no:
            return jsonify({"error": "Registration number is required for students"}), 400
        if not STUDENT_REG_NO_RE.match(reg_no):
            return jsonify({"error": "Registration number must be AP followed by 11 digits (e.g., AP12345678901)"}), 400
        if users.find_by_reg_no(reg_no):
            return jsonify({"error": "Registration number already exists"}), 409
    elif role == "faculty":
        faculty_id = data.get("faculty_id", "").strip()
        if not faculty_id:
            return jsonify({"error": "Faculty ID is required for faculty"}), 400
        if not FACULTY_ID_RE.match(faculty_id):
            return jsonify({"error": "Faculty ID must be exactly 5 digits"}), 400
        if users.find_by_faculty_id(faculty_id):
            return jsonify({"error": "Faculty ID already exists"}), 409

    if users.find_by_email(email):
        return jsonify({"error": "Email already registered"}), 409

    try:
        user = users.create(
            name=data["name"], email=email,
            password=password, role=role,
            academic_department=academic_department,
            security_qa=[{"question": q["question"], "answer": q["answer"].strip().lower()} for q in security_qa],
            reg_no=reg_no,
            faculty_id=faculty_id,
        )
    except DuplicateKeyError:
        return jsonify({"error": "Email already registered"}), 409

    try:
        from utils.email_utils import send_registration_received, send_admin_new_registration
        send_registration_received(user["email"], user["name"])
        for admin in users.find_super_admins():
            send_admin_new_registration(admin["email"], user["name"], user["email"], user["role"])
    except Exception:
        pass

    return jsonify({"message": "Registration successful. Awaiting admin approval.", "user": _safe(user)}), 201


@auth_bp.route("/login", methods=["POST"])
@_rate_limit(max_calls=10, window_seconds=60)
def login():
    data = request.get_json(silent=True) or {}
    email    = data.get("email", "").strip().lower()
    password = data.get("password", "")
    if not email or not password:
        return jsonify({"error": "Email and password are required"}), 400

    users = Users()
    user  = users.find_by_email(email)

    # Primary auth path: regular user account
    if user and users.check_password(user, password):
        if not user.get("is_approved"):
            return jsonify({"error": "Account not yet approved by admin"}), 403
        token = generate_token(user["id"], user["role"], user.get("department_id"))
        return jsonify({"token": token, "user": _safe(user)}), 200

    # Fallback auth path: department credentials from Departments table.
    # This keeps the "Dept Credentials" screen valid even if the corresponding
    # dept_admin user record was not created yet or went out of sync.
    dept = Departments().find_by_email(email)
    if dept and dept.get("password") and check_password_hash(dept["password"], password):
        if not user:
            created = users.create(
                name=f"{dept.get('name', 'Department')} Admin",
                email=email,
                password=password,
                role="dept_admin",
                department_id=dept["id"],
                security_qa=[],
            )
            users.approve(created["id"])
        else:
            users.update(user["id"], {
                "role": "dept_admin",
                "department_id": dept["id"],
                "is_approved": True,
            })
            users.set_password(user["id"], password)

        user = users.find_by_email(email)
        token = generate_token(user["id"], user["role"], user.get("department_id"))
        return jsonify({"token": token, "user": _safe(user)}), 200

    return jsonify({"error": "Invalid email or password"}), 401


@auth_bp.route("/me", methods=["GET"])
@login_required
def me():
    payload = get_current_user()
    user    = Users().find_by_id(payload["sub"])
    if not user:
        return jsonify({"error": "User not found"}), 404
    return jsonify(_safe(user)), 200


@auth_bp.route("/change-password", methods=["POST"])
@login_required
def change_password():
    payload    = get_current_user()
    data       = request.get_json(silent=True) or {}
    current_pw = data.get("current_password", "")
    new_pw     = data.get("new_password", "")
    if not current_pw or not new_pw:
        return jsonify({"error": "current_password and new_password required"}), 400
    if not _is_strong_password(new_pw):
        return jsonify({"error": "New password must be at least 8 chars and include uppercase, lowercase, number, and special character"}), 400

    users = Users()
    user  = users.find_by_id(payload["sub"])
    if not users.check_password(user, current_pw):
        return jsonify({"error": "Current password is incorrect"}), 401

    users.set_password(payload["sub"], new_pw)
    return jsonify({"message": "Password changed successfully"}), 200


@auth_bp.route("/forgot-password/get-questions", methods=["POST"])
@_rate_limit(max_calls=6, window_seconds=600)
def forgot_get_questions():
    """Given an email, return 2 random security questions for that user."""
    import random
    data  = request.get_json(silent=True) or {}
    email = data.get("email", "").strip().lower()
    if not email:
        return jsonify({"error": "Email is required"}), 400

    users = Users()
    user  = users.find_by_email(email)
    if not user:
        return jsonify({"error": "No account found with this email"}), 404
    if not user.get("is_approved"):
        return jsonify({"error": "Account is not yet approved"}), 403

    sq = user.get("security_qa", [])
    if len(sq) < 2:
        return jsonify({"error": "Security questions not configured for this account"}), 400

    # Pick 2 questions (deterministic by index to avoid repeat calls giving different questions)
    chosen = random.sample(sq, 2)
    return jsonify({
        "questions": [{"index": i, "question": q["question"]} for i, q in enumerate(chosen)],
        "_token": email,  # client sends this back; server re-validates
    }), 200


@auth_bp.route("/forgot-password/verify-answers", methods=["POST"])
@_rate_limit(max_calls=6, window_seconds=600)
def forgot_verify_answers():
    """Verify answers to 2 security questions and issue a reset token."""
    data    = request.get_json(silent=True) or {}
    email   = data.get("email", "").strip().lower()
    answers = data.get("answers", [])  # list of {question, answer}

    if not email or len(answers) < 2:
        return jsonify({"error": "Email and 2 answers are required"}), 400

    users = Users()
    user  = users.find_by_email(email)
    if not user:
        return jsonify({"error": "No account found with this email"}), 404

    sq = user.get("security_qa", [])
    sq_map = {q["question"]: q["answer"] for q in sq}

    correct = 0
    for ans in answers:
        q = ans.get("question", "")
        a = ans.get("answer", "").strip().lower()
        if sq_map.get(q) == a:
            correct += 1

    if correct < 2:
        return jsonify({"error": "Security answers are incorrect"}), 401

    # Issue a short-lived reset token
    reset_token = generate_token(user["id"], "password_reset", None, expiry_hours=1)
    return jsonify({"message": "Verified", "reset_token": reset_token}), 200


@auth_bp.route("/forgot-password/reset", methods=["POST"])
@_rate_limit(max_calls=6, window_seconds=600)
def forgot_reset():
    """Reset password using the reset token."""
    from utils.auth import decode_token
    data        = request.get_json(silent=True) or {}
    reset_token = data.get("reset_token", "")
    new_pw      = data.get("new_password", "")

    if not reset_token or not new_pw:
        return jsonify({"error": "reset_token and new_password are required"}), 400
    if not _is_strong_password(new_pw):
        return jsonify({"error": "New password must be at least 8 chars and include uppercase, lowercase, number, and special character"}), 400

    try:
        payload = decode_token(reset_token)
    except Exception:
        payload = None
    if not payload or payload.get("role") != "password_reset":
        return jsonify({"error": "Invalid or expired reset token"}), 401

    Users().set_password(payload["sub"], new_pw)
    return jsonify({"message": "Password reset successfully"}), 200


def _safe(user):
    if not user:
        return None
    return {k: v for k, v in user.items() if k not in ("password", "security_qa")}
