#!/usr/bin/env python3
"""Promote an existing user to gym admin.

Usage (locally, with DATABASE_URL set to the Neon connection string):
    python scripts/promote_admin.py someone@example.com
"""
import os
import sys

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

from app.db.session import SessionLocal  # noqa: E402
from app.models.models import User  # noqa: E402

if len(sys.argv) != 2:
    sys.exit("Usage: python scripts/promote_admin.py <email>")

db = SessionLocal()
user = db.query(User).filter(User.email == sys.argv[1].lower()).first()
if not user:
    sys.exit(f"No user with email {sys.argv[1]}")
user.role = "admin"
db.commit()
print(f"{user.email} is now an admin of gym {user.gym_id}")
