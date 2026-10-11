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
    # Expand alembic_version.version_num length to accommodate descriptive revision identifiers (>32 chars)
    op.execute("ALTER TABLE alembic_version ALTER COLUMN version_num TYPE VARCHAR(64);")

    # Baseline upgrade: All core tables are established in dependency order.
    # Uses CREATE TABLE IF NOT EXISTS and CREATE INDEX IF NOT EXISTS so that
    # fresh databases create the full application schema and existing databases are unharmed.

    # 1. Police Stations
    op.execute("""
        CREATE TABLE IF NOT EXISTS policestations (
            station_id UUID PRIMARY KEY,
            station_code VARCHAR(32) UNIQUE NOT NULL,
            station_name VARCHAR(255) NOT NULL,
            district VARCHAR(100) NOT NULL,
            address TEXT,
            contact_number VARCHAR(20),
            created_at TIMESTAMP,
            circle_sub_division VARCHAR(255),
            court_name VARCHAR(500),
            sho_name VARCHAR(255),
            sho_designation VARCHAR(100),
            copy_to_default JSONB DEFAULT '[]'::jsonb
        );
    """)
    op.execute("CREATE INDEX IF NOT EXISTS ix_policestations_station_code ON policestations(station_code);")

    # 2. Users / Officers
    op.execute("""
        CREATE TABLE IF NOT EXISTS users (
            user_id UUID PRIMARY KEY,
            station_id UUID REFERENCES policestations(station_id) ON DELETE SET NULL,
            kgid_number VARCHAR(50) UNIQUE NOT NULL,
            full_name VARCHAR(255) NOT NULL,
            designation VARCHAR(100) NOT NULL,
            role VARCHAR(32) NOT NULL,
            password_hash VARCHAR(255) NOT NULL,
            mobile_number VARCHAR(20),
            is_mobile_verified BOOLEAN DEFAULT FALSE,
            mobile_verified_at TIMESTAMP,
            status VARCHAR(20) DEFAULT 'active',
            created_at TIMESTAMP
        );
    """)
    op.execute("CREATE INDEX IF NOT EXISTS ix_users_kgid_number ON users(kgid_number);")

    # 3. Role Permissions
    op.execute("""
        CREATE TABLE IF NOT EXISTS role_permissions (
            permission_id UUID PRIMARY KEY,
            role VARCHAR(32) NOT NULL,
            module_name VARCHAR(50) NOT NULL,
            can_create BOOLEAN DEFAULT FALSE,
            can_view BOOLEAN DEFAULT FALSE,
            can_update BOOLEAN DEFAULT FALSE,
            can_delete BOOLEAN DEFAULT FALSE,
            can_approve BOOLEAN DEFAULT FALSE,
            created_at TIMESTAMP
        );
    """)
    op.execute("CREATE INDEX IF NOT EXISTS ix_role_permissions_role ON role_permissions(role);")
    op.execute("CREATE INDEX IF NOT EXISTS ix_role_permissions_module_name ON role_permissions(module_name);")

    # 4. Dashboard Statistics
    op.execute("""
        CREATE TABLE IF NOT EXISTS dashboard_statistics (
            stat_id UUID PRIMARY KEY,
            station_id UUID UNIQUE REFERENCES policestations(station_id) ON DELETE CASCADE,
            total_complaints BIGINT DEFAULT 0,
            pending_complaints BIGINT DEFAULT 0,
            registered_complaints BIGINT DEFAULT 0,
            draft_complaints BIGINT DEFAULT 0,
            total_officers BIGINT DEFAULT 0
        );
    """)
    op.execute("CREATE INDEX IF NOT EXISTS ix_dashboard_statistics_station_id ON dashboard_statistics(station_id);")

    # 5. Audit Logs
    op.execute("""
        CREATE TABLE IF NOT EXISTS audit_logs (
            log_id UUID PRIMARY KEY,
            station_id UUID REFERENCES policestations(station_id) ON DELETE SET NULL,
            user_id UUID REFERENCES users(user_id) ON DELETE SET NULL,
            action VARCHAR(100) NOT NULL,
            resource_type VARCHAR(50) NOT NULL,
            resource_id VARCHAR(100) NOT NULL,
            details JSONB,
            ip_address VARCHAR(50),
            created_at TIMESTAMP
        );
    """)
    op.execute("CREATE INDEX IF NOT EXISTS ix_audit_logs_action ON audit_logs(action);")
    op.execute("CREATE INDEX IF NOT EXISTS ix_audit_logs_resource_id ON audit_logs(resource_id);")

    # 6. Station Complaint Sequences
    op.execute("""
        CREATE TABLE IF NOT EXISTS station_complaint_sequences (
            station_code VARCHAR(50) NOT NULL,
            sequence_year INTEGER NOT NULL,
            current_sequence INTEGER NOT NULL DEFAULT 0,
            PRIMARY KEY (station_code, sequence_year)
        );
    """)

    # 7. Complaints (Citizen Complaint & Bilingual FIR)
    op.execute("""
        CREATE TABLE IF NOT EXISTS complaints (
            complaint_id UUID PRIMARY KEY,
            complaint_reference_number VARCHAR(64) UNIQUE NOT NULL,
            police_station_id UUID NOT NULL REFERENCES policestations(station_id) ON DELETE RESTRICT,
            receiving_officer_id UUID REFERENCES users(user_id) ON DELETE SET NULL,
            raw_transcript_text TEXT,
            formal_complaint_letter TEXT,
            letter_language VARCHAR(20) DEFAULT 'kn',
            cleaned_audio_path TEXT,
            supporting_documents JSONB DEFAULT '[]'::jsonb,
            complaint_status VARCHAR(32) NOT NULL DEFAULT 'Draft',
            draft_step INTEGER DEFAULT 1,
            created_at TIMESTAMP,
            fir_date VARCHAR(50),
            district VARCHAR(255),
            act_and_section TEXT,
            occurrence_day VARCHAR(20),
            occurrence_from_date VARCHAR(50),
            occurrence_from_time VARCHAR(50),
            occurrence_to_date VARCHAR(50),
            occurrence_to_time VARCHAR(50),
            info_received_datetime VARCHAR(100),
            info_type VARCHAR(20) DEFAULT 'Written',
            delay_reason TEXT,
            gd_entry_no_time VARCHAR(100),
            place_of_occurrence TEXT,
            distance_direction_from_ps VARCHAR(255),
            village_area VARCHAR(255),
            beat_name VARCHAR(255),
            other_ps_jurisdiction VARCHAR(255),
            other_district VARCHAR(255),
            complainant_name VARCHAR(255),
            father_husband_name VARCHAR(255),
            complainant_age VARCHAR(20),
            complainant_occupation VARCHAR(255),
            complainant_religion VARCHAR(100),
            complainant_caste VARCHAR(100),
            complainant_email VARCHAR(255),
            complainant_phone VARCHAR(50),
            complainant_sex VARCHAR(20),
            complainant_nationality VARCHAR(100) DEFAULT 'India',
            complainant_passport_no VARCHAR(100),
            complainant_passport_doi VARCHAR(50),
            complainant_address TEXT,
            complainant_seen_heard TEXT,
            accused_details JSONB DEFAULT '[]'::jsonb,
            victim_details JSONB DEFAULT '[]'::jsonb,
            property_stolen_details TEXT,
            property_total_value VARCHAR(100),
            inquest_ud_case_no VARCHAR(255),
            fir_contents TEXT,
            action_taken VARCHAR(100) DEFAULT 'Investigation',
            fir_read_to_complainant VARCHAR(10) DEFAULT 'Yes',
            crpc_157_reasons TEXT,
            court_dispatch_datetime VARCHAR(100),
            fir_carrier_name VARCHAR(255),
            sho_name VARCHAR(255),
            sho_designation VARCHAR(100),
            copy_to_list JSONB DEFAULT '[]'::jsonb,
            jurisdiction_details TEXT
        );
    """)
    op.execute("CREATE INDEX IF NOT EXISTS ix_complaints_complaint_reference_number ON complaints(complaint_reference_number);")

    # 8. Panchanamas (Crime Scene & Seizure Mahazar)
    op.execute("""
        CREATE TABLE IF NOT EXISTS panchanamas (
            id UUID PRIMARY KEY,
            station_id UUID REFERENCES policestations(station_id) ON DELETE SET NULL,
            io_id UUID REFERENCES users(user_id) ON DELETE SET NULL,
            case_ref_no VARCHAR(100),
            crime_number VARCHAR(50) NOT NULL,
            crime_year INTEGER NOT NULL,
            police_station_name TEXT NOT NULL,
            sections_of_law TEXT NOT NULL,
            panchanama_type VARCHAR(50) NOT NULL,
            inspection_date DATE NOT NULL,
            start_time TIME NOT NULL,
            end_time TIME,
            io_name TEXT,
            io_designation TEXT,
            complainant_name TEXT,
            complaint_letter_text TEXT,
            raw_transcript_text TEXT,
            body_paragraph_1 TEXT,
            body_paragraph_2 TEXT,
            concluding_paragraph TEXT,
            type_specific_data JSONB,
            panchanama_ref_no TEXT,
            draft_step INTEGER DEFAULT 1,
            letter_language VARCHAR(20) DEFAULT 'kn',
            status VARCHAR(50) DEFAULT 'draft',
            created_at TIMESTAMP,
            updated_at TIMESTAMP,
            supporting_documents JSONB DEFAULT '[]'::jsonb,
            audio_path TEXT,
            companion_docs JSONB DEFAULT '{}'::jsonb
        );
    """)
    op.execute("CREATE INDEX IF NOT EXISTS ix_panchanamas_case_ref_no ON panchanamas(case_ref_no);")
    op.execute("CREATE INDEX IF NOT EXISTS ix_panchanamas_panchanama_ref_no ON panchanamas(panchanama_ref_no);")

    # 9. Panchanama Panchas (Mandatory 2 Independent Panchas)
    op.execute("""
        CREATE TABLE IF NOT EXISTS panchanama_panchas (
            id UUID PRIMARY KEY,
            panchanama_id UUID NOT NULL REFERENCES panchanamas(id) ON DELETE CASCADE,
            panch_order INTEGER NOT NULL,
            full_name TEXT NOT NULL,
            father_name TEXT,
            age INTEGER NOT NULL,
            caste TEXT,
            occupation TEXT,
            address TEXT NOT NULL,
            mobile_number VARCHAR(100)
        );
    """)

    # 10. Inquests (Form 145 Dead Body Inquest)
    op.execute("""
        CREATE TABLE IF NOT EXISTS inquests (
            id UUID PRIMARY KEY,
            station_id UUID REFERENCES policestations(station_id) ON DELETE SET NULL,
            io_id UUID REFERENCES users(user_id) ON DELETE SET NULL,
            case_ref_no VARCHAR(100),
            crime_number VARCHAR(50) NOT NULL,
            crime_year INTEGER NOT NULL,
            udr_number VARCHAR(50),
            police_station_name TEXT NOT NULL,
            district TEXT,
            sub_division TEXT,
            sections_of_law TEXT NOT NULL,
            inspection_date DATE NOT NULL,
            start_time TIME NOT NULL,
            end_time TIME,
            io_name TEXT,
            io_designation TEXT,
            deceased_name TEXT,
            deceased_gender VARCHAR(20),
            deceased_age INTEGER,
            deceased_caste TEXT,
            deceased_father_husband TEXT,
            deceased_address TEXT,
            deceased_occupation TEXT,
            deceased_count INTEGER DEFAULT 1,
            raw_transcript_text TEXT,
            audio_path TEXT,
            complainant_name TEXT,
            complaint_letter_text TEXT,
            form_145_data JSONB DEFAULT '{}'::jsonb,
            inquest_ref_no VARCHAR(100),
            draft_step INTEGER DEFAULT 1,
            letter_language VARCHAR(20) DEFAULT 'kn',
            status VARCHAR(50) DEFAULT 'draft',
            created_at TIMESTAMP,
            updated_at TIMESTAMP,
            supporting_documents JSONB DEFAULT '[]'::jsonb
        );
    """)
    op.execute("CREATE INDEX IF NOT EXISTS ix_inquests_case_ref_no ON inquests(case_ref_no);")
    op.execute("CREATE INDEX IF NOT EXISTS ix_inquests_inquest_ref_no ON inquests(inquest_ref_no);")
    op.execute("CREATE INDEX IF NOT EXISTS idx_inquest_crime_yr ON inquests(crime_number, crime_year);")
    op.execute("CREATE INDEX IF NOT EXISTS idx_inquest_station_status ON inquests(station_id, status);")

    # 11. Inquest Panchas (Form 145 Q1 Panchas)
    op.execute("""
        CREATE TABLE IF NOT EXISTS inquest_panchas (
            id UUID PRIMARY KEY,
            inquest_id UUID NOT NULL REFERENCES inquests(id) ON DELETE CASCADE,
            panch_order INTEGER NOT NULL,
            full_name TEXT NOT NULL,
            father_name TEXT,
            age INTEGER NOT NULL,
            caste TEXT,
            occupation TEXT,
            address TEXT NOT NULL,
            mobile_number VARCHAR(50)
        );
    """)

    # 12. Witness Statements (Section 180 BNSS)
    op.execute("""
        CREATE TABLE IF NOT EXISTS witness_statements (
            id UUID PRIMARY KEY,
            station_id UUID REFERENCES policestations(station_id) ON DELETE SET NULL,
            io_id UUID REFERENCES users(user_id) ON DELETE SET NULL,
            case_ref_no VARCHAR(100),
            witness_ref_no VARCHAR(100),
            crime_number VARCHAR(50) NOT NULL DEFAULT 'Draft',
            crime_year INTEGER NOT NULL DEFAULT 2026,
            police_station_name TEXT NOT NULL,
            district TEXT,
            sections_of_law TEXT NOT NULL DEFAULT 'Under Investigation',
            statement_category VARCHAR(100) NOT NULL DEFAULT 'general_witness',
            witness_name TEXT,
            witness_relation_type VARCHAR(50),
            witness_relative_name TEXT,
            witness_age INTEGER,
            witness_caste TEXT,
            witness_occupation TEXT,
            witness_address TEXT,
            witness_mobile VARCHAR(50),
            preamble_text TEXT,
            statement_body_1 TEXT,
            statement_body_2 TEXT,
            statement_body_3 TEXT,
            concluding_formula TEXT,
            full_statement_text TEXT,
            io_name TEXT,
            io_designation TEXT,
            io_station TEXT,
            statement_date DATE,
            statement_time TIME,
            audio_path TEXT,
            raw_transcript_text TEXT,
            supporting_documents JSONB DEFAULT '[]'::jsonb,
            status VARCHAR(50) NOT NULL DEFAULT 'draft',
            draft_step INTEGER NOT NULL DEFAULT 1,
            letter_language VARCHAR(20) DEFAULT 'kn',
            created_at TIMESTAMP,
            updated_at TIMESTAMP
        );
    """)
    op.execute("CREATE INDEX IF NOT EXISTS ix_witness_statements_case_ref_no ON witness_statements(case_ref_no);")
    op.execute("CREATE INDEX IF NOT EXISTS ix_witness_statements_witness_ref_no ON witness_statements(witness_ref_no);")
    op.execute("CREATE INDEX IF NOT EXISTS idx_witness_crime_yr ON witness_statements(crime_number, crime_year);")
    op.execute("CREATE INDEX IF NOT EXISTS idx_witness_station_status ON witness_statements(station_id, status);")
    op.execute("CREATE INDEX IF NOT EXISTS idx_witness_category ON witness_statements(statement_category);")

    # 13. Revoked Tokens
    op.execute("""
        CREATE TABLE IF NOT EXISTS revoked_tokens (
            jti VARCHAR(64) PRIMARY KEY,
            expires_at BIGINT NOT NULL,
            revoked_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        );
    """)
    op.execute("CREATE INDEX IF NOT EXISTS idx_revoked_tokens_exp ON revoked_tokens(expires_at);")

    # 14. Media Station Registry (REM-10)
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

    # 15. Audio Tasks (P1-04 Persistent Task State)
    op.execute("""
        CREATE TABLE IF NOT EXISTS audio_tasks (
            task_id VARCHAR(64) PRIMARY KEY,
            workstation VARCHAR(50) NOT NULL,
            status VARCHAR(50) NOT NULL,
            filename VARCHAR(255) NOT NULL,
            apply_cleaning BOOLEAN NOT NULL DEFAULT TRUE,
            station_id VARCHAR(64),
            station_code VARCHAR(50),
            uploader_id VARCHAR(64),
            created_at DOUBLE PRECISION NOT NULL,
            started_at DOUBLE PRECISION,
            completed_at DOUBLE PRECISION,
            result JSONB,
            error TEXT
        );
    """)
    op.execute("CREATE INDEX IF NOT EXISTS idx_audio_tasks_station_id ON audio_tasks(station_id);")
    op.execute("CREATE INDEX IF NOT EXISTS idx_audio_tasks_station_code ON audio_tasks(station_code);")
    op.execute("CREATE INDEX IF NOT EXISTS idx_audio_tasks_uploader_id ON audio_tasks(uploader_id);")


def downgrade() -> None:
    # Downgrades should NOT drop police records in production.
    pass
