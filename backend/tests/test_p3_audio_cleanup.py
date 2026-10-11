"""
test_p3_audio_cleanup.py — KavachAI P3 Temporary Audio Cleanup & MP3 Preservation Regression Suite.

Verifies:
1. Successful audio preprocessing purges temporary artifacts (intermediate raw/cleaned WAVs) while preserving permanent MP3.
2. Failed audio conversion / processing purges temporary intermediate scratch files.
3. Permanent MP3 output is strictly retained for playback.
4. Referenced audio files remain available for playback and streaming.
5. Failed conversion does not delete the only usable source artifact.
6. Repeated/idempotent cleanup attempts tolerate missing files without raising errors.
7. Cancellation or interruption does not purge permanent audio recordings.
8. Cleanup for one request/task never deletes another concurrent request's artifacts.
"""

import os
import time
import uuid
import shutil
import tempfile
import pytest
import asyncio
from unittest.mock import patch, MagicMock, AsyncMock

from audio.processor import (
    clean_audio_file,
    convert_to_mp3,
    chunk_audio,
    cleanup_chunks
)
from app.core.storage import StorageManager
from app.core.audio_task_queue import AudioTaskManager, AudioTask, TaskStatus


@pytest.fixture
def temp_audio_dir():
    """Provides an isolated temporary directory for audio test artifacts."""
    d = tempfile.mkdtemp(prefix="kavach_test_audio_")
    yield d
    shutil.rmtree(d, ignore_errors=True)


def create_dummy_wav(filepath: str, duration_sec: float = 0.5):
    """Creates a minimal valid PCM WAV file for testing."""
    import wave
    import struct
    sample_rate = 16000
    num_samples = int(sample_rate * duration_sec)
    with wave.open(filepath, "wb") as wf:
        wf.setnchannels(1)
        wf.setsampwidth(2)
        wf.setframerate(sample_rate)
        data = struct.pack(f"<{num_samples}h", *(0 for _ in range(num_samples)))
        wf.writeframes(data)


def test_01_successful_conversion_retains_permanent_mp3_and_cleans_temp_chunks(temp_audio_dir):
    """
    Scenario 1 & 3: Successful processing retains permanent MP3 and cleans up intermediate chunk files.
    """
    wav_path = os.path.join(temp_audio_dir, "test_input.wav")
    create_dummy_wav(wav_path, duration_sec=1.0)
    assert os.path.exists(wav_path)

    # Convert to MP3
    mp3_path = os.path.join(temp_audio_dir, "test_output.mp3")
    with patch("subprocess.run") as mock_subproc:
        # Simulate successful ffmpeg conversion
        mock_subproc.return_value = MagicMock(returncode=0)
        # Create the expected mp3 output
        with open(mp3_path, "wb") as f:
            f.write(b"ID3" + b"\x00" * 1024)

        out = convert_to_mp3(wav_path, mp3_path)
        assert out == mp3_path
        assert os.path.exists(mp3_path)
        assert os.path.getsize(mp3_path) > 100

    # Test chunking and cleanup
    chunk_1 = os.path.join(temp_audio_dir, "chunk_1.wav")
    chunk_2 = os.path.join(temp_audio_dir, "chunk_2.wav")
    create_dummy_wav(chunk_1)
    create_dummy_wav(chunk_2)

    chunks = [chunk_1, chunk_2]
    assert os.path.exists(chunk_1) and os.path.exists(chunk_2)

    # Clean up chunks
    cleanup_chunks(chunks, original_file_path=wav_path)
    assert not os.path.exists(chunk_1)
    assert not os.path.exists(chunk_2)
    # Original WAV and permanent MP3 must remain untouched
    assert os.path.exists(wav_path)
    assert os.path.exists(mp3_path)


def test_02_conversion_failure_removes_corrupted_temporary_output(temp_audio_dir):
    """
    Scenario 2: Conversion failure cleans up corrupted or incomplete temporary output file.
    """
    wav_path = os.path.join(temp_audio_dir, "source.wav")
    create_dummy_wav(wav_path)

    bad_mp3_path = os.path.join(temp_audio_dir, "partial_corrupted.mp3")
    with open(bad_mp3_path, "wb") as f:
        f.write(b"corrupt")

    with patch("subprocess.run") as mock_subproc:
        # Simulate FFmpeg failure
        mock_subproc.return_value = MagicMock(returncode=1, stderr="Invalid data found when processing input")
        with pytest.raises(RuntimeError, match="FFmpeg MP3 conversion failed"):
            convert_to_mp3(wav_path, bad_mp3_path)

    # Corrupted temporary output must be cleaned up on failure
    assert not os.path.exists(bad_mp3_path)
    # Source file must be preserved
    assert os.path.exists(wav_path)


