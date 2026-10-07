import logging
import re
from datetime import datetime
from typing import Optional
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from app.models.models import StationComplaintSequence, Complaint
from app.core.timezone import now_ist_naive

logger = logging.getLogger("kavachai.reference_generator")


async def generate_official_complaint_number(
    session: AsyncSession,
    station_code: str,
    reg_date: Optional[datetime] = None
) -> str:
    """
    Dedicated Backend Reference Generation Service.
    
    Guarantees:
    1. Unique complaint reference numbers across all Karnataka police stations.
    2. Sequential numbering per station per calendar year (e.g. 104 -> 'BGM-NTR-PS/104/2026').
    3. Dynamically synchronized with actual highest sequence existing in DB complaints table.
    4. 100% atomic transaction safety under concurrent multi-terminal registrations via
       PostgreSQL row-level exclusive locking (SELECT ... FOR UPDATE) and conflict-safe upsert.
    """
    if not station_code or not station_code.strip():
        raise ValueError("Invalid station code provided for complaint reference generation.")

    clean_station_code = station_code.strip()
    effective_date = reg_date or now_ist_naive()
    current_year = effective_date.year

    # 1. Conflict-safe upsert to guarantee the sequence tracking row exists
    # If dialect is PostgreSQL, use pg_insert with ON CONFLICT DO NOTHING for atomic safety.
    is_postgres = False
    try:
        bind = session.bind
        if bind and bind.dialect and bind.dialect.name == "postgresql":
            is_postgres = True
    except Exception:
        pass

    if is_postgres:
        from sqlalchemy.dialects.postgresql import insert as pg_insert
        stmt_upsert = (
            pg_insert(StationComplaintSequence)
            .values(
                station_code=clean_station_code,
                sequence_year=current_year,
                current_sequence=0
            )
            .on_conflict_do_nothing(
                index_elements=["station_code", "sequence_year"]
            )
        )
        await session.execute(stmt_upsert)
    else:
        # Fallback for SQLite / generic dialects (e.g. in test suites)
        stmt_check = select(StationComplaintSequence).where(
            StationComplaintSequence.station_code == clean_station_code,
            StationComplaintSequence.sequence_year == current_year
        )
        existing_row = (await session.execute(stmt_check)).scalars().first()
        if not existing_row:
            try:
                async with session.begin_nested():
                    session.add(StationComplaintSequence(
                        station_code=clean_station_code,
                        sequence_year=current_year,
                        current_sequence=0
                    ))
                    await session.flush()
            except Exception:
                pass  # Concurrently inserted, proceed to lock

    # 2. Acquire exclusive row-level lock (FOR UPDATE)
    # This serializes all concurrent registrations for the same station & year.
    stmt_seq = (
        select(StationComplaintSequence)
        .where(
            StationComplaintSequence.station_code == clean_station_code,
            StationComplaintSequence.sequence_year == current_year
        )
        .with_for_update()
    )
    seq_result = await session.execute(stmt_seq)
    seq_record = seq_result.scalars().first()

    if not seq_record:
        # Failsafe fallback
        seq_record = StationComplaintSequence(
            station_code=clean_station_code,
            sequence_year=current_year,
            current_sequence=0
        )
        session.add(seq_record)
        await session.flush()

    # 3. If sequence counter is uninitialized (0), synchronize with max existing complaints in DB
    # Note: Because we hold the exclusive lock, no concurrent transaction can execute this simultaneously.
    if seq_record.current_sequence == 0:
        suffix_pattern = f"/{current_year}"
        stmt_db = select(Complaint.complaint_reference_number).where(
            Complaint.complaint_reference_number.like(f"{clean_station_code}/%/{current_year}")
        )
        db_result = await session.execute(stmt_db)
        ref_list = db_result.scalars().all()

        max_db_seq = 0
        for ref_str in ref_list:
            if ref_str and ref_str.startswith(clean_station_code + "/") and ref_str.endswith(suffix_pattern):
                parts = ref_str.split("/")
                if len(parts) >= 3:
                    seq_part = parts[-2]
                    if seq_part.isdigit():
                        max_db_seq = max(max_db_seq, int(seq_part))
        seq_record.current_sequence = max_db_seq

    # 4. Atomically increment the sequence counter while holding the lock
    seq_record.current_sequence += 1
    next_seq = seq_record.current_sequence

    await session.flush()

    official_ref_no = f"{clean_station_code}/{next_seq}/{current_year}"
    logger.info(
        f"Generated Official KSP FIR Crime Number: {official_ref_no} "
        f"(Station: {clean_station_code}, Year: {current_year}, Crime No: {next_seq}/{current_year})"
    )
    return official_ref_no
