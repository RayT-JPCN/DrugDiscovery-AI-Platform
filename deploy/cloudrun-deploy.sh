#!/usr/bin/env bash
set -euo pipefail

# ==============================================================================
# DrugDiscovery AI Platform — GCP Cloud Run Deployment Script
# Region default: asia-northeast1 (Tokyo)
# Prerequisites: gcloud CLI authenticated, GEMINI_API_KEY in Secret Manager
# ==============================================================================

GCP_PROJECT_ID="${GCP_PROJECT_ID:?Set GCP_PROJECT_ID environment variable}"
GCP_REGION="${GCP_REGION:-asia-northeast1}"
SERVICE_NAME="${SERVICE_NAME:-drug-discovery-ai-platform}"
ARTIFACT_REPO="${ARTIFACT_REPO:-ai4s-apps}"
IMAGE_URI="${GCP_REGION}-docker.pkg.dev/${GCP_PROJECT_ID}/${ARTIFACT_REPO}/${SERVICE_NAME}:$(git rev-parse --short HEAD 2>/dev/null || date +%Y%m%d%H%M)"

echo "[1/4] Enabling required Google Cloud APIs..."
gcloud services enable \
  run.googleapis.com \
  cloudbuild.googleapis.com \
  artifactregistry.googleapis.com \
  secretmanager.googleapis.com \
  --project="${GCP_PROJECT_ID}"

echo "[2/4] Ensuring Artifact Registry repository '${ARTIFACT_REPO}' exists..."
if ! gcloud artifacts repositories describe "${ARTIFACT_REPO}" \
  --location="${GCP_REGION}" \
  --project="${GCP_PROJECT_ID}" >/dev/null 2>&1; then
  gcloud artifacts repositories create "${ARTIFACT_REPO}" \
    --repository-format=docker \
    --location="${GCP_REGION}" \
    --description="DrugDiscovery AI Platform container images" \
    --project="${GCP_PROJECT_ID}"
fi

echo "[3/4] Building and pushing container image via Cloud Build: ${IMAGE_URI}"
gcloud builds submit \
  --tag "${IMAGE_URI}" \
  --project="${GCP_PROJECT_ID}" \
  .

echo "[4/4] Deploying to Cloud Run (${GCP_REGION})..."
gcloud run deploy "${SERVICE_NAME}" \
  --image "${IMAGE_URI}" \
  --region "${GCP_REGION}" \
  --platform managed \
  --allow-unauthenticated \
  --port 8080 \
  --cpu 1 \
  --memory 1Gi \
  --min-instances 0 \
  --max-instances 5 \
  --set-env-vars "NODE_ENV=production" \
  --set-secrets "GEMINI_API_KEY=GEMINI_API_KEY:latest" \
  --project="${GCP_PROJECT_ID}"

SERVICE_URL="$(gcloud run services describe "${SERVICE_NAME}" --region="${GCP_REGION}" --project="${GCP_PROJECT_ID}" --format='value(status.url)')"
echo "Deployment complete: ${SERVICE_URL}"
