"""
UNIFIX - Notifications Routes
LinkedIn-style activity notifications for users.
"""
from flask import Blueprint, jsonify, request
from models import Notifications
from utils.auth import login_required, get_current_user

notif_bp = Blueprint("notifications", __name__)


@notif_bp.route("/", methods=["GET"])
@login_required
def get_notifications():
    payload = get_current_user()
    limit   = int(request.args.get("limit", 30))
    notifs  = Notifications().find_by_user(payload["sub"], limit=limit)
    unread  = Notifications().count_unread(payload["sub"])
    return jsonify({"notifications": notifs, "unread_count": unread}), 200


@notif_bp.route("/unread-count", methods=["GET"])
@login_required
def unread_count():
    payload = get_current_user()
    count   = Notifications().count_unread(payload["sub"])
    return jsonify({"unread_count": count}), 200


@notif_bp.route("/<notif_id>/read", methods=["PUT"])
@login_required
def mark_read(notif_id):
    Notifications().mark_read(notif_id)
    return jsonify({"message": "Marked as read"}), 200


@notif_bp.route("/read-all", methods=["PUT"])
@login_required
def mark_all_read():
    payload = get_current_user()
    Notifications().mark_all_read(payload["sub"])
    return jsonify({"message": "All notifications marked as read"}), 200


@notif_bp.route("/clear", methods=["DELETE"])
@login_required
def clear_notifications():
    payload = get_current_user()
    Notifications().delete_all(payload["sub"])
    return jsonify({"message": "Notifications cleared"}), 200
