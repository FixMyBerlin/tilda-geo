#!/bin/bash
# Starts processing with the latest OSM data, like the nightly run (processing/README.md).
# On the server in /srv; GitHub workflow "Refresh OSM Data" runs it.
set -euo pipefail
cd "$(dirname "$0")"

if [ -n "$(docker compose ps --status running --quiet processing)" ]; then
  echo "Processing is already running, try again when it is done." >&2
  exit 1
fi
docker compose down processing
SKIP_DOWNLOAD=0 docker compose up -d processing
echo "Processing started, follow it with: docker logs -f processing"
