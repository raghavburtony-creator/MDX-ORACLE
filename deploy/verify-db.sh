#!/usr/bin/env bash
# Read-only production smoke check. Run on the VM after cropapp.service starts.
# The checks live in backend/production_smoke.py (one place): /api/health must say
# database=ok and /api/check-product?q=lindane must be a live (mock=false) BANNED Lindane.
# It never reads, prints, or accepts database credentials; the service owns .env.
set -euo pipefail

app="${APP_DIR:-/opt/cropapp}"
cd "$app"
exec "$app/.venv/bin/python" -B -m backend.production_smoke "$@"
