"""Each person's repository token, encrypted. See publishing/secrets.py.

This service's own chain, beside legal-ml-core's and fair-publishing's.
"""
import sqlalchemy as sa
from alembic import op

revision = "lb_0001_publishing_secrets"
down_revision = None
branch_labels = ("legal_blocks_ml",)
depends_on = None


def upgrade():
    op.create_table(
        "publishing_secrets",
        sa.Column("owner_id", sa.String(length=255), nullable=False),
        sa.Column("name", sa.String(length=100), nullable=False),
        sa.Column("ciphertext", sa.Text(), nullable=False),
        sa.Column("updated_at", sa.DateTime(), nullable=False),
        sa.PrimaryKeyConstraint("owner_id", "name"),
    )


def downgrade():
    op.drop_table("publishing_secrets")
