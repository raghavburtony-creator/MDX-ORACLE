#!/usr/bin/env bash
# Read-only production smoke check. Run on the VM after cropapp.service starts.
# It never reads, prints, or accepts database credentials; the service owns .env.
set -euo pipefail

base_url="${APP_URL:-http://127.0.0.1:8000}"
base_url="${base_url%/}"

health="$(curl --fail --silent --show-error --max-time 15 "$base_url/api/health")"
if ! printf '%s' "$health" | python3 -c '
import json, sys
try:
    data = json.load(sys.stdin)
except Exception:
    raise SystemExit(1)
raise SystemExit(0 if data.get("app") == "ok" and data.get("database") == "ok" else 1)
'; then
  echo "Database health check failed: /api/health did not report database=ok." >&2
  exit 1
fi

product="$(curl --fail --silent --show-error --max-time 15 "$base_url/api/check-product?q=lindane")"
if ! printf '%s' "$product" | python3 -c '
import json, sys
try:
    data = json.load(sys.stdin)
except Exception:
    raise SystemExit(1)
matches = data.get("matches", [])
is_live = data.get("mock") is False
is_banned = any(row.get("status") == "BANNED" for row in matches if isinstance(row, dict))
raise SystemExit(0 if is_live and is_banned else 1)
'; then
  echo "Product check failed: a live response did not report Lindane as BANNED." >&2
  exit 1
fi

echo "PASS: cropdb is reachable and the live product check reports Lindane as BANNED."
