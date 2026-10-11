"""Panchanama and Witness concurrency hardening

Adds station-scoped reference indexing and concurrency protection for:
1. Panchanama Mahazar records (scoped to station_id and panchanama_ref_no)
2. Witness Statement records (scoped to station_id and witness_ref_no)

Revision ID: 0003_panchanama_witness_concurrency_hardening
Revises: 0002_inquest_reference_unique_index
Create Date: 2026-10-10 17:00:00.000000

"""
from typing import Sequence, Union
from alembic import op
import sqlalchemy as sa

# revision identifiers, used by Alembic.
revision: str = '0003_panchanama_witness_concurrency_hardening'
down_revision: Union[str, None] = '0002_inquest_reference_unique_index'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # 1. Witness Statement station-scoped unique index
    op.execute("CREATE INDEX IF NOT EXISTS ix_witness_statements_witness_ref_no ON witness_statements(witness_ref_no);")
    op.execute("""
        CREATE UNIQUE INDEX IF NOT EXISTS uq_witness_station_ref
        ON witness_statements(station_id, witness_ref_no)
        WHERE witness_ref_no IS NOT NULL AND witness_ref_no != '';
    """)

    # 2. Supporting panchanama query indexes
    op.execute("CREATE INDEX IF NOT EXISTS idx_panchanama_crime_yr ON panchanamas(crime_number, crime_year);")
    op.execute("CREATE INDEX IF NOT EXISTS idx_panchanama_station_status ON panchanamas(station_id, status);")

    # 3. Panchanama station-scoped index with historical duplicate tolerance
    bind = op.get_bind()
    try:
        dup_count = bind.execute(sa.text("""
            SELECT COUNT(*) FROM (
                SELECT station_id, panchanama_ref_no
                FROM panchanamas
                WHERE panchanama_ref_no IS NOT NULL AND panchanama_ref_no != ''
                GROUP BY station_id, panchanama_ref_no
                HAVING COUNT(*) > 1
            ) d
        """)).scalar() or 0
    except Exception:
        dup_count = 0

    if dup_count == 0:
        op.execute("""
            CREATE UNIQUE INDEX IF NOT EXISTS uq_panchanamas_station_ref
            ON panchanamas(station_id, panchanama_ref_no)
            WHERE panchanama_ref_no IS NOT NULL AND panchanama_ref_no != '';
        """)
    else:
        # In legacy environments with historical duplicate records, preserve records safely with non-unique index
        op.execute("""
            CREATE INDEX IF NOT EXISTS ix_panchanamas_station_ref
            ON panchanamas(station_id, panchanama_ref_no)
            WHERE panchanama_ref_no IS NOT NULL AND panchanama_ref_no != '';
        """)


def downgrade() -> None:
    # Safe downgrade without dropping police records
    op.execute("DROP INDEX IF EXISTS uq_panchanamas_station_ref;")
    op.execute("DROP INDEX IF EXISTS ix_panchanamas_station_ref;")
    op.execute("DROP INDEX IF EXISTS uq_witness_station_ref;")
