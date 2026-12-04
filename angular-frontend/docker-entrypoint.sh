#!/bin/sh
# Runs from the official nginx image entrypoint before nginx starts.
# Picks HTTP-only or HTTPS config based on mounted certificates.
set -eu

export BACKEND_HOST="${BACKEND_HOST:-backend}"
export HTTPS_PORT="${HTTPS_PORT:-8443}"

if [ -s /etc/nginx/ssl/cert.pem ] && [ -s /etc/nginx/ssl/key.pem ]; then
    template=/etc/nginx/wol-templates/https.conf.template
    echo "[wol] HTTPS enabled (cert.pem + key.pem found)"
else
    template=/etc/nginx/wol-templates/http.conf.template
    echo "[wol] HTTPS disabled (no cert.pem/key.pem in /etc/nginx/ssl)"
fi

envsubst '${BACKEND_HOST} ${HTTPS_PORT}' < "$template" > /etc/nginx/conf.d/default.conf
