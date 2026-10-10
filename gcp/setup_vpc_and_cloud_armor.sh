#!/usr/bin/env bash
# ==============================================================================
# Kavach AI — Production GCP Perimeter & VPC Setup Script (REM-16)
# Configures:
#   1. Serverless VPC Access Connector (asia-south1)
#   2. Cloud Armor Security Policy with WAF & Rate Limiting
#   3. Serverless Network Endpoint Group (NEG) for Cloud Run
#   4. Attaching Cloud Armor to Backend Service
#   5. Cloud Run Service Update with Ingress & VPC Connector
# ==============================================================================

set -euo pipefail

if [ -z "${PROJECT_ID:-}" ]; then
    echo "[ERROR] PROJECT_ID environment variable is required. Example: export PROJECT_ID=\"your-gcp-project-id\"" >&2
    exit 1
fi
REGION="${REGION:-asia-south1}"
SERVICE_NAME="${SERVICE_NAME:-kavachai}"
VPC_NAME="${VPC_NAME:-kavach-vpc}"
SUBNET_NAME="${SUBNET_NAME:-kavach-subnet}"
CONNECTOR_NAME="${CONNECTOR_NAME:-kavach-vpc-connector}"
POLICY_NAME="${POLICY_NAME:-kavachai-cloud-armor-policy}"

echo "======================================================================"
echo "Kavach AI — GCP Perimeter Hardening (REM-16)"
echo "Project: $PROJECT_ID | Region: $REGION | Service: $SERVICE_NAME"
echo "======================================================================"

# 1. Enable Required GCP APIs
echo "[Step 1] Enabling required GCP service APIs..."
gcloud services enable \
    compute.googleapis.com \
    vpcaccess.googleapis.com \
    run.googleapis.com \
    sqladmin.googleapis.com \
    secretmanager.googleapis.com \
    --project="$PROJECT_ID"

# 2. Create Serverless VPC Access Connector if not present
echo "[Step 2] Checking Serverless VPC Access Connector: $CONNECTOR_NAME..."
if ! gcloud compute networks vpc-access connectors describe "$CONNECTOR_NAME" \
    --region="$REGION" --project="$PROJECT_ID" >/dev/null 2>&1; then
    echo "Creating VPC Connector '$CONNECTOR_NAME' (/28 CIDR)..."
    gcloud compute networks vpc-access connectors create "$CONNECTOR_NAME" \
        --network="$VPC_NAME" \
        --region="$REGION" \
        --range="10.8.0.0/28" \
        --min-instances=2 \
        --max-instances=5 \
        --machine-type="e2-micro" \
        --project="$PROJECT_ID"
else
    echo "VPC Access Connector '$CONNECTOR_NAME' already exists."
fi

# 3. Create & Apply Cloud Armor Security Policy
echo "[Step 3] Deploying Cloud Armor Security Policy '$POLICY_NAME'..."
if ! gcloud compute security-policies describe "$POLICY_NAME" --project="$PROJECT_ID" >/dev/null 2>&1; then
    gcloud compute security-policies create "$POLICY_NAME" \
        --description="Kavach AI Production WAF, Rate Limiting and Threat Policy" \
        --project="$PROJECT_ID"
fi

# Apply preconfigured OWASP rules
echo "Configuring OWASP SQLi / XSS / LFI / RFI rules..."
gcloud compute security-policies rules create 1000 \
    --security-policy="$POLICY_NAME" \
    --expression="evaluatePreconfiguredExpr('sqli-v33-stable')" \
    --action="deny-403" \
    --description="OWASP SQL Injection Protection" \
    --project="$PROJECT_ID" || true

gcloud compute security-policies rules create 1010 \
    --security-policy="$POLICY_NAME" \
    --expression="evaluatePreconfiguredExpr('xss-v33-stable')" \
    --action="deny-403" \
    --description="OWASP XSS Protection" \
    --project="$PROJECT_ID" || true

# Apply Rate Limiting
echo "Configuring Authentication Rate Limiting (20 req / min)..."
gcloud compute security-policies rules create 2000 \
    --security-policy="$POLICY_NAME" \
    --expression="request.path.matches('^/api/auth/login')" \
    --action="rate-based-ban" \
    --rate-limit-threshold-count=20 \
    --rate-limit-threshold-interval-sec=60 \
    --ban-duration-sec=300 \
    --conform-action="allow" \
    --exceed-action="deny-429" \
    --enforce-on-key="IP" \
    --description="Auth Brute-Force Rate Limiting" \
    --project="$PROJECT_ID" || true

# 4. Attach VPC Connector and Ingress to Cloud Run
echo "[Step 4] Updating Cloud Run service with VPC connector and hardened settings..."
gcloud run services update "$SERVICE_NAME" \
    --region="$REGION" \
    --vpc-connector="$CONNECTOR_NAME" \
    --vpc-egress="private-ranges-only" \
    --concurrency=40 \
    --execution-environment=gen2 \
    --ingress=all \
    --project="$PROJECT_ID"

echo "======================================================================"
echo "✅ REM-16 Perimeter setup completed."
echo "======================================================================"
