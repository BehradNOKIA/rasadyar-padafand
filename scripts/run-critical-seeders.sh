#!/usr/bin/env bash
set -u

cd /opt/rasadyar-padafand || exit 1

set -a
. ./.env
set +a

export UPSTASH_REDIS_REST_URL="http://127.0.0.1:8079"
export UPSTASH_REDIS_REST_TOKEN="${REDIS_TOKEN}"
export UPSTASH_ALLOW_INSECURE_HTTP="true"

echo "===== $(date -Is) HORMUZ ====="
timeout 300 node scripts/seed-hormuz.mjs || echo "HORMUZ FAILED"

echo "===== $(date -Is) ENERGY ====="
timeout 300 node scripts/seed-energy-disruptions.mjs || echo "ENERGY FAILED"

echo "===== $(date -Is) DONE ====="
