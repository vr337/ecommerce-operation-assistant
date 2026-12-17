"""support model settings per workspace target provider

Revision ID: d8a4b0a1ea18
Revises: 004293e21032
Create Date: 2026-12-16 15:14:07.694134

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = 'd8a4b0a1ea18'
down_revision: Union[str, Sequence[str], None] = '004293e21032'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    op.execute(
        """
        DELETE m FROM model_provider_settings m
        JOIN (
            SELECT target, MIN(id) AS keep_id
            FROM model_provider_settings
            GROUP BY target
        ) keep ON keep.target = m.target
        WHERE m.id <> keep.keep_id
        """
    )
    bind = op.get_bind()
    inspector = sa.inspect(bind)
    target_indexes = [
        index["name"]
        for index in inspector.get_indexes("model_provider_settings")
        if index["column_names"] == ["target"] and index["unique"]
    ]
    for index_name in target_indexes:
        op.drop_index(index_name, table_name="model_provider_settings")
    op.add_column(
        "model_provider_settings",
        sa.Column("settings_json", sa.JSON(), nullable=True),
    )
    op.execute("UPDATE model_provider_settings SET settings_json = '{}'")
    op.alter_column(
        "model_provider_settings",
        "settings_json",
        existing_type=sa.JSON(),
        nullable=False,
    )
    op.execute(
        "UPDATE model_provider_settings SET provider = 'openai' "
        "WHERE provider IS NULL OR provider = ''"
    )
    op.alter_column(
        "model_provider_settings",
        "provider",
        existing_type=sa.String(length=50),
        nullable=False,
    )
    op.execute("UPDATE model_provider_settings SET workspace_id = 1 WHERE workspace_id IS NULL")
    op.alter_column(
        "model_provider_settings",
        "workspace_id",
        existing_type=sa.INTEGER(),
        nullable=False,
    )
    op.create_foreign_key(
        op.f("fk_model_provider_settings_workspace_id_workspaces"),
        "model_provider_settings",
        "workspaces",
        ["workspace_id"],
        ["id"],
    )
    op.create_index(
        op.f("ix_model_provider_settings_workspace_id"),
        "model_provider_settings",
        ["workspace_id"],
        unique=False,
    )
    op.create_unique_constraint(
        "uq_model_provider_workspace_target_provider",
        "model_provider_settings",
        ["workspace_id", "target", "provider"],
    )


def downgrade() -> None:
    """Downgrade schema."""
    op.drop_constraint(
        "uq_model_provider_workspace_target_provider",
        "model_provider_settings",
        type_="unique",
    )
    op.drop_index(
        op.f("ix_model_provider_settings_workspace_id"),
        table_name="model_provider_settings",
    )
    op.drop_constraint(
        op.f("fk_model_provider_settings_workspace_id_workspaces"),
        "model_provider_settings",
        type_="foreignkey",
    )
    op.alter_column(
        "model_provider_settings",
        "workspace_id",
        existing_type=sa.INTEGER(),
        nullable=True,
    )
    op.alter_column(
        "model_provider_settings",
        "provider",
        existing_type=sa.String(length=50),
        nullable=True,
    )
    op.drop_column("model_provider_settings", "settings_json")
    op.create_index(
        op.f("ix_model_provider_settings_target"),
        "model_provider_settings",
        ["target"],
        unique=True,
    )
