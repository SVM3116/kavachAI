# Legacy Migrations Directory (Deprecated)

> **NOTICE**: This directory (`backend/migrations/`) is an inactive, legacy migration scaffold from July 2026.

## Active Migration System
Active Alembic migrations for Kavach AI are managed strictly under **`backend/alembic/`** and configured via **`backend/alembic.ini`**:
- Script location: `backend/alembic`
- Active migrations:
  - `0001_initial_baseline.py` (REM-18 initial schema)
  - `0002_inquest_reference_unique_index.py` (Defect A inquest concurrency unique index)
- Controlled CLI runner: `python backend/migrate.py [upgrade|current|history|stamp]`

## Retention Rationale
This legacy directory is retained solely for historical audit traceability and contains no unique schema modifications (`001_initial_baseline.py` is an empty `pass` stub). Do **not** place new migrations in this directory.
