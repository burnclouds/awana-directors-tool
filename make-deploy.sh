#!/bin/sh
# Build the live or playtest app locally, with only code, app assets and invented demo files.
# Usage: sh make-deploy.sh <live|playtest> [--allow-detached]
#        AWANA_SCRATCH_TASK=<task> sh make-deploy.sh <live|playtest> --scratch <dir>
set -e
cd "$(dirname "$0")"
unset GIT_DIR GIT_WORK_TREE

refuse() {
  printf 'STOP: %s; deploy/ was not touched\n' "$1" >&2
  exit 1
}
usage() {
  cat >&2 <<'EOF'
STOP: say which channel to build: live or playtest; deploy/ was not touched
Usage: sh make-deploy.sh <live|playtest> [--allow-detached]
       AWANA_SCRATCH_TASK=<task> sh make-deploy.sh <live|playtest> --scratch <dir>
EOF
  exit 1
}
channel=${1-}
case "$channel" in live|playtest) shift ;; *) usage ;; esac
mode=normal
case "$#:${1-}" in
  0:) ;;
  1:--allow-detached) mode=detached ;;
  2:--scratch) [ -n "$2" ] || usage; mode=scratch ;;
  *) usage ;;
esac
target=deploy
[ "$channel" = live ] || target=deploy/playtest

repo=$(pwd -P)
toplevel=$(git rev-parse --show-toplevel 2>/dev/null) || toplevel=
plain_copy=no
if [ "$toplevel" != "$repo" ]; then
  [ "$mode" = normal ] || usage
  plain_copy=yes
  # Prevent stamp-source.sh from discovering an enclosing checkout.
  GIT_CEILING_DIRECTORIES=$(dirname "$repo")
  export GIT_CEILING_DIRECTORIES
  echo "NOTE: plain copy; building $channel from the explicit channel argument only"
elif branch_ref=$(git symbolic-ref -q HEAD); then
  branch=${branch_ref#refs/heads/}
  [ "$mode" != detached ] || usage
  case "$branch" in
    public|main|playtest)
      [ "$mode" = normal ] || usage
      case "$branch:$channel" in
        public:live|main:live|playtest:playtest) ;;
        *) refuse "the $channel channel is not built on branch $branch" ;;
      esac ;;
    *) [ "$mode" = scratch ] || refuse 'a feature branch builds only to a scratch folder' ;;
  esac
else
  [ "$mode" != scratch ] || usage
  [ "$mode" = detached ] || refuse 'HEAD is detached; check out the channel branch or use --allow-detached'
  detached_sha=$(git rev-parse --verify HEAD 2>/dev/null) || refuse 'detached HEAD requires a full commit SHA'
  case "$detached_sha" in *[!0-9a-f]*) refuse 'detached HEAD requires a full commit SHA' ;; esac
  [ "${#detached_sha}" -eq 40 ] || refuse 'detached HEAD requires a full commit SHA'
fi

