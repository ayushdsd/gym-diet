#!/usr/bin/env python3
"""Add a gym directly in the database.

Usage: python scripts/add_gym.py "Gym Name" "City"
(Admins can also use POST /gyms with their login token.)
"""
import os
import sys

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

from app.db.session import SessionLocal  # noqa: E402
from app.models.models import Gym  # noqa: E402

if len(sys.argv) != 3:
    sys.exit('Usage: python scripts/add_gym.py "Gym Name" "City"')

name, location = sys.argv[1].strip(), sys.argv[2].strip()
db = SessionLocal()
if db.query(Gym).filter(Gym.name == name).first():
    sys.exit(f"A gym named {name!r} already exists")
gym = Gym(name=name, location=location)
db.add(gym)
db.commit()
print(f"Added gym #{gym.id}: {name} ({location})")
