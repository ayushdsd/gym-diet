"""Meal logging upgrade: meal items, meal type, favourites, weekly free freeze, new targets

Revision ID: 20261214_000016
Revises: 20261212_000015
Create Date: 2026-12-14
"""
import sqlalchemy as sa
from alembic import op

revision = "20261214_000016"
down_revision = "20261212_000015"
branch_labels = None
depends_on = None

ACTIVITY_FACTOR = 1.45
GOAL_CALORIE_FACTOR = {"fat_loss": 0.8, "maintenance": 1.0, "muscle_gain": 1.1}
PROTEIN_G_PER_KG = {"fat_loss": 2.0, "maintenance": 1.6, "muscle_gain": 1.8}


def _targets(gender, age, height, weight, goal):
    # Same maths as app/services/nutrition.calculate_targets at this revision
    if gender == "male":
        bmr = 10 * weight + 6.25 * height - 5 * age + 5
    else:
        bmr = 10 * weight + 6.25 * height - 5 * age - 161
    calories = max(1200, round(bmr * ACTIVITY_FACTOR * GOAL_CALORIE_FACTOR.get(goal, 1.0)))
    protein = min(round(weight * PROTEIN_G_PER_KG.get(goal, 1.6)), round(calories * 0.35 / 4))
    fats = round(calories * 0.25 / 9)
    carbs = max(0, round((calories - protein * 4 - fats * 9) / 4))
    return calories, protein, carbs, fats


def upgrade() -> None:
    op.add_column("meallog", sa.Column("meal_type", sa.String(length=20), nullable=True))
    op.add_column("meallog", sa.Column("items", sa.JSON(), nullable=True))
    op.add_column("meallog", sa.Column("source", sa.String(length=20), nullable=True))
    op.add_column("meallog", sa.Column("logged_at", sa.DateTime(timezone=True), nullable=True))
    op.add_column("user", sa.Column("free_freeze_week", sa.String(length=10), nullable=True))

    op.create_table(
        "saved_meal",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("user_id", sa.Integer(), sa.ForeignKey("user.id", ondelete="CASCADE"), nullable=False),
        sa.Column("name", sa.String(length=120), nullable=False),
        sa.Column("meal_type", sa.String(length=20), nullable=True),
        sa.Column("items", sa.JSON(), nullable=True),
        sa.Column("protein", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("carbs", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("fats", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("calories", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
    )
    op.create_index("ix_saved_meal_id", "saved_meal", ["id"])
    op.create_index("ix_saved_meal_user_id", "saved_meal", ["user_id"])

    # Recalculate targets for onboarded users with the new protein-per-kg rule
    conn = op.get_bind()
    rows = conn.execute(
        sa.text(
            'SELECT id, gender, age, height, weight, goal_type FROM "user" '
            "WHERE onboarding_completed = true AND gender IS NOT NULL AND age IS NOT NULL "
            "AND height IS NOT NULL AND weight IS NOT NULL AND goal_type IS NOT NULL"
        )
    ).fetchall()
    for r in rows:
        cal, p, c, f = _targets(r.gender, r.age, r.height, r.weight, r.goal_type)
        conn.execute(
            sa.text(
                'UPDATE "user" SET target_calories=:cal, target_protein=:p, target_carbs=:c, target_fats=:f WHERE id=:id'
            ),
            {"cal": cal, "p": p, "c": c, "f": f, "id": r.id},
        )


def downgrade() -> None:
    op.drop_index("ix_saved_meal_user_id", table_name="saved_meal")
    op.drop_index("ix_saved_meal_id", table_name="saved_meal")
    op.drop_table("saved_meal")
    op.drop_column("user", "free_freeze_week")
    op.drop_column("meallog", "logged_at")
    op.drop_column("meallog", "source")
    op.drop_column("meallog", "items")
    op.drop_column("meallog", "meal_type")
