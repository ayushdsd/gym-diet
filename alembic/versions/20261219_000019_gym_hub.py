"""Gym hub: gym branding, announcements/events, memberships

Revision ID: 20261219_000019
Revises: 20261216_000018
Create Date: 2026-12-19
"""
import sqlalchemy as sa
from alembic import op

revision = "20261219_000019"
down_revision = "20261216_000018"
branch_labels = None
depends_on = None

GYM_COLS = [
    ("brand_color", sa.String(length=7)),
    ("tagline", sa.String(length=80)),
    ("logo_url", sa.String(length=500)),
    ("address", sa.String(length=255)),
    ("hours", sa.String(length=80)),
    ("phone", sa.String(length=20)),
    ("whatsapp", sa.String(length=20)),
    ("maps_url", sa.String(length=500)),
]


def upgrade() -> None:
    for name, type_ in GYM_COLS:
        op.add_column("gym", sa.Column(name, type_, nullable=True))

    op.create_table(
        "gym_post",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("gym_id", sa.Integer(), sa.ForeignKey("gym.id", ondelete="CASCADE"), nullable=False),
        sa.Column("kind", sa.String(length=12), nullable=False),
        sa.Column("title", sa.String(length=80), nullable=False),
        sa.Column("body", sa.Text(), nullable=True),
        sa.Column("tag", sa.String(length=20), nullable=True),
        sa.Column("pinned", sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.Column("starts_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("place", sa.String(length=80), nullable=True),
        sa.Column("expires_on", sa.Date(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
    )
    op.create_index("ix_gym_post_gym_id", "gym_post", ["gym_id"])

    op.create_table(
        "gym_membership",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("user_id", sa.Integer(), sa.ForeignKey("user.id", ondelete="CASCADE"), nullable=False, unique=True),
        sa.Column("gym_id", sa.Integer(), sa.ForeignKey("gym.id", ondelete="CASCADE"), nullable=False),
        sa.Column("plan_name", sa.String(length=40), nullable=False),
        sa.Column("member_code", sa.String(length=20), nullable=True),
        sa.Column("started_on", sa.Date(), nullable=False),
        sa.Column("expires_on", sa.Date(), nullable=False),
        sa.Column("perks", sa.JSON(), nullable=True),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
    )
    op.create_index("ix_gym_membership_gym_id", "gym_membership", ["gym_id"])


def downgrade() -> None:
    op.drop_index("ix_gym_membership_gym_id", table_name="gym_membership")
    op.drop_table("gym_membership")
    op.drop_index("ix_gym_post_gym_id", table_name="gym_post")
    op.drop_table("gym_post")
    for name, _ in reversed(GYM_COLS):
        op.drop_column("gym", name)
