"""
UNIFIX - MongoDB Seed Script
Run: python seed.py
Creates indexes + inserts default departments, categories, and admin accounts.
"""

import argparse

from app import create_app
from config.database import get_db
from models import Users, Departments
from werkzeug.security import generate_password_hash


def seed(force_wipe=False):
    app = create_app()
    with app.app_context():
        db = get_db()

        print("\n Seeding UNIFIX MongoDB database...\n")

        # Clear existing data
        if not force_wipe:
            print("  Refusing destructive reset without --force-wipe")
            print("  No data was modified.")
            return

        db.users.delete_many({})
        db.departments.delete_many({})
        db.issues.delete_many({})
        db.email_logs.delete_many({})
        db.ai_logs.delete_many({})
        db.lost_found.delete_many({})
        db.notifications.delete_many({})
        print("  Cleared existing collections")

        # ── Departments (7 default, matching AI engine) ────────────
        depts_data = [
            {"name": "IT/KM",     "email": "itkm@university.edu",      "password": "ITKM@#123",      "sla_high": 12, "sla_medium": 36, "sla_low": 72},
            {"name": "CLM",       "email": "clm@university.edu",        "password": "CLM@#123",       "sla_high": 24, "sla_medium": 48, "sla_low": 72},
            {"name": "Sports",    "email": "sports@university.edu",     "password": "Sports@#123",    "sla_high": 48, "sla_medium": 72, "sla_low": 96},
            {"name": "Hostel",    "email": "hostel@university.edu",     "password": "Hostel@#123",    "sla_high": 24, "sla_medium": 48, "sla_low": 72},
            {"name": "Transport", "email": "transport@university.edu",  "password": "Transport@#123", "sla_high": 24, "sla_medium": 48, "sla_low": 72},
            {"name": "Library",   "email": "library@university.edu",    "password": "Library@#123",   "sla_high": 48, "sla_medium": 72, "sla_low": 96},
            {"name": "Mess",      "email": "mess@university.edu",       "password": "Mess@#123",      "sla_high": 12, "sla_medium": 36, "sla_low": 72},
        ]

        categories_map = {
            "IT/KM":     ["WiFi Issue", "Projector", "Computer/Laptop", "Printer", "Software Issue", "Portal Access", "Server Down", "Network Issue"],
            "CLM":       ["AC Issue", "Water Supply", "Electricity/Fan", "Lift Issue", "Building Maintenance", "Pest Control", "Plumbing", "Classroom Issue"],
            "Sports":    ["Ground Maintenance", "Sports Equipment", "Court Booking", "Gym Issue", "Swimming Pool"],
            "Hostel":    ["Room Issue", "Water in Hostel", "Pest in Hostel", "Common Area", "Security", "Laundry"],
            "Transport": ["Bus Schedule", "Bus Breakdown", "Parking Issue", "Route Change", "Driver Complaint"],
            "Library":   ["Book Unavailable", "Reading Room", "E-Resources", "Library Card", "Noise Complaint"],
            "Mess":      ["Food Quality", "Hygiene Issue", "Menu Complaint", "Timing Issue", "Canteen Issue"],
        }

        dept_model = Departments()
        created_depts = {}
        for d in depts_data:
            dept = dept_model.create(**d)
            for cat_name in categories_map.get(d["name"], []):
                dept_model.add_category(dept["id"], cat_name)
            created_depts[d["name"]] = dept
            print(f"  Department: {d['name']} ({len(categories_map.get(d['name'], []))} categories)")

        # ── Dept Admin users for each department credential ───────
        from bson import ObjectId
        for d in depts_data:
            dept_id = created_depts[d["name"]]["id"]
            db.users.insert_one({
                "name":          f"{d['name']} Admin",
                "email":         d["email"].strip().lower(),
                "password":      generate_password_hash(d["password"]),
                "role":          "dept_admin",
                "department_id": ObjectId(dept_id),
                "is_approved":   True,
                "security_qa":   [],
                "reg_no":        None,
                "faculty_id":    None,
            })

        # ── Super Admin ────────────────────────────────────────────
        db.users.insert_one({
            "name":          "Super Admin",
            "email":         "admin@university.edu",
            "password":      generate_password_hash("Admin@#123"),
            "role":          "super_admin",
            "department_id": None,
            "is_approved":   True,
            "security_qa":   [],
            "reg_no":        None,
            "faculty_id":    None,
        })
        print("  Super Admin: admin@university.edu / Admin@#123")

        # ── CLM Dept Admin ─────────────────────────────────────────
        clm_id = created_depts["CLM"]["id"]
        db.users.insert_one({
            "name":          "CLM Admin",
            "email":         "clm.admin@university.edu",
            "password":      generate_password_hash("Clm@#123"),
            "role":          "dept_admin",
            "department_id": ObjectId(clm_id),
            "is_approved":   True,
            "security_qa":   [],
            "reg_no":        None,
            "faculty_id":    None,
        })
        print("  CLM Admin: clm.admin@university.edu / Clm@#123")

        # ── Demo Student ───────────────────────────────────────────
        db.users.insert_one({
            "name":          "Demo Student",
            "email":         "student@university.edu",
            "password":      generate_password_hash("Student@#123"),
            "role":          "student",
            "department_id": None,
            "is_approved":   True,
            "security_qa":   [
                {"question": "What is the name of your first pet?",    "answer": "tommy"},
                {"question": "What is your mother's maiden name?",      "answer": "devi"},
                {"question": "What was the name of your first school?", "answer": "st. mary"},
                {"question": "What city were you born in?",             "answer": "hyderabad"},
            ],
            "reg_no":        "22CS001",
            "faculty_id":    None,
        })
        print("  Student: student@university.edu / Student@#123 (reg: 22CS001)")

        print("\nMongoDB seeded successfully!")
        print("\nDefault Login Credentials:")
        print("  Super Admin : admin@university.edu       / Admin@#123")
        print("  CLM Admin   : clm.admin@university.edu   / Clm@#123")
        print("  Student     : student@university.edu     / Student@#123\n")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="UNIFIX database seeder")
    parser.add_argument(
        "--force-wipe",
        action="store_true",
        help="Allow destructive reset of existing collections before seeding",
    )
    args = parser.parse_args()
    seed(force_wipe=args.force_wipe)
