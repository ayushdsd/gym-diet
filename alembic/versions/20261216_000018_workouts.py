"""Workouts: training plan, finished workouts and their sets

Revision ID: 20261216_000018
Revises: 20261215_000017
Create Date: 2026-12-16
"""
import sqlalchemy as sa
from alembic import op

revision = "20261216_000018"
down_revision = "20261215_000017"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "workout_plan",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("user_id", sa.Integer(), sa.ForeignKey("user.id", ondelete="CASCADE"), nullable=False, unique=True),
        sa.Column("name", sa.String(length=60), nullable=False),
        sa.Column("template", sa.String(length=40), nullable=True),
        sa.Column("days", sa.JSON(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_workout_plan_id", "workout_plan", ["id"])

    op.create_table(
        "workout_session",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("user_id", sa.Integer(), sa.ForeignKey("user.id", ondelete="CASCADE"), nullable=False),
        sa.Column("gym_id", sa.Integer(), sa.ForeignKey("gym.id", ondelete="SET NULL"), nullable=True),
        sa.Column("client_id", sa.String(length=40), nullable=False),
        sa.Column("name", sa.String(length=60), nullable=False),
        sa.Column("plan_day", sa.Integer(), nullable=True),
        sa.Column("started_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("finished_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("duration_s", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("volume_kg", sa.Float(), nullable=False, server_default="0"),
        sa.Column("set_count", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("prs", sa.JSON(), nullable=True),
        sa.Column("xp_awarded", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.UniqueConstraint("user_id", "client_id", name="uq_workout_session_client"),
    )
    op.create_index("ix_workout_session_id", "workout_session", ["id"])
    op.create_index("ix_workout_session_user_id", "workout_session", ["user_id"])
    op.create_index("ix_workout_session_gym_id", "workout_session", ["gym_id"])
    op.create_index("ix_workout_session_finished_at", "workout_session", ["finished_at"])

    op.create_table(
        "workout_set",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("session_id", sa.Integer(), sa.ForeignKey("workout_session.id", ondelete="CASCADE"), nullable=False),
        sa.Column("user_id", sa.Integer(), sa.ForeignKey("user.id", ondelete="CASCADE"), nullable=False),
        sa.Column("exercise_id", sa.Integer(), nullable=False),
        sa.Column("position", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("set_no", sa.Integer(), nullable=False),
        sa.Column("kg", sa.Float(), nullable=False, server_default="0"),
        sa.Column("reps", sa.Integer(), nullable=False),
    )
    op.create_index("ix_workout_set_id", "workout_set", ["id"])
    op.create_index("ix_workout_set_session_id", "workout_set", ["session_id"])
    op.create_index("ix_workout_set_user_id", "workout_set", ["user_id"])
    op.create_index("ix_workout_set_exercise_id", "workout_set", ["exercise_id"])


def downgrade() -> None:
    op.drop_table("workout_set")
    op.drop_table("workout_session")
    op.drop_table("workout_plan")