scratch_path_error() {
  refuse 'the scratch folder must be outside deploy/ and all checkouts, with no linked or special output entries'
}
overlaps_scratch() {
  case "$target/" in "$1/"*) return 0 ;; esac
  case "$1/" in "$target/"*) return 0 ;; esac
  [ "$target" = / ] || [ "$1" = / ]
}
scratch_marker=.awana-scratch-task
write_task_marker() {
  printf '%s\n%s\n' "$scratch_checkout" "$scratch_task"
}
new_scratch=no
if [ "$mode" = scratch ]; then
  case "$branch" in ''|*[!A-Za-z0-9._/-]*) refuse 'the feature branch name cannot be stamped safely' ;; esac
  short_sha=$(git rev-parse --short HEAD 2>/dev/null) || refuse 'a scratch build requires a short HEAD SHA'
  case "$short_sha" in ''|*[!0-9a-f]*) refuse 'a scratch build requires a short HEAD SHA' ;; esac
  scratch_task=${AWANA_SCRATCH_TASK-}
  [ -n "$scratch_task" ] || refuse 'set AWANA_SCRATCH_TASK to the task name'
  # Bind reuse to the same checkout without recording its filesystem path.
  scratch_checkout=$(stat -c '%d:%i' "$repo") || scratch_path_error
  target=$(realpath -m -- "$2") || scratch_path_error
  overlaps_scratch "$repo" && scratch_path_error
  for deployed in deploy deploy/app deploy/playtest deploy/playtest/app; do
    protected=$(realpath -m -- "$repo/$deployed") || scratch_path_error
    overlaps_scratch "$protected" && scratch_path_error
  done

  # Git distinguishes an enclosing checkout from a stray .git directory.
  ancestor=$target
  while [ ! -d "$ancestor" ]; do ancestor=$(dirname "$ancestor"); done
  if git -C "$ancestor" rev-parse --show-toplevel >/dev/null 2>&1; then scratch_path_error; fi
  if [ -e "$target" ]; then
    [ -d "$target" ] || scratch_path_error
    marker="$target/$scratch_marker"
    if [ ! -f "$marker" ] || [ -L "$marker" ] || [ "$(stat -c '%h' "$marker")" != 1 ] ||
      ! write_task_marker | cmp -s - "$marker"; then
      refuse 'this task requires a new scratch folder for this checkout'
    fi
    unsafe=$(find "$target" \( -name .git -o ! \( -type d -o -type f \) -o \( -type f -links +1 \) \) -print -quit) || scratch_path_error
    [ -z "$unsafe" ] || scratch_path_error
  else
    new_scratch=yes
  fi
fi
# A changed .js or .html file must carry a new version number, so the Debug tab can tell what is running.
ver() { case "$1" in *.js) head -1 "$1" | sed -n "s/.*= '\([^']*\)';.*/\1/p";; *.html) sed -n 's/.*name="app-version" content="\([^"]*\)".*/\1/p' "$1" | head -1;; esac; }
# The published index.html names every script and style with ?v=<app version>, so a new version is fetched fresh instead of coming from the browser's cache (this is what lets the app's "Update now" load the new code).
stamp() { v=$(ver "$1"); sed -E "s/(src|href)=\"([A-Za-z0-9_.-]+\.(js|css))\"/\1=\"\2?v=$v\"/g" "$1"; }
# The scripts are minified (dev/tools/minify.js, terser from node_modules: run "npm install" here once). Line 1 of each script, the version registration, is kept as written.
[ -d node_modules/terser ] || { echo 'STOP: terser is not installed. Run "npm install" in this folder first.'; exit 1; }
build=$(mktemp -d); trap 'rm -rf "$build"' EXIT
mkdir -p "$build/app" "$build/source"
# Strip playtest hooks before the live build so existing release files stay byte-for-byte the same.
live_source() { sed -E '/^[[:space:]]*\/\/ BEGIN PLAYTEST$/,/^[[:space:]]*\/\/ END PLAYTEST$/d; s@ /\* PLAYTEST: ([^*]|\*[^/])* \*/@@g' "$1"; }
if [ "$channel" = live ]; then
  # Keep forbidden nested JS names visible to the live candidate check.
  rsync -a --exclude test/ --exclude playtest/ --include playtest.js --include build-channel.js --exclude '*.js' dev/app/ "$build/app/"
else
  rsync -a --exclude test/ --exclude playtest/ --exclude '*.js' dev/app/ "$build/app/"
fi
if [ "$mode" = scratch ]; then
  unsafe=$(find "$build/app" ! \( -type d -o -type f \) -print -quit) || scratch_path_error
  [ -z "$unsafe" ] || scratch_path_error
fi
for f in dev/app/*.js dev/app/*.html; do
  src="$build/source/$(basename "$f")"
  if [ "$channel" = playtest ]; then
    sed -E 's@/\* PLAYTEST: (([^*]|\*[^/])*) \*/@\1@g' "$f" > "$src"
  else
    live_source "$f" > "$src"
  fi
