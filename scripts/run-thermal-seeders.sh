#!/usr/bin/env bash
set -u

cd /opt/rasadyar-padafand || exit 1

set -a
. ./.env
set +a

export UPSTASH_REDIS_REST_URL="http://127.0.0.1:8079"
export UPSTASH_REDIS_REST_TOKEN="${REDIS_TOKEN}"
export UPSTASH_ALLOW_INSECURE_HTTP="true"

echo "===== $(date -Is) FIRE DETECTIONS ====="
timeout 900 node scripts/seed-fire-detections.mjs || echo "FIRE DETECTIONS FAILED"

echo "===== $(date -Is) THERMAL ESCALATION ====="
timeout 300 node scripts/seed-thermal-escalation.mjs || echo "THERMAL ESCALATION FAILED"

echo "===== $(date -Is) DONE ====="
