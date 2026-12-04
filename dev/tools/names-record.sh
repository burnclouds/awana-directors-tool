#!/bin/sh
# Records a names check for the current HEAD, so a push hook can require one before publishing.
# Usage: AWANA_REAL_DATA=<path to the owner's real data file, outside the repository> sh dev/tools/names-record.sh
# The check prints file and line numbers only. The record is a single line "<sha> <UTC time>" in the git dir.
set -e
: "${AWANA_REAL_DATA:?set AWANA_REAL_DATA to the real data file path (outside the repository)}"
head=$(git rev-parse HEAD)
if ! out=$(node dev/tools/check-docs-for-names.js "$AWANA_REAL_DATA" 2>&1); then
  echo "$out" | tail -5 >&2
  echo "names check did not pass; no record written" >&2
  exit 1
fi
rec=$(git rev-parse --git-path awana-names-record)
printf '%s %s\n' "$head" "$(date -u +%Y-%m-%dT%H:%MZ)" > "$rec"
echo "names record written for $head"
echo "$out" | tail -1 | cut -c1-160