done
if [ "$channel" = playtest ]; then
  playtest_suffix=-playtest.3
  cp dev/app/playtest/playtest.js "$build/source/"
  printf '%s\n' "(this.AwanaVersions = this.AwanaVersions || {})['build-channel.js'] = '1.0.0';" "this.AwanaBuildChannel = 'playtest';" > "$build/source/build-channel.js"
  sed -i -e "s/\(name=\"app-version\" content=\"[^\"]*\)\"/\1$playtest_suffix\"/" \
    -e '/<script src="app.js"><\/script>/i <script src="build-channel.js"></script>\n<script src="playtest.js"></script>' \
    -e '/id="saveSplit"/a\    <span id="playtestFile" aria-live="polite"></span>' \
    "$build/source/index.html"
  for f in app.js app-drive.js app-season.js app-tools.js app-update.js calendar.js calendar-safety.js drive.js reports.js reports-season.js season.js; do
    sed -i "1s/';$/$playtest_suffix';/" "$build/source/$f"
  done
fi
cp "$build/source/"*.html "$build/app/"
[ -f version-history.html ] && cp version-history.html "$build/app/version-history.html"      # the version history page lives in the project root (one copy); it is published with the app
if [ "$channel" = live ]; then
  banned=$(find "$build/app" "$build/source" \( -name playtest.js -o -name build-channel.js \) -print -quit)
  [ -z "$banned" ] || refuse "playtest file in the live build: $(basename "$banned")"
fi
node dev/tools/backlog-html.js "$build/app/backlog.html"
for f in "$build/source/"*.js; do [ "$(basename "$f")" = sw.js ] && continue; node dev/tools/minify.js "$f" "$build/app/$(basename "$f")"; done      # sw.js is a template, written below
stale=""; changed=n
for f in "$build/source/"*.js "$build/source/"*.html; do
  [ "$(basename "$f")" = sw.js ] && continue      # the service worker's version is its release (below), not a line in the file
  b="$build/app/$(basename "$f")"; d="$target/app/$(basename "$f")"
  if [ -f "$d" ]; then
    case "$f" in *.html) same=$([ "$(stamp "$f")" = "$(grep -Ev 'name="app-(source|build-kind|detached)"' "$d")" ] && echo y || echo n);; *) same=$({ cmp -s "$b" "$d" || cmp -s "$f" "$d"; } && echo y || echo n);; esac      # a copy from before minifying is the dev file itself: unchanged too. Build metadata is added at deploy time and is ignored in the HTML check.
    if [ "$same" = n ] && [ "$(basename "$f")" != drive-config.js ]; then changed=y; fi      # drive-config.js is replaced by the real one below; it is compared separately
    if [ "$same" = n ] && [ "$(ver "$f")" = "$(ver "$d")" ]; then stale="$stale $(basename "$f") (still $(ver "$f"))"; fi
  else changed=y      # a new script or page
  fi
