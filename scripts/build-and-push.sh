#!/usr/bin/env bash
# Build WoL Manager images and push them to the private registry.
#
# Usage:
#   ./scripts/build-and-push.sh
#   IMAGE_TAG=2026.12.04 ./scripts/build-and-push.sh
#   PLATFORM=linux/arm64 ./scripts/build-and-push.sh
#   PUSH_POSTGRES=0 ./scripts/build-and-push.sh
#
# The script pushes:
#   <registry>/wol-manager-api:<tag>
#   <registry>/wol-manager-api:latest
#   <registry>/wol-manager-frontend:<tag>
#   <registry>/wol-manager-frontend:latest
#   <registry>/wol-manager-postgres:15-alpine   (unless PUSH_POSTGRES=0)
#
# Docker must already be logged in to the registry:
#   docker login registry.softeng.pmf.kg.ac.rs

set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"

REGISTRY="${REGISTRY:-registry.softeng.pmf.kg.ac.rs}"
IMAGE_TAG="${IMAGE_TAG:-$(git -C "$ROOT_DIR" rev-parse --short HEAD 2>/dev/null || date +%Y%m%d-%H%M)}"
PLATFORM="${PLATFORM:-linux/amd64}"
PUSH_LATEST="${PUSH_LATEST:-1}"
PUSH_POSTGRES="${PUSH_POSTGRES:-1}"

API_IMAGE="${REGISTRY}/wol-manager-api"
FRONTEND_IMAGE="${REGISTRY}/wol-manager-frontend"
POSTGRES_IMAGE="${REGISTRY}/wol-manager-postgres"
POSTGRES_TAG="15-alpine"

if [ -z "$IMAGE_TAG" ]; then
  echo "ERROR: IMAGE_TAG is empty." >&2
  exit 1
fi

echo "============================================================"
echo " WoL Manager - build and push"
echo " Registry:  $REGISTRY"
echo " Image tag: $IMAGE_TAG"
echo " Platform:  $PLATFORM"
echo "============================================================"

build_and_push() {
  local context="$1"
  local image="$2"
  local extra_args=("${@:3}")

  local tags=(-t "${image}:${IMAGE_TAG}")
  if [ "$PUSH_LATEST" = "1" ]; then
    tags+=(-t "${image}:latest")
  fi

  echo
  echo ">>> Building and pushing: ${image}"
  docker buildx build \
    --platform "$PLATFORM" \
    --pull \
    "${tags[@]}" \
    --push \
    "${extra_args[@]}" \
    "$context"
}

build_and_push "$ROOT_DIR/backend" "$API_IMAGE"

build_and_push \
  "$ROOT_DIR/angular-frontend" \
  "$FRONTEND_IMAGE" \
  --build-arg BACKEND_HOST=backend

if [ "$PUSH_POSTGRES" = "1" ]; then
  echo
  echo ">>> Mirroring PostgreSQL runtime image to: ${POSTGRES_IMAGE}:${POSTGRES_TAG}"
  if docker pull --platform "$PLATFORM" "postgres:${POSTGRES_TAG}" \
    && docker tag "postgres:${POSTGRES_TAG}" "${POSTGRES_IMAGE}:${POSTGRES_TAG}" \
    && docker push "${POSTGRES_IMAGE}:${POSTGRES_TAG}"; then
    echo "PostgreSQL image mirrored."
  else
    echo "WARNING: PostgreSQL mirror failed." >&2
    echo "Set POSTGRES_IMAGE=postgres:${POSTGRES_TAG} in .env instead." >&2
  fi
fi

cat <<EOF

============================================================
Push completed.

Use this in the server .env:

  REGISTRY=$REGISTRY
  IMAGE_TAG=$IMAGE_TAG
  POSTGRES_IMAGE=${POSTGRES_IMAGE}:${POSTGRES_TAG}

Then on the server:

  docker login $REGISTRY
  docker compose -f docker-compose.registry.yml pull
  docker compose -f docker-compose.registry.yml up -d

For a rollback, set IMAGE_TAG to an older pushed tag and repeat
the pull/up commands. The database volume is not touched.
============================================================
EOF