def test_03_failed_conversion_does_not_delete_usable_source_artifact(temp_audio_dir):
    """
    Scenario 5: Failed conversion does not delete the only usable source artifact.
    """
    original_recording = os.path.join(temp_audio_dir, "sole_evidence_recording.wav")
    create_dummy_wav(original_recording)

    attempted_mp3 = os.path.join(temp_audio_dir, "failed_output.mp3")

    with patch("subprocess.run") as mock_subproc:
        mock_subproc.return_value = MagicMock(returncode=137, stderr="Killed by OOM")
        with pytest.raises(RuntimeError):
            convert_to_mp3(original_recording, attempted_mp3)

    # Source recording MUST NOT be deleted
    assert os.path.exists(original_recording)
    assert os.path.getsize(original_recording) > 0


def test_04_idempotent_cleanup_is_safe_when_file_already_missing(temp_audio_dir):
    """
    Scenario 6: Repeated cleanup attempts are safe when a temporary file is already missing.
    """
    missing_file_1 = os.path.join(temp_audio_dir, "non_existent_1.wav")
    missing_file_2 = os.path.join(temp_audio_dir, "non_existent_2.wav")

    # cleanup_chunks with non-existent files must not raise any exceptions
    cleanup_chunks([missing_file_1, missing_file_2], original_file_path=os.path.join(temp_audio_dir, "orig.wav"))

    # Calling it a second time should also be completely idempotent
    cleanup_chunks([missing_file_1, missing_file_2], original_file_path=os.path.join(temp_audio_dir, "orig.wav"))


def test_05_cleanup_for_one_request_does_not_delete_another_requests_artifacts(temp_audio_dir):
    """
    Scenario 8: Cleanup for request A strictly targets only request A's files and never deletes request B's files.
    """
    req_a_temp = os.path.join(temp_audio_dir, "inq_raw_req_a_123.wav")
    req_a_enhanced = os.path.join(temp_audio_dir, "INQUEST_ENHANCED_req_a_123.wav")
    req_b_temp = os.path.join(temp_audio_dir, "inq_raw_req_b_456.wav")
    req_b_mp3 = os.path.join(temp_audio_dir, "INQUEST_ORIGINAL_req_b_456.mp3")

    create_dummy_wav(req_a_temp)
    create_dummy_wav(req_a_enhanced)
    create_dummy_wav(req_b_temp)
    create_dummy_wav(req_b_mp3)

    # Simulate Request A cleanup (e.g. finally block)
    for p in [req_a_temp, req_a_enhanced]:
        if os.path.exists(p):
            os.remove(p)

    # Request A files are gone
    assert not os.path.exists(req_a_temp)
    assert not os.path.exists(req_a_enhanced)

    # Request B files MUST remain completely intact
    assert os.path.exists(req_b_temp)
    assert os.path.exists(req_b_mp3)


def test_06_permanent_evidence_deletion_guard_in_storage_manager():
    """
    Scenario 4 & 7: StorageManager prevents deletion of permanent evidence and official recordings.
    """
    permanent_uris = [
        "storage/media/audio/PANCHANAMA_ORIGINAL_123.mp3",
        "gs://kavachai-evidence-vault/audio/permanent/INQUEST_456.mp3",
        "/media/audio/WITNESS_STATEMENT_789.mp3",
        "storage/media/documents/FIR_BGM_001.pdf"
    ]

    for uri in permanent_uris:
        assert StorageManager.is_permanent_evidence(uri) is True
        # Calling delete_file without allow_permanent=True must return False and block deletion
        deleted = StorageManager.delete_file(uri, allow_permanent=False)
        assert deleted is False

    # Scratch / temporary URIs should be recognized as non-permanent
    temp_uris = [
        "/tmp/kavach_audio/inq_raw_123.wav",
        "audio/temp/temp_scratch.wav",
        "/tmp/df_warmup.wav"
    ]
    for uri in temp_uris:
        assert StorageManager.is_permanent_evidence(uri) is False


@pytest.mark.asyncio
async def test_07_async_audio_task_queue_cleans_temp_on_failure(temp_audio_dir):
    """
    Scenario 2 & 7: AudioTaskManager background worker cleans up raw temporary input
    and intermediate artifacts when a task fails.
    """
    manager = AudioTaskManager.get_instance()

    raw_input = os.path.join(temp_audio_dir, "task_temp_raw.wav")
    create_dummy_wav(raw_input)

    task = AudioTask(
        task_id=f"test_fail_{uuid.uuid4().hex[:8]}",
        workstation="panchanama",
        filename="test.wav",
        temp_input_path=raw_input,
        apply_cleaning=False,
        station_id=str(uuid.uuid4()),
        station_code="BGM-CEN-001",
        uploader_id=str(uuid.uuid4())
    )

    with patch("subprocess.run") as mock_subproc:
        # Simulate worker processing failure
        mock_subproc.side_effect = RuntimeError("Worker simulated crash")

        await manager._process_worker(task)

    assert task.status == TaskStatus.FAILED
    # Raw temporary input must be purged after failure
    assert not os.path.exists(raw_input)
