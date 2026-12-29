"""Profile photos

Revision ID: 20261229_000020
Revises: 20261219_000019
Create Date: 2026-12-29
"""
import sqlalchemy as sa
from alembic import op

revision = "20261229_000020"
down_revision = "20261219_000019"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("user", sa.Column("avatar_key", sa.String(length=40), nullable=True))
    op.create_table(
        "user_avatar",
        sa.Column("user_id", sa.Integer(), sa.ForeignKey("user.id", ondelete="CASCADE"), primary_key=True),
        sa.Column("key", sa.String(length=40), nullable=False),
        sa.Column("data", sa.LargeBinary(), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
    )
    op.create_index("ix_user_avatar_key", "user_avatar", ["key"], unique=True)


def downgrade() -> None:
    op.drop_index("ix_user_avatar_key", table_name="user_avatar")
    op.drop_table("user_avatar")
    op.drop_column("user", "avatar_key")
