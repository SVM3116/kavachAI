"""Initial baseline schema (REM-18)

Captures existing baseline database schema for Kavach AI:
- policestations
- users
- role_permissions
- audit_logs
- complaints
- panchanamas, panchanama_panchas
- inquests, inquest_panchas
- witness_statements
- revoked_tokens
- media_station_registry

Revision ID: 0001_initial_baseline
Revises: 
Create Date: 2026-10-08 19:30:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

# revision identifiers, used by Alembic.
revision: str = '0001_initial_baseline'
down_revision: Union[str, None] = None
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # Baseline upgrade: All core tables are established.
    # We ensure supporting tables and indexes exist without dropping existing data.
    op.execute("""
        CREATE TABLE IF NOT EXISTS revoked_tokens (
            jti VARCHAR(64) PRIMARY KEY,
            expires_at BIGINT NOT NULL,
            revoked_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        );
    """)
    op.execute("CREATE INDEX IF NOT EXISTS idx_revoked_tokens_exp ON revoked_tokens(expires_at);")

    op.execute("""
        CREATE TABLE IF NOT EXISTS media_station_registry (
            file_key VARCHAR(255) PRIMARY KEY,
            station_id UUID REFERENCES policestations(station_id) ON DELETE CASCADE,
            station_code VARCHAR(50),
            uploader_id UUID REFERENCES users(user_id) ON DELETE SET NULL,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        );
    """)
    op.execute("CREATE INDEX IF NOT EXISTS idx_media_station_id ON media_station_registry(station_id);")
    op.execute("CREATE INDEX IF NOT EXISTS idx_media_station_code ON media_station_registry(station_code);")


def downgrade() -> None:
    # Downgrades should NOT drop police records in production.
    pass
