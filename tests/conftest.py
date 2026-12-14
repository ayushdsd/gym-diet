import os

# Tests run without a real JWT secret or Postgres.
os.environ.setdefault("ENVIRONMENT", "test")
