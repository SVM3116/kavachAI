"""Rename Dharwad to Hubballi-Dharwad across police stations and case records

Updates district naming to official combined twin-district nomenclature:
1. policestations table: district column
2. complaints table: district and other_district columns
3. inquests table: district column
4. witness_statements table: district column

Revision ID: 0004_rename_dharwad_to_hubballi_dharwad
Revises: 0003_panchanama_witness_concurrency_hardening
Create Date: 2026-11-01 22:00:00.000000

"""
from typing import Sequence, Union
from alembic import op
import sqlalchemy as sa

# revision identifiers, used by Alembic.
revision: str = '0004_rename_dharwad_to_hubballi_dharwad'
down_revision: Union[str, None] = '0003_panchanama_witness_concurrency_hardening'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # 1. Update police stations registered under Dharwad
    op.execute("""
        UPDATE policestations 
        SET district = 'Hubballi-Dharwad' 
        WHERE district = 'Dharwad' OR LOWER(district) = 'dharwad' OR district = 'Hubbali-Dharwad';
    """)

    # 2. Update complaints / FIRs
    op.execute("""
        UPDATE complaints 
        SET district = 'Hubballi-Dharwad' 
        WHERE district = 'Dharwad' OR LOWER(district) = 'dharwad' OR district = 'Hubbali-Dharwad';
    """)
    op.execute("""
        UPDATE complaints 
        SET other_district = 'Hubballi-Dharwad' 
        WHERE other_district = 'Dharwad' OR LOWER(other_district) = 'dharwad' OR other_district = 'Hubbali-Dharwad';
    """)

    # 3. Update inquest records
    op.execute("""
        UPDATE inquests 
        SET district = 'Hubballi-Dharwad' 
        WHERE district = 'Dharwad' OR LOWER(district) = 'dharwad' OR district = 'Hubbali-Dharwad';
    """)

    # 4. Update witness statements
    op.execute("""
        UPDATE witness_statements 
        SET district = 'Hubballi-Dharwad' 
        WHERE district = 'Dharwad' OR LOWER(district) = 'dharwad' OR district = 'Hubbali-Dharwad';
    """)


def downgrade() -> None:
    op.execute("""
        UPDATE policestations 
        SET district = 'Dharwad' 
        WHERE district = 'Hubballi-Dharwad';
    """)
    op.execute("""
        UPDATE complaints 
        SET district = 'Dharwad' 
        WHERE district = 'Hubballi-Dharwad';
    """)
    op.execute("""
        UPDATE complaints 
        SET other_district = 'Dharwad' 
        WHERE other_district = 'Hubballi-Dharwad';
    """)
    op.execute("""
        UPDATE inquests 
        SET district = 'Dharwad' 
        WHERE district = 'Hubballi-Dharwad';
    """)
    op.execute("""
        UPDATE witness_statements 
        SET district = 'Dharwad' 
        WHERE district = 'Hubballi-Dharwad';
    """)

