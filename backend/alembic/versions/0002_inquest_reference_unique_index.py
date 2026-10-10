"""Inquest reference unique index (Defect A)

Adds unique index for (station_id, inquest_ref_no) to prevent
concurrent duplicate reference allocations in Form 145 inquest records.

Revision ID: 0002_inquest_reference_unique_index
Revises: 0001_initial_baseline
Create Date: 2026-10-09 13:00:00.000000

"""
from typing import Sequence, Union
from alembic import op
import sqlalchemy as sa

# revision identifiers, used by Alembic.
revision: str = '0002_inquest_reference_unique_index'
down_revision: Union[str, None] = '0001_initial_baseline'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # Additive unique index scoped to station tenancy for non-null inquest reference numbers
    op.execute("CREATE INDEX IF NOT EXISTS ix_inquests_inquest_ref_no ON inquests(inquest_ref_no);")
    op.execute("""
        CREATE UNIQUE INDEX IF NOT EXISTS uq_inquests_station_ref
        ON inquests(station_id, inquest_ref_no)
        WHERE inquest_ref_no IS NOT NULL AND inquest_ref_no != '';
    """)


def downgrade() -> None:
    # Safe downgrade: removes unique index without dropping tables or police records
    op.execute("DROP INDEX IF EXISTS uq_inquests_station_ref;")
