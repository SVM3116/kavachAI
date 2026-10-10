#!/usr/bin/env bash
# ==============================================================================
# Kavach AI — Production GCS Evidence Retention & WORM Setup (REM-17)
# Enforces:
#   1. Object Versioning on Evidence Bucket
#   2. 7-Year Statutory Evidence Retention Policy (220,752,000 seconds)
#   3. Lifecycle Management Rules (gcs_evidence_retention.json)
# ==============================================================================

set -euo pipefail

if [ -z "${PROJECT_ID:-}" ]; then
    echo "[ERROR] PROJECT_ID environment variable is required. Example: export PROJECT_ID=\"your-gcp-project-id\"" >&2
    exit 1
fi
GCS_BUCKET_NAME="${GCS_BUCKET_NAME:-kavachai-evidence-vault}"
RETENTION_PERIOD_SECONDS="220752000"  # 7 Years (Statutory limitation for criminal trial records)

echo "======================================================================"
echo "Kavach AI — GCS Evidence WORM Retention Setup (REM-17)"
echo "Bucket: gs://${GCS_BUCKET_NAME} | Retention: 7 Years (${RETENTION_PERIOD_SECONDS}s)"
echo "======================================================================"

# 1. Verify Bucket Exists
if ! gcloud storage buckets describe "gs://${GCS_BUCKET_NAME}" --project="$PROJECT_ID" >/dev/null 2>&1; then
    echo "Creating secure evidence storage bucket gs://${GCS_BUCKET_NAME} in asia-south1..."
    gcloud storage buckets create "gs://${GCS_BUCKET_NAME}" \
        --project="$PROJECT_ID" \
        --location="asia-south1" \
        --uniform-bucket-level-access
else
    echo "Bucket gs://${GCS_BUCKET_NAME} verified."
fi

# 2. Enable Uniform Bucket-Level Access (Eliminates risk of per-object ACL exposure)
echo "[Step 2] Enforcing Uniform Bucket-Level Access..."
gcloud storage buckets update "gs://${GCS_BUCKET_NAME}" --uniform-bucket-level-access

# 3. Enable Object Versioning (Prevents overwriting and preserves forensic history)
echo "[Step 3] Enabling Object Versioning..."
gcloud storage buckets update "gs://${GCS_BUCKET_NAME}" --versioning

# 4. Set Retention Policy (WORM: Write Once, Read Many)
echo "[Step 4] Applying 7-year retention policy (${RETENTION_PERIOD_SECONDS}s)..."
gcloud storage buckets update "gs://${GCS_BUCKET_NAME}" \
    --retention-period="${RETENTION_PERIOD_SECONDS}s"

# 5. Apply Object Lifecycle Management Rules
echo "[Step 5] Applying Lifecycle Management rules..."
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
LIFECYCLE_FILE="${SCRIPT_DIR}/gcs_evidence_retention.json"
if [ -f "$LIFECYCLE_FILE" ]; then
    gcloud storage buckets update "gs://${GCS_BUCKET_NAME}" --lifecycle-file="$LIFECYCLE_FILE"
    echo "Lifecycle management rules applied successfully."
fi

echo "----------------------------------------------------------------------"
echo "CRITICAL LEGAL & FORENSIC COMPLIANCE NOTICE:"
echo "----------------------------------------------------------------------"
echo "The retention policy is currently UNLOCKED."
echo "Objects in the bucket cannot be deleted or modified until the retention period expires."
echo "However, authorized admins can still adjust the policy if needed."
echo ""
echo "DO NOT lock this policy (gcloud storage buckets lock-retention-policy) without"
echo "explicit statutory sign-off from the Karnataka State Police Legal Directorate."
echo "Bucket Lock is IRREVERSIBLE, even by Google Cloud Support or Project Owners."
echo "======================================================================"
echo "✅ REM-17 GCS Retention configuration completed."
echo "======================================================================"
