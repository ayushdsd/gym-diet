"""Make "Consistent Logger" distinct from "Week Warrior" (both were 7-day streaks)

Revision ID: 20261212_000015
Revises: 20261212_000014
Create Date: 2026-12-12
"""
from alembic import op

revision = "20261212_000015"
down_revision = "20261212_000014"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.execute(
        "UPDATE badge SET description = 'Logged 50 meals', unlock_condition = 'meal_count >= 50' "
        "WHERE name = 'Consistent Logger'"
    )


def downgrade() -> None:
    op.execute(
        "UPDATE badge SET description = 'Logged meals 7 days in a row', unlock_condition = 'streak >= 7' "
        "WHERE name = 'Consistent Logger'"
    )
