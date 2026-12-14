"""onboarding_completed integer -> boolean

Revision ID: 20261212_000014
Revises: 20260324_000013
Create Date: 2026-12-12
"""
from alembic import op
import sqlalchemy as sa

revision = "20261212_000014"
down_revision = "20260324_000013"
branch_labels = None
depends_on = None


def upgrade() -> None:
    if op.get_bind().dialect.name != "postgresql":
        return  # SQLite stores booleans as 0/1 already
    op.alter_column("user", "onboarding_completed", server_default=None)
    op.alter_column(
        "user",
        "onboarding_completed",
        existing_type=sa.Integer(),
        type_=sa.Boolean(),
        postgresql_using="onboarding_completed <> 0",
        existing_nullable=False,
    )
    op.alter_column("user", "onboarding_completed", server_default=sa.false())


def downgrade() -> None:
    if op.get_bind().dialect.name != "postgresql":
        return
    op.alter_column("user", "onboarding_completed", server_default=None)
    op.alter_column(
        "user",
        "onboarding_completed",
        existing_type=sa.Boolean(),
        type_=sa.Integer(),
        postgresql_using="CASE WHEN onboarding_completed THEN 1 ELSE 0 END",
        existing_nullable=False,
    )
    op.alter_column("user", "onboarding_completed", server_default="0")
