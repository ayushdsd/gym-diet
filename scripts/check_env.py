#!/usr/bin/env python3
"""Pre-start check run on Render before migrations. Fails fast with a clear message."""
import os
import sys

problems = []
db_url = os.getenv("DATABASE_URL", "")
if not db_url:
    problems.append("DATABASE_URL is not set. Paste your Neon connection string into the service's Environment tab.")
elif "localhost" in db_url or "127.0.0.1" in db_url:
    problems.append("DATABASE_URL points at localhost; use your Neon connection string.")
elif not db_url.strip().strip('"').strip("'").startswith(("postgres://", "postgresql://", "postgresql+")):
    problems.append("DATABASE_URL should start with postgresql:// (copy the whole Neon connection string, without 'psql').")

secret = os.getenv("JWT_SECRET") or os.getenv("SECRET_KEY") or ""
if secret in ("", "change-this-secret") or len(secret) < 32:
    problems.append("JWT_SECRET must be set to a random string of at least 32 characters.")

if not os.getenv("OPENAI_API_KEY"):
    print("[check_env] Warning: OPENAI_API_KEY is not set; the AI coach will return errors.")

if problems:
    for p in problems:
        print(f"[check_env] ERROR: {p}")
    sys.exit(1)
print("[check_env] Environment looks good.")
