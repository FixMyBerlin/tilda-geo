#!/usr/bin/env bash
# Run one topic's osm2pgsql Lua on a PBF with the Lua profiler, on a throwaway Postgres.
# Does not touch the dev stack: own network, own db container with an anonymous volume, all removed afterwards.
# Docs: processing/profiling/README.md
#
# Usage: processing/profiling/profile-topic.sh <topic> <pbf-path> [mode] [report-file]
#   mode: callbacks (default) | sample | noop
# Env:  PROFILE_IMAGE (default processing:latest), PROFILE_PSEUDO_TAGS_VOLUME (default tilda-profile-pseudotags, a frozen copy, see README),
#       PROFILE_NUMBER_PROCESSES (default 4), PROFILE_SAMPLE_EVERY (default 1000), PROFILE_KEEP_DB=1,
#       PROFILE_MIN_FREE_GB (default 30, refuses to start below), PROFILE_FINGERPRINT=<file>: row count + order-independent md5 of every output table (fingerprint.sql)
set -euo pipefail

topic=${1:?topic}
pbf=${2:?pbf path}
mode=${3:-callbacks}
report=${4:-}
image=${PROFILE_IMAGE:-processing:latest}
pseudo_tags_volume=${PROFILE_PSEUDO_TAGS_VOLUME:-tilda-profile-pseudotags}
processing_dir=$(cd "$(dirname "$0")/.." && pwd)
pbf_dir=$(cd "$(dirname "$pbf")" && pwd)
pbf_name=$(basename "$pbf")
run_id=tilda-profile-$$
network=$run_id
db=$run_id-db

cleanup() {
  if [ "${PROFILE_KEEP_DB:-0}" != 1 ]; then
    docker rm -fv "$db" >/dev/null 2>&1 || true
    docker network rm "$network" >/dev/null 2>&1 || true
  fi
}
trap cleanup EXIT

free_gb=$(df -g / | awk 'NR == 2 {print $4}')
if [ "$free_gb" -lt "${PROFILE_MIN_FREE_GB:-30}" ]; then
  echo "Only ${free_gb} GB free on /, stopping (PROFILE_MIN_FREE_GB=${PROFILE_MIN_FREE_GB:-30})" >&2
  exit 1
fi

mkdir -p "$processing_dir/node_modules" # mount point for the packages of the image
docker network create "$network" >/dev/null
docker run -d --name "$db" --network "$network" --shm-size=1g \
  -e POSTGRES_PASSWORD=profile -e POSTGRES_USER=postgres -e POSTGRES_DB=postgres \
  -v /var/lib/postgresql/data \
  ghcr.io/baosystems/postgis:17-3.5 \
  -c shared_buffers=1GB -c maintenance_work_mem=1GB -c wal_level=minimal -c max_wal_senders=0 \
  -c fsync=off -c synchronous_commit=off -c full_page_writes=off -c checkpoint_timeout=60min -c max_wal_size=10GB >/dev/null
# Over TCP: during its setup Postgres listens on the socket only, then restarts
until docker exec "$db" pg_isready -h 127.0.0.1 -U postgres -d postgres >/dev/null 2>&1; do sleep 1; done
docker exec "$db" psql -qU postgres -d postgres -c 'CREATE EXTENSION IF NOT EXISTS postgis; CREATE EXTENSION IF NOT EXISTS btree_gist;' >/dev/null

report_in_container=
report_mount=()
if [ -n "$report" ]; then
  report_dir=$(cd "$(dirname "$report")" && pwd)
  report_in_container=/profile-out/$(basename "$report")
  report_mount=(-v "$report_dir:/profile-out")
fi

start=$(date +%s)
docker run --rm --network "$network" \
  -v "$processing_dir:/processing:ro" -v /processing/node_modules \
  -v "$pseudo_tags_volume:/frozen:ro" \
  -v "$pbf_dir:/pbf:ro" \
  ${report_mount[@]+"${report_mount[@]}"} \
  -w /processing \
  -e PGHOST="$db" -e PGUSER=postgres -e PGPASSWORD=profile -e PGDATABASE=postgres \
  -e PROFILE_TOPIC="$topic" -e PROFILE_MODE="$mode" -e PROFILE_REPORT="$report_in_container" \
  -e PROFILE_SAMPLE_EVERY="${PROFILE_SAMPLE_EVERY:-1000}" \
  --entrypoint sh "$image" -c '
    cp -r /frozen/pseudoTagsData /data/
    build=/processing/topics/roads_bikelanes/pseudo_tags/buildPseudoTagsFile.ts
    if [ -f "$build" ]; then bun "$build" || exit 1; fi # older code to compare with reads the CSVs
    exec osm2pgsql "$@"' osm2pgsql \
  --number-processes="${PROFILE_NUMBER_PROCESSES:-4}" --create --output=flex --extra-attributes \
  --style=/processing/profiling/profile_style.lua --log-level=info "/pbf/$pbf_name"
end=$(date +%s)
echo "wall time with pseudo tags build: $((end - start))s ($topic, $mode, $pbf_name)"
[ "${PROFILE_KEEP_DB:-0}" = 1 ] && echo "kept db container: $db (network $network)"

if [ -n "${PROFILE_FINGERPRINT:-}" ]; then
  docker exec -i "$db" psql -qAtU postgres -d postgres < "$processing_dir/profiling/fingerprint.sql" > "$PROFILE_FINGERPRINT"
  echo "fingerprint: $PROFILE_FINGERPRINT"
fi