done
if [ -n "$stale" ]; then if [ -n "$playtest_suffix" ]; then echo "NOTE (playtest build only, live root unchanged): version not bumped:$stale"; else echo "STOP: changed but the version number was not bumped:$stale"; exit 1; fi; fi
# Candidate checks run before output is written. The final scan checks the written output.
bad=$(find "$build/app" -type f ! \( -name '*.js' -o -name '*.html' -o -name '*.css' -o -name manifest.json -o -name 'icon*.png' -o -name icon.svg \))      # the web app manifest and its icons are allowed (PWA)
if [ -n "$bad" ]; then echo "STOP: non-code files in the build (deploy/ was not touched):"; echo "$bad"; exit 1; fi
for f in dev/test-data/*.json dev/test-data/*.csv; do
  [ -f "$f" ] || continue
  case "$(basename "$f")" in *TEST*) ;; *) echo "STOP: $f is not marked TEST, so it is not copied to deploy/app/try/"; exit 1;; esac
done
data=$(ls dev/test-data/*.json 2>/dev/null | sort | tail -n 1)
if [ -n "$data" ] && ! node -e 'process.exit(JSON.parse(require("fs").readFileSync(process.argv[1], "utf8")).fake === true ? 0 : 1)' "$data" 2>/dev/null; then
  echo "STOP: $data is not marked \"fake\": true, so it is not copied to deploy/app/try/"; exit 1
fi
# The release id: app version + build. A build that differs from what is deployed must carry a new one, or phones keep the old release (the service worker caches per release).
rel="$(sed -n 's/.*name="app-version" content="\([^"]*\)".*/\1/p' "$build/source/index.html" | head -1)+$(sed -n 's/.*name="app-build" content="\([^"]*\)".*/\1/p' "$build/source/index.html" | head -1)"
case "$target" in /*) compare_target=$target ;; *) compare_target="$repo/$target" ;; esac
other=$(cd "$build/app" && find . -type f ! -name '*.js' ! -name '*.html' | while IFS= read -r f; do cmp -s "$f" "$compare_target/app/$f" || echo "$f"; done)      # styles, fonts, manifest, icons: new or different
gone=$(cd "$target/app" 2>/dev/null && find . -type f ! -path './try/*' ! -name sw.js ! -name drive-config.js | while IFS= read -r f; do [ -f "$build/app/$f" ] || echo "$f"; done || true)      # deployed files that dev no longer has (none on a first deploy)
[ -n "$other$gone" ] && changed=y
cmp -s "$build/app/backlog.html" "$target/app/backlog.html" || changed=y
[ -f deploy-config/drive-config.js ] && [ -f "$target/app/drive-config.js" ] && ! cmp -s deploy-config/drive-config.js "$target/app/drive-config.js" && changed=y
old=$(sed -n "s/.*const RELEASE = '\([^']*\)'.*/\1/p" "$target/app/sw.js" 2>/dev/null | head -1)
if [ "$changed" = y ] && [ -n "$old" ] && [ "$old" = "$rel" ]; then echo "STOP: files changed but app-version and app-build are unchanged (release $rel). Bump app-version in dev/app/index.html."; exit 1; fi
if [ "$new_scratch" = yes ]; then
  mkdir -p "$(dirname "$target")"
  mkdir "$target"
  write_task_marker > "$target/$scratch_marker"
fi
mkdir -p "$target/app"
rsync -a --delete "$build/app/" "$target/app/"
stamp "$build/source/index.html" > "$target/app/index.html"
if [ "$plain_copy" = yes ]; then
  sh dev/tools/stamp-source.sh "$target/app/index.html" .
