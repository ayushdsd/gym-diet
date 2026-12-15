"""Launch design: profile settings, festival mode, water/notes, weight log, fist bumps, gym coach tip

Revision ID: 20261215_000017
Revises: 20261214_000016
Create Date: 2026-12-15
"""
import sqlalchemy as sa
from alembic import op

revision = "20261215_000017"
down_revision = "20261214_000016"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("user", sa.Column("display_name", sa.String(length=40), nullable=True))
    op.add_column("user", sa.Column("food_style", sa.String(length=10), nullable=True))
    op.add_column("user", sa.Column("meal_times", sa.JSON(), nullable=True))
    op.add_column("user", sa.Column("track_weight", sa.Boolean(), nullable=False, server_default=sa.false()))
    op.add_column("user", sa.Column("festival_until", sa.Date(), nullable=True))
    op.add_column("user", sa.Column("board_opt_out", sa.Boolean(), nullable=False, server_default=sa.false()))
    op.add_column("gym", sa.Column("coach_name", sa.String(length=60), nullable=True))
    op.add_column("gym", sa.Column("coach_tip", sa.Text(), nullable=True))
    op.add_column("streak_history", sa.Column("paused", sa.Boolean(), nullable=False, server_default=sa.false()))

    op.create_table(
        "daily_checkin",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("user_id", sa.Integer(), sa.ForeignKey("user.id", ondelete="CASCADE"), nullable=False),
        sa.Column("date", sa.Date(), nullable=False),
        sa.Column("water_glasses", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("energy", sa.Integer(), nullable=True),
        sa.Column("note", sa.String(length=120), nullable=True),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.UniqueConstraint("user_id", "date", name="uq_checkin_user_date"),
    )
    op.create_index("ix_daily_checkin_user_id", "daily_checkin", ["user_id"])

    op.create_table(
        "weight_log",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("user_id", sa.Integer(), sa.ForeignKey("user.id", ondelete="CASCADE"), nullable=False),
        sa.Column("date", sa.Date(), nullable=False),
        sa.Column("kg", sa.Float(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.UniqueConstraint("user_id", "date", name="uq_weight_user_date"),
    )
    op.create_index("ix_weight_log_user_id", "weight_log", ["user_id"])

    op.create_table(
        "fist_bump",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("from_user_id", sa.Integer(), sa.ForeignKey("user.id", ondelete="CASCADE"), nullable=False),
        sa.Column("to_user_id", sa.Integer(), sa.ForeignKey("user.id", ondelete="CASCADE"), nullable=False),
        sa.Column("week", sa.String(length=10), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.UniqueConstraint("from_user_id", "to_user_id", "week", name="uq_fist_bump"),
    )
    op.create_index("ix_fist_bump_from_user_id", "fist_bump", ["from_user_id"])
    op.create_index("ix_fist_bump_to_user_id", "fist_bump", ["to_user_id"])
    op.create_index("ix_fist_bump_week", "fist_bump", ["week"])

    # Badges shown in the Trophy room
    op.execute(
        """
        INSERT INTO badge (name, description, tier, icon, unlock_condition) VALUES
        ('Photo Finish', 'First meal logged by photo', 'bronze', '📸', 'photo_meals >= 1'),
        ('Say It', 'First meal logged by voice', 'bronze', '🎙️', 'voice_meals >= 1'),
        ('Protein 30', '30 days on protein', 'gold', '🥩', 'daily_goals >= 30'),
        ('Desi Protein', '10 protein days on veg food', 'silver', '🌿', 'veg_protein_days >= 10'),
        ('Iron Week', 'Top of your gym board for a week', 'gold', '🏋️', 'board_rank_1_week')
        """
    )


def downgrade() -> None:
    op.execute("DELETE FROM badge WHERE name IN ('Photo Finish', 'Say It', 'Protein 30', 'Desi Protein', 'Iron Week')")
    op.drop_table("fist_bump")
    op.drop_table("weight_log")
    op.drop_table("daily_checkin")
    op.drop_column("streak_history", "paused")
    op.drop_column("gym", "coach_tip")
    op.drop_column("gym", "coach_name")
    for col in ("board_opt_out", "festival_until", "track_weight", "meal_times", "food_style", "display_name"):
        op.drop_column("user", col)
