#!/bin/sh
# Run the dev/app/test/*.test.js files and summarize. Exit 0 only if no file failed.
# Usage: sh dev/tools/run-tests.sh [--node-only] [--changed] [name-filter]
#   --node-only   skip the browser (Playwright) tests
#   --changed     the node tests (no browser) plus the browser tests that name a file changed since the last commit
#   name-filter   only files whose name contains this text
#   JOBS=n        tests at once (default 4). Each test starts its own browser, so raise it only if the machine has the room.
#   PROGRESS=path where test starts, ends and heartbeats are written (default: a file in the run's temporary folder, printed first).
#   While it runs: a line per test that starts and finishes, and a heartbeat every 30 s listing what is still running (a test over 120 s is marked slow).
# Browser tests need Playwright: set NODE_PATH to a node_modules that holds it. When it does not resolve they are
# reported "SKIP (no playwright)". Tests that need real files print "SKIP: needs real files" and count as a skip.
here=$(cd "$(dirname "$0")" && pwd)
app="$here/../app"
repo="$here/../.."
nodeonly=0; changed=0; filter=""
for a in "$@"; do
  case "$a" in --node-only) nodeonly=1 ;; --changed) changed=1 ;; *) filter="$a" ;; esac
done
JOBS=${JOBS:-4}
have_pw=0
(cd "$app" && node -e "require('playwright')" >/dev/null 2>&1) && have_pw=1
out=$(mktemp -d)
keep=$(mktemp -d)      # failed files' logs are copied here by run-one-test.sh and survive the run (the per-file logs in $out are deleted at exit)
trap 'rm -rf "$out"; rmdir "$keep" 2>/dev/null' EXIT
export PROGRESS="${PROGRESS:-$out/progress.log}"
: > "$PROGRESS"
echo "progress: $PROGRESS (tail -f it from another window to follow the run)"
t_start=$(date +%s)
heartbeat() {
  hb_done=$(ls "$out"/*.res 2>/dev/null | wc -l)
  hb_elapsed=$(( $1 - t_start ))
  printf '[%s] heartbeat: %s/%s done, %sm%ss elapsed; running:%s\n' \
    "$(date +%H:%M:%S)" "$hb_done" "$total" "$(( hb_elapsed / 60 ))" "$(( hb_elapsed % 60 ))" "$2" |
    tee -a "$PROGRESS"
}

files=$(cd "$app/test" && ls *.test.js | grep -F -- "$filter")
if [ "$changed" = 1 ]; then
  # Files changed since the last commit, under dev/app (edited, staged or new). A test is picked when its source names one of them.
  changed_files=$( (cd "$repo" && git diff --name-only HEAD -- dev/app; git ls-files --others --exclude-standard dev/app) | sed 's|.*/||' | grep -E '\.js$|\.html$|\.css$' | sort -u)
  if [ -z "$changed_files" ]; then echo "--changed: nothing changed under dev/app since the last commit"; echo "-- 0 ok, 0 skipped, 0 failed"; exit 0; fi
  picked=""
  for f in $files; do
    # Node tests (no browser) always run: they are quick and cover the data and logic.
    if ! grep -q "require('playwright')\|require(\"playwright\")\|lib/app-page" "$app/test/$f" 2>/dev/null; then picked="$picked $f"; continue; fi
    for c in $changed_files; do
      if grep -q -F -- "$c" "$app/test/$f" 2>/dev/null; then picked="$picked $f"; break; fi
    done
  done
  files=$(echo $picked | tr ' ' '\n' | sort -u)
  echo "--changed: $(echo $changed_files | wc -w) changed file(s), $(echo $files | wc -w) test(s) name them"
fi
total=$(echo $files | wc -w)
export app out keep have_pw nodeonly

serial_files=""
parallel_files=""
for f in $files; do
  case "$f" in
    make-deploy-channel.test.js|make-deploy-channel-2.test.js|make-deploy-channel-3.test.js|make-deploy-transaction-3.test.js|make-deploy-transaction-4.test.js|make-deploy-transaction-5.test.js) serial_files="$serial_files $f" ;;
    *) parallel_files="$parallel_files $f" ;;
  esac
done

if [ -n "$parallel_files" ]; then
  # Worker pool: JOBS tests at a time, a new one starts as soon as one finishes (no waiting for a whole batch).
  printf '%s\n' $parallel_files | xargs -P "$JOBS" -I{} sh "$here/run-one-test.sh" "$app" "$out" "$nodeonly" "$have_pw" {} &
  pool=$!
  last_hb=$(date +%s)
  while kill -0 "$pool" 2>/dev/null; do
    # Poll every 2 s so the sweep ends promptly; print a heartbeat only every 30 s.
    sleep 2
    kill -0 "$pool" 2>/dev/null || break
    now=$(date +%s)
    [ $(( now - last_hb )) -ge 30 ] || continue
    last_hb=$now
    running=""
    for r in "$out"/*.run; do
      started=$(cat "$r" 2>/dev/null) || continue
      [ -n "$started" ] || continue
      name=$(basename "$r" .run); age=$(( now - started ))
      if [ "$age" -gt 120 ]; then running="$running $name(slow ${age}s)"; else running="$running $name(${age}s)"; fi
    done
    heartbeat "$now" "${running:- none}"
  done
  wait "$pool" 2>/dev/null
fi
for sf in $serial_files; do
  heartbeat "$(date +%s)" " $sf(0s)"
  sh "$here/run-one-test.sh" "$app" "$out" "$nodeonly" "$have_pw" "$sf"
done

ok=0; fail=0; skip=0
for f in $files; do
  r=$(cat "$out/$f.res" 2>/dev/null || echo "FAIL|no result")
  status=${r%%|*}; detail=${r#*|}
  printf '%-5s %s  %s\n' "$status" "$f" "$detail"
  if [ "$status" = FAIL ]; then
    echo "      log: $keep/$f.log"
    echo "      first failing line: $(grep -m1 -A1 '^  FAIL ' "$out/$f.log" 2>/dev/null | tr '\n' ' ' || true)"
  fi
  case "$status" in ok) ok=$((ok + 1)) ;; SKIP) skip=$((skip + 1)) ;; *) fail=$((fail + 1)) ;; esac
done
echo "-- $ok ok, $skip skipped, $fail failed  ($(( ($(date +%s) - t_start) / 60 ))m$(( ($(date +%s) - t_start) % 60 ))s)"
[ "$fail" = 0 ] || echo "failed-file logs kept in: $keep"
# Record only a strict, unfiltered run on a clean tree, with browser tests included,
# no --changed selection, and at least one test file with every result passing.
if [ "$fail" = 0 ] && [ "$skip" = 0 ] && [ "$nodeonly" != 1 ] && [ -z "$filter" ] && [ "$changed" = 0 ] &&
  [ "$total" -gt 0 ] && [ "$ok" = "$total" ] && [ "${AWANA_STRICT_DEPLOY:-}" = 1 ] &&
  [ -z "$(git -C "$repo" status --porcelain 2>/dev/null)" ]; then
  sha=$(git -C "$repo" rev-parse HEAD 2>/dev/null) && printf '%s %s\n' "$sha" "$(date +%Y-%m-%d)" > "$(git -C "$repo" rev-parse --git-path awana-last-sweep)" && echo "-- sweep recorded for $sha (the pre-push hook skips its node run for this commit)"
fi
[ "$fail" = 0 ]