elif [ "$channel" = live ]; then
  git diff --name-only HEAD -- dev/app > "$build/changed" 2>/dev/null || : > "$build/changed"      # outside a git checkout (a test copy) there is no HEAD to compare with
  source_changes=clean
  while IFS= read -r f; do
    case "$f" in
      dev/app/playtest/*) continue ;;
      dev/app/*.js|dev/app/*.html)
        if [ -f "$f" ] && git show "HEAD:$f" > "$build/head-file" 2>/dev/null; then
          live_source "$f" > "$build/live-file"
          live_source "$build/head-file" > "$build/live-head"
          if cmp -s "$build/live-file" "$build/live-head"; then continue; fi
        fi ;;
    esac
    source_changes=dirty
    break
  done < "$build/changed"
  sh dev/tools/stamp-source.sh "$target/app/index.html" . "$source_changes"
else
  sh dev/tools/stamp-source.sh "$target/app/index.html" .
fi      # N9 point 7: the source commit (+changes if dev/app is not committed)
case "$mode" in
  scratch) sed -i "\|name=\"app-source\"|a <meta name=\"app-build-kind\" content=\"feature:$branch@$short_sha\">" "$target/app/index.html" ;;
  detached) sed -i "\|name=\"app-source\"|a <meta name=\"app-detached\" content=\"$detached_sha\">" "$target/app/index.html" ;;
esac
# The published copy has the real Google Drive settings (deploy-config/drive-config.js); dev/app/drive-config.js stays empty so development and the tests never reach Google.
[ -f deploy-config/drive-config.js ] && cp deploy-config/drive-config.js "$target/app/drive-config.js"
printf '<!doctype html><meta charset="utf-8"><meta http-equiv="refresh" content="0; url=app/index.html"><title>Gonkulator</title><a href="app/index.html">Open the app</a>\n' > "$target/index.html"
# The invented club for "Try it out": only the anonymized test set, and only files that say TEST in their names (the app then treats them as test data).
mkdir -p "$target/app/try"
data=$(ls dev/test-data/*.json 2>/dev/null | sort | tail -n 1)
csvs=$(ls dev/test-data/*.csv 2>/dev/null | sort)
{ [ -n "$data" ] && echo "$data"; [ -n "$csvs" ] && echo "$csvs"; } | while IFS= read -r f; do
  case "$(basename "$f")" in *TEST*) cp "$f" "$target/app/try/";; *) echo "STOP: $f is not marked TEST, so it is not copied to deploy/app/try/"; exit 1;; esac
done
if [ -n "$data" ]; then
  exp=$(echo "$csvs" | head -n 1 | xargs -d '\n' -r -n1 basename); imp=$(echo "$csvs" | tail -n 1 | xargs -d '\n' -r -n1 basename)
  [ "$exp" = "$imp" ] && imp=""
  printf '{"data":"%s","export":"%s","import":"%s"}\n' "$(basename "$data")" "$exp" "$imp" > "$target/app/try/manifest.json"
fi
# The service worker (plan item 2): its release is this app version and build, and it keeps every file of this deploy except try/ (the sample club, fetched as it is).
# index.html is in the list too, as the page the app opens to when offline.
list=$(cd "$target/app" && find . -type f ! -path './try/*' ! -name sw.js | sed 's#^\./##' | sort)
json=$(printf '%s\n' "$list" | node -e 'const l=require("fs").readFileSync(0,"utf8").split("\n").filter(Boolean);process.stdout.write(JSON.stringify(l))')
cache_prefix=awana-shell-
[ "$channel" = live ] || cache_prefix=awana-playtest-shell-
case "$mode:$channel" in
  scratch:live) cache_prefix=awana-feature-shell- ;;
  scratch:playtest) cache_prefix=awana-feature-playtest-shell- ;;
esac
sed -e "s|awana-shell-|$cache_prefix|g" -e "s|__RELEASE__|$rel|" -e "s|__SHELL__|$json|" dev/app/sw.js > "$target/app/sw.js"
# Use paths relative to the target so scratch names are never interpreted as find patterns.
scan_prune=./playtest
marker_path=
if [ "$mode" = scratch ]; then
  scan_prune=
  marker_path="./$scratch_marker"
fi
bad=$(cd "$target" && find . -path "$scan_prune" -prune -o -type f ! -path "$marker_path" ! -path './app/try/*' ! \( -name '*.js' -o -name '*.html' -o -name '*.css' -o -name manifest.json -o -name 'icon*.png' -o -name icon.svg \) -print)
[ -d "$target/app/try" ] && bad="$bad$(find "$target/app/try" -type f ! \( -name '*TEST*.json' -o -name '*TEST*.csv' -o -name manifest.json \))"
if [ -n "$bad" ]; then echo "STOP: non-code files in deploy/:"; echo "$bad"; exit 1; fi

list_output() {
  if [ "$mode" = scratch ]; then
    files=$(find "$target" -type f -print) || return 1
  else
    files=$(find "$target" -path "$target/playtest" -prune -o -type f -print) || return 1
  fi
  printf '%s\n' "$files" | sort
}
if [ "$mode" = detached ]; then
  list_output
  handoff=docs/handoff.md
  record_detached() {
    mkdir -p docs || return 1
    if [ ! -e "$handoff" ]; then touch "$handoff" || return 1; fi
    [ -f "$handoff" ] || return 1
    day=$(date -u +%F) || return 1
    # Append a section when the last heading is not the detached-build log.
    heading=$(sed -n '/^# /p; /^## /p' "$handoff" | tail -1)
    if [ "$heading" != '## Detached builds' ]; then
      printf '\n## Detached builds\n\n' >> "$handoff" || return 1
    elif [ -n "$(tail -c 1 "$handoff")" ]; then
      printf '\n' >> "$handoff" || return 1
    fi
    printf '%s detached build: channel=%s sha=%s\n' "$day" "$channel" "$detached_sha" >> "$handoff"
  }
  if ! record_detached; then
    echo 'STOP: could not write the detached build record to docs/handoff.md' >&2
    exit 1
  fi
  echo "$target/ refreshed"
else
  echo "$target/ refreshed:"
  list_output
fi
if [ "$mode" = scratch ]; then
  echo "NOTE: feature-branch build of $channel in $target; not for deploy/"
fi
