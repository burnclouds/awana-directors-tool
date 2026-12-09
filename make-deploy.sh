#!/bin/sh
# Build the live or playtest app locally, with only code, app assets and invented demo files.
# Usage: sh make-deploy.sh <live|playtest> [--allow-detached]
#        AWANA_SCRATCH_TASK=<task> sh make-deploy.sh <live|playtest> --scratch <dir>
set -e
cd "$(dirname "$0")"
unset GIT_DIR GIT_WORK_TREE

refuse() {
  refused=yes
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
        public:*|main:*|playtest:playtest) ;;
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
meta() { sed -n "s/^[[:space:]]*<meta name=\"$1\" content=\"\([^\"]*\)\".*/\1/p" "$2" | head -1; }
# A changed .js or .html file must carry a new version number, so the Debug tab can tell what is running.
ver() { case "$1" in *.js) head -1 "$1" | sed -n "s/.*= '\([^']*\)';.*/\1/p";; *.html) meta app-version "$1";; esac; }
source_index=dev/app/index.html
if [ "$channel" = playtest ]; then
  candidate_version=$(meta app-candidate "$source_index")
  candidate_build=$(meta app-candidate-build "$source_index")
  printf '%s\n' "$candidate_version" | grep -Eq '^[0-9]+\.[0-9]+\.[0-9]+$' ||
    refuse 'app-candidate in dev/app/index.html must be N.N.N'
  printf '%s\n' "$candidate_build" | grep -Eq '^[1-9][0-9]{0,8}$' ||
    refuse 'app-candidate-build in dev/app/index.html must be a whole number from 1 (the playtest build)'
  playtest_suffix="-playtest.$candidate_build"
  app_version="$candidate_version$playtest_suffix"
else
  app_version=$(ver "$source_index")
  printf '%s\n' "$app_version" | LC_ALL=C grep -Eq '^[0-9]+\.[0-9]+\.[0-9]+[a-zA-Z]$' ||
    refuse 'live app-version in dev/app/index.html must be N.N.N followed by a letter'
fi
# The published index.html names every script and style with ?v=<app version>, so a new version is fetched fresh instead of coming from the browser's cache (this is what lets the app's "Update now" load the new code).
stamp() { v=$(ver "$1"); sed -E "s/(src|href)=\"([A-Za-z0-9_.-]+\.(js|css))\"/\1=\"\2?v=$v\"/g" "$1"; }
# The scripts are minified (dev/tools/minify.js, terser from node_modules: run "npm install" here once). Line 1 of each script, the version registration, is kept as written.
[ -d node_modules/terser ] || { echo 'STOP: terser is not installed. Run "npm install" in this folder first.'; exit 1; }
# The transaction directory and its output must share a filesystem.
entry() {
  [ -e "$1" ] || [ -L "$1" ]
}
kind() {
  if [ ! -L "$1" ] && [ -d "$1" ]; then echo dir
  elif [ ! -L "$1" ] && [ -f "$1" ]; then echo file
  elif entry "$1"; then echo unsafe
  else echo missing
  fi
}
boot=$(cat /proc/sys/kernel/random/boot_id) || refuse 'cannot read the boot identity'
process_start() {
  statline=$(cat "/proc/$1/stat" 2>/dev/null) || return 1
  # The command in parentheses can contain spaces and closing parentheses.
  set -- ${statline##*) }
  [ "$#" -ge 20 ] || return 1
  case "${20}" in ''|*[!0-9]*) return 1 ;; esac
  printf '%s\n' "${20}"
}
start=$(process_start "$$") || refuse 'cannot read the builder process identity'
owner="$$ $start $boot"
txn=
build=
locked=no
creating_lock=no
stale=
refused=no
uncertain=no
stage=assembly
if [ "$mode" = scratch ]; then
  cand_parent=$(dirname "$target")
  prefix=".$(basename "$target").awana-"
elif [ "$plain_copy" = yes ]; then
  cand_parent="$repo/.awana-deploy"
  prefix=
else
  cand_parent=$(git rev-parse --git-path awana-deploy) || refuse 'cannot find the worktree candidate directory'
  case "$cand_parent" in /*) ;; *) cand_parent="$repo/$cand_parent" ;; esac
  prefix=
fi
lock="$cand_parent/${prefix}lock"
guard="$lock.guard"

stale_lock() {
  [ "$(kind "$lock/owner")" = file ] || return 1
  IFS=' ' read -r pid ticks boot_id extra < "$lock/owner" || return 1
  case "$pid" in ''|0*|*[!0-9]*) return 1 ;; esac
  [ "${#pid}" -le 10 ] && [ "$pid" -le 2147483647 ] || return 1
  case "$ticks" in ''|*[!0-9]*) return 1 ;; esac
  grep -Eq '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$' <<EOF_OWNER || return 1
$boot_id
EOF_OWNER
  [ -z "$extra" ] && [ "$(cat "$lock/owner")" = "$pid $ticks $boot_id" ] || return 1
  [ "$boot_id" = "$boot" ] || return 0
  if actual=$(process_start "$pid"); then
    [ "$actual" != "$ticks" ]
  else
    [ ! -e "/proc/$pid" ] || return 1
    node -e 'try { process.kill(Number(process.argv[1]), 0); process.exit(1); }
      catch (error) { process.exit(error.code === "ESRCH" ? 0 : 1); }' "$pid"
  fi
}

# Read paths from the current checkout and the checked channel, never from journal path fields.
read_journal() {
  {
    IFS= read -r format && IFS= read -r saved_mode && IFS= read -r saved_channel &&
    IFS= read -r identity && IFS= read -r root_kind && IFS= read -r target_kind &&
    IFS= read -r app_kind && IFS= read -r index_kind && IFS= read -r docs_kind &&
    IFS= read -r handoff_kind && IFS= read -r handoff_size &&
    IFS= read -r old_app_id && IFS= read -r new_app_id &&
    IFS= read -r new_index_id && IFS= read -r tree_id &&
    ! IFS= read -r extra && [ -z "$extra" ]
  } < "$txn/swap" || return 1
  [ "$format" = awana-swap-1 ] || return 1
  case "$saved_channel" in live|playtest) ;; *) return 1 ;; esac
  saved_candidate="$txn/tree"
  case "$mode:$saved_mode:$saved_channel" in
    scratch:scratch:*) saved_target=$target ;;
    scratch:*:*|*:scratch:*) return 1 ;;
    *:normal:live|*:detached:live) saved_target="$repo/deploy" ;;
    *:normal:playtest|*:detached:playtest)
      saved_target="$repo/deploy/playtest"
      saved_candidate="$txn/tree/playtest" ;;
    *) return 1 ;;
  esac
  [ "$identity" = "$(target_identity "$saved_target")" ] || return 1
  case "$saved_mode:$saved_channel" in
    scratch:*|*:live) [ "$root_kind" = "$target_kind" ] || return 1 ;;
    *:playtest)
      case "$(kind "$repo/deploy"):$(kind "$txn/tree")" in
        dir:dir|missing:dir) ;;
        *) return 1 ;;
      esac ;;
  esac
  case "$(kind "$saved_target"):$(kind "$saved_candidate")" in
    dir:dir|dir:missing|missing:dir) ;;
    *) return 1 ;;
  esac
  case "$root_kind:$target_kind:$app_kind:$index_kind" in
    dir:dir:dir:file|dir:dir:dir:missing|dir:dir:missing:file|dir:dir:missing:missing|\
    dir:missing:missing:missing|missing:missing:missing:missing) ;;
    *) return 1 ;;
  esac
  case "$handoff_size" in ''|*[!0-9]*) return 1 ;; esac
  for id in "$new_app_id" "$new_index_id" "$tree_id"; do valid_id "$id" || return 1; done
  if [ "$app_kind" = dir ]; then valid_id "$old_app_id" || return 1
  else [ "$old_app_id" = - ] || return 1
  fi
  case "$saved_mode:$docs_kind:$handoff_kind" in
    detached:dir:file|detached:dir:dir|detached:dir:missing|detached:missing:missing|\
    normal:missing:missing|scratch:missing:missing) ;;
    *) return 1 ;;
  esac
  for marker in committed recording; do
    if entry "$txn/$marker"; then
      [ "$(kind "$txn/$marker")" = file ] &&
        [ "$(cat "$txn/$marker")" = "$marker" ] || return 1
    fi
  done
  if [ "$saved_mode" != detached ] && entry "$txn/recording"; then return 1; fi
  if entry "$txn/committed"; then
    case "$app_kind:$(kind "$txn/old-app")" in
      dir:dir) has_id "$txn/old-app" "$old_app_id" || return 1 ;;
      missing:missing) ;;
      *) return 1 ;;
    esac
    case "$index_kind:$(kind "$txn/old-index.html")" in file:file|missing:missing) ;; *) return 1 ;; esac
    [ "$(kind "$saved_target/app")" = dir ] && [ "$(kind "$saved_target/index.html")" = file ] &&
      ! entry "$saved_candidate/app" && ! entry "$saved_candidate/index.html" &&
      has_id "$saved_target/app" "$new_app_id" &&
      has_id "$saved_target/index.html" "$new_index_id" || return 1
    if [ "$saved_mode" = detached ]; then
      [ "$(kind docs)" = dir ] && [ "$(kind docs/handoff.md)" = file ] &&
        entry "$txn/recording" || return 1
    fi
  fi
}

valid_id() {
  case "$1" in *:*) ;; *) return 1 ;; esac
  case "${1%:*}:${1#*:}" in :*|*:|*:*:*|*[!0-9:]*) return 1 ;; esac
}
target_identity() {
  checksum=$(printf '%s' "$1" | sha256sum) || return 1
  printf '%s\n' "${checksum%% *}"
}
file_id() { stat -c '%d:%i' -- "$1"; }
has_id() { [ "$(file_id "$1")" = "$2" ]; }

sync_paths() {
  sync -f -- "$@"
}

rollback_handoff() {
  entry "$txn/recording" || return 0
  [ "$(kind docs)" = dir ] || [ "$(kind docs)" = missing ] || return 1
  case "$handoff_kind:$(kind docs/handoff.md)" in
    file:file)
      [ "$(stat -c %s docs/handoff.md)" -ge "$handoff_size" ] &&
        truncate -s "$handoff_size" docs/handoff.md && sync_paths docs/handoff.md docs || return 1 ;;
    missing:file) rm -- docs/handoff.md && sync_paths docs || return 1 ;;
    missing:missing|dir:dir) [ ! -d docs ] || sync_paths docs || return 1 ;;
    *) return 1 ;;
  esac
  if [ "$docs_kind" = missing ]; then
    if [ -d docs ]; then rmdir --ignore-fail-on-non-empty -- docs || return 1; fi
    sync_paths "$repo" || return 1
  fi
}

check_rollback_output() {
  if [ "$saved_mode:$target_kind" = scratch:missing ]; then
    case "$(kind "$saved_candidate"):$(kind "$saved_target")" in
      dir:*) has_id "$saved_candidate" "$tree_id"; return $? ;;
      missing:dir)
        has_id "$saved_target" "$tree_id" &&
          write_task_marker > "$build/expected-marker" &&
          cmp -s "$build/expected-marker" "$saved_target/$scratch_marker" || return 1 ;;
      *) return 1 ;;
    esac
    return 0
  fi

  case "$index_kind:$(kind "$txn/old-index.html")" in file:file|missing:missing) ;; *) return 1 ;; esac
  case "$(kind "$saved_candidate/index.html"):$(kind "$saved_target/index.html")" in
    file:file)
      [ "$index_kind" = file ] && has_id "$saved_candidate/index.html" "$new_index_id" &&
        cmp -s "$txn/old-index.html" "$saved_target/index.html" || return 1 ;;
    file:missing) has_id "$saved_candidate/index.html" "$new_index_id" || return 1 ;;
    missing:file) has_id "$saved_target/index.html" "$new_index_id" || return 1 ;;
    *) return 1 ;;
  esac
  case "$app_kind:$(kind "$txn/old-app"):$(kind "$saved_candidate/app"):$(kind "$saved_target/app")" in
    dir:missing:dir:dir)
      has_id "$saved_target/app" "$old_app_id" && has_id "$saved_candidate/app" "$new_app_id" || return 1 ;;
    dir:dir:dir:missing)
      has_id "$txn/old-app" "$old_app_id" && has_id "$saved_candidate/app" "$new_app_id" || return 1 ;;
    dir:dir:missing:dir)
      has_id "$txn/old-app" "$old_app_id" && has_id "$saved_target/app" "$new_app_id" || return 1 ;;
    missing:missing:dir:missing) has_id "$saved_candidate/app" "$new_app_id" || return 1 ;;
    missing:missing:missing:dir) has_id "$saved_target/app" "$new_app_id" || return 1 ;;
    *) return 1 ;;
  esac
}

rollback_output() {
  if [ "$saved_mode:$target_kind" = scratch:missing ]; then
    if ! entry "$saved_candidate"; then
      mv -T -- "$saved_target" "$saved_candidate" || return 1
    fi
    sync_paths "$cand_parent" "$txn"
    return $?
  fi
  if [ ! -f "$saved_candidate/index.html" ]; then
    # Move the new index back before restoring the old one, keeping the backup.
    mv -T -- "$saved_target/index.html" "$saved_candidate/index.html" || return 1
  fi
  if [ "$index_kind" = file ] && ! cmp -s "$txn/old-index.html" "$saved_target/index.html"; then
    cp -p -- "$txn/old-index.html" "$txn/restore-index.html" &&
      mv -fT -- "$txn/restore-index.html" "$saved_target/index.html" || return 1
  fi
  if [ ! -d "$saved_candidate/app" ]; then
    mv -T -- "$saved_target/app" "$saved_candidate/app" || return 1
  fi
  if [ -d "$txn/old-app" ]; then
    mv -T -- "$txn/old-app" "$saved_target/app" || return 1
  fi
  for dir in "$saved_target" "$(dirname "$saved_target")"; do
    [ -d "$dir" ] && sync_paths "$dir" || [ ! -d "$dir" ] || return 1
  done
  if [ "$target_kind" = missing ] && [ -d "$saved_target" ]; then
    rmdir --ignore-fail-on-non-empty -- "$saved_target" || return 1
  fi
  if [ "$saved_mode" != scratch ] && [ "$root_kind" = missing ] && [ -d "$repo/deploy" ]; then
    rmdir --ignore-fail-on-non-empty -- "$repo/deploy" || return 1
  fi
  sync_paths "$repo" "$saved_candidate" "$txn"
}

retire_transaction() {
  retired=$(mktemp -d "$cand_parent/${prefix}cleanup.XXXXXX") || return 1
  mv -T -- "$txn" "$retired" &&
    sync_paths "$cand_parent" &&
    rm -rf -- "$retired" || {
      printf 'STOP: cannot clean up candidate %s (cleanup path %s)\n' "$txn" "$retired" >&2
      return 1
    }
}

restore_help() {
  printf 'STOP: rollback failed at %s; journal and backups: %s\n' "$stage" "$txn" >&2
  if [ "$saved_mode:$target_kind" = scratch:missing ] && ! entry "$saved_candidate"; then
    printf 'Reverse the new scratch install: mv -T -- "%s" "%s"\n' "$saved_target" "$saved_candidate" >&2
    return
  fi
  if [ -d "$txn/old-app" ]; then
    if [ -d "$saved_target/app" ]; then
      printf 'Move the new app aside first: mv -T -- "%s/app" "%s/app"\n' "$saved_target" "$saved_candidate" >&2
    fi
    printf 'Restore the old app: mv -T -- "%s/old-app" "%s/app"\n' "$txn" "$saved_target" >&2
  fi
  if [ "$app_kind" = missing ] && ! entry "$saved_candidate/app" && [ -d "$saved_target/app" ]; then
    printf 'Move the installed app back: mv -T -- "%s/app" "%s/app"\n' "$saved_target" "$saved_candidate" >&2
  fi
  if [ -f "$txn/old-index.html" ]; then
    printf 'Restore the redirect: cp -p -- "%s/old-index.html" "%s/index.html"\n' "$txn" "$saved_target" >&2
  elif [ "$index_kind" = missing ] && ! entry "$saved_candidate/index.html" && [ -f "$saved_target/index.html" ]; then
    printf 'Move the installed redirect back: mv -T -- "%s/index.html" "%s/index.html"\n' "$saved_target" "$saved_candidate" >&2
  fi
  if entry "$txn/recording" && [ "$handoff_kind" = file ]; then
    printf 'Restore the handoff length: truncate -s %s docs/handoff.md\n' "$handoff_size" >&2
  elif entry "$txn/recording" && [ "$handoff_kind" = missing ] && [ -f docs/handoff.md ]; then
    printf 'Remove the newly created handoff: rm -- docs/handoff.md\n' >&2
  fi
}

recover_transaction() {
  if ! entry "$txn/swap"; then
    if entry "$txn/old-app" || entry "$txn/committed" || entry "$txn/recording"; then
      printf 'STOP: swap evidence without a journal: %s\n' "$txn" >&2
      return 1
    fi
    retire_transaction
    return $?
  fi
  if [ "$(kind "$txn/swap")" != file ] || ! read_journal; then
    printf 'STOP: invalid recovery journal: %s/swap\n' "$txn" >&2
    return 1
  fi
  if entry "$txn/committed"; then
    if ! sync_paths "$txn"; then
      printf 'STOP: could not sync committed candidate %s\n' "$txn" >&2
      return 1
    fi
  else
    if ! check_rollback_output; then
      printf 'STOP: unexpected output state for recovery journal %s/swap\n' "$txn" >&2
      return 1
    fi
    handoff_status=0
    rollback_handoff || handoff_status=1
    if ! rollback_output || [ "$handoff_status" -ne 0 ]; then
      restore_help
      return 1
    fi
  fi
  retire_transaction
}

cleanup() {
  status=$?
  trap - EXIT
  if [ "$status" -ne 0 ] && [ "$stage" = assembly ] && [ "$refused" = no ] && [ -n "$txn" ]; then
    printf 'STOP: %s candidate assembly failed; deploy/ was not touched\n' "$channel" >&2
  fi
  trap '' HUP INT TERM
  if [ -n "$txn" ] && [ "$uncertain" = no ]; then
    recover_transaction || status=1
  fi
  if [ -n "$build" ]; then rm -rf -- "$build" || status=1; fi
  if [ -n "$stale" ]; then rm -rf -- "$stale" || status=1; fi
  if [ "$locked" = yes ]; then
    if flock -x 9 && [ "$(cat "$lock/owner")" = "$owner" ]; then
      rm -rf -- "$lock" || status=1
    else
      status=1
    fi
  elif [ "$creating_lock" = yes ] && entry "$lock"; then
    # The guard is still held while publishing a newly created lock.
    if ! entry "$lock/owner" || [ "$(cat "$lock/owner")" = "$owner" ]; then
      rm -rf -- "$lock" || status=1
    fi
  fi
  exit "$status"
}

trap cleanup EXIT
trap 'exit 129' HUP
trap 'exit 130' INT
trap 'exit 143' TERM
mkdir -p -- "$cand_parent" || refuse 'cannot create the candidate parent'
[ "$(kind "$guard")" = missing ] || [ "$(kind "$guard")" = file ] || refuse "unsafe lock guard $guard"
exec 9>>"$guard"
flock -x 9 || refuse "cannot access lock guard $guard"
if entry "$lock"; then
  [ "$(kind "$lock")" = dir ] && stale_lock || refuse "cannot acquire lock $lock; inspect its owner"
  stale=$(mktemp -d "$cand_parent/${prefix}stale.XXXXXX") || refuse "cannot take over lock $lock"
  mv -T -- "$lock" "$stale" || refuse "cannot take over lock $lock"
fi
creating_lock=yes
mkdir -- "$lock" || refuse "cannot acquire lock $lock"
printf '%s\n' "$owner" > "$lock/owner.tmp" &&
  mv -T -- "$lock/owner.tmp" "$lock/owner" || refuse "cannot publish owner for lock $lock"
locked=yes
flock -u 9 || refuse "cannot unlock guard $guard"
if [ -n "$stale" ]; then rm -rf -- "$stale"; stale=; fi

build=$(mktemp -d)
active=
for leftover in "$cand_parent/${prefix}candidate."*; do
  entry "$leftover" || continue
  [ "$(kind "$leftover")" = dir ] || refuse "unsafe candidate $leftover"
  if entry "$leftover/swap" || entry "$leftover/old-app" ||
    entry "$leftover/committed" || entry "$leftover/recording"; then
    [ -z "$active" ] || refuse "ambiguous active transactions in $cand_parent"
    active=$leftover
  fi
done
for leftover in "$cand_parent/${prefix}candidate."*; do
  entry "$leftover" || continue
  stage=recovery
  txn=$leftover
  if ! recover_transaction; then txn=; exit 1; fi
  txn=
  printf 'NOTE: recovered or cleaned candidate %s\n' "$leftover"
done
for retired in "$cand_parent/${prefix}cleanup."*; do
  entry "$retired" || continue
  [ "$(kind "$retired")" = dir ] || refuse "unsafe cleanup directory $retired"
  rm -rf -- "$retired"
done
stage=assembly
# Check every top-level data file, including fixtures the demo manifest does not select.
for f in dev/test-data/*.json dev/test-data/*.csv; do
  [ -f "$f" ] || continue
  case "$(basename "$f")" in *TEST*) ;; *) refuse "$f is not marked TEST";; esac
done
node dev/tools/select-demo-fixtures.js dev/test-data "$build/try" || refuse 'invalid demo fixtures'
if [ "$mode" = scratch ]; then
  if entry "$target"; then new_scratch=no; else new_scratch=yes; fi
fi
mkdir -p "$build/app" "$build/source"
# Strip playtest hooks before the live build so existing release files stay byte-for-byte the same.
# Lines marked <!-- PLAYTEST-ONLY --> (the Planning Center script tags in index.html) are removed from the live build too.
live_source() { sed -E '/<!-- PLAYTEST-ONLY -->/d; /^[[:space:]]*<meta name="app-candidate(-build)?"/d; /^[[:space:]]*\/\/ BEGIN PLAYTEST$/,/^[[:space:]]*\/\/ END PLAYTEST$/d; s@ /\* PLAYTEST: ([^*]|\*[^/])* \*/@@g' "$1"; }
# Planning Center connection and roster screens: playtest only. They are not copied into the live build's source at all (N71 gate).
live_only_skip() { case "$1" in dev/app/app-pc-connect.js|dev/app/app-pc-roster.js) return 0 ;; esac; return 1; }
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
  if [ "$channel" = live ] && live_only_skip "$f"; then continue; fi
  src="$build/source/$(basename "$f")"
  if [ "$channel" = playtest ]; then
    sed -E 's@/\* PLAYTEST: (([^*]|\*[^/])*) \*/@\1@g' "$f" > "$src"
  else
    live_source "$f" > "$src"
  fi
done
if [ "$channel" = playtest ]; then
  cp dev/app/playtest/playtest.js "$build/source/"
  printf '%s\n' "(this.AwanaVersions = this.AwanaVersions || {})['build-channel.js'] = '1.0.0';" "this.AwanaBuildChannel = 'playtest';" > "$build/source/build-channel.js"
  sed -i -e "s/^\([[:space:]]*<meta name=\"app-version\" content=\"\)[^\"]*/\1$app_version/" \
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
if [ -n "$stale" ]; then if [ "$channel" = playtest ]; then echo "NOTE (playtest build only, live root unchanged): version not bumped:$stale"; else echo "STOP: changed but the version number was not bumped:$stale"; exit 1; fi; fi
# Candidate checks run before output is written. The final scan checks the written output.
bad=$(find "$build/app" -type f ! \( -name '*.js' -o -name '*.html' -o -name '*.css' -o -name manifest.json -o -name 'icon*.png' -o -name icon.svg \))      # the web app manifest and its icons are allowed (PWA)
if [ -n "$bad" ]; then echo "STOP: non-code files in the build (deploy/ was not touched):"; echo "$bad"; exit 1; fi
# The release id: app version + build. A build that differs from what is deployed must carry a new one, or phones keep the old release (the service worker caches per release).
rel="$app_version+$(meta app-build "$build/source/index.html")"
case "$target" in /*) compare_target=$target ;; *) compare_target="$repo/$target" ;; esac
if [ "$channel" = live ] && [ -f "$target/app/index.html" ] &&
  [ "$(ver "$target/app/index.html")" = "$app_version" ]; then
  other=$(cd "$build/app" && find . -type f ! -name '*.js' ! -name '*.html' | while IFS= read -r f; do cmp -s "$f" "$compare_target/app/$f" || echo "$f"; done)      # styles, fonts, manifest, icons: new or different
  gone=$(cd "$target/app" && find . -type f ! -path './try/*' ! -name sw.js ! -name drive-config.js | while IFS= read -r f; do [ -f "$build/app/$f" ] || echo "$f"; done)
  [ -n "$other$gone" ] && changed=y
  cmp -s "$build/app/backlog.html" "$target/app/backlog.html" || changed=y
  [ -f deploy-config/drive-config.js ] && [ -f "$target/app/drive-config.js" ] && ! cmp -s deploy-config/drive-config.js "$target/app/drive-config.js" && changed=y
  [ "$changed" = n ] || refuse "files changed but app-version is unchanged (release $app_version). Bump app-version in dev/app/index.html"
fi
txn=$(mktemp -d "$cand_parent/${prefix}candidate.$channel.XXXXXX") || refuse 'cannot create a candidate'
cand="$txn/tree"
cand_target=$cand
if [ "$mode" = scratch ]; then
  mkdir -- "$cand" || refuse 'cannot create the scratch candidate'
  if [ "$new_scratch" = yes ]; then
    write_task_marker > "$cand/$scratch_marker" || refuse 'cannot write the task marker'
  else
    cp -p -- "$target/$scratch_marker" "$cand/" || refuse 'cannot copy the task marker'
  fi
else
  case "$channel" in
    live) exclude= ;;
    playtest) exclude=/playtest; cand_target="$cand/playtest" ;;
  esac
  mkdir -- "$cand" || refuse 'cannot create the deployment candidate'
  if entry deploy; then
    [ "$(kind deploy)" = dir ] || refuse 'unsafe deploy directory'
    rsync -a --exclude "$exclude/app/" --exclude "$exclude/index.html" deploy/ "$cand/" ||
      refuse 'cannot mirror the deployment'
  fi
fi
if entry "$cand_target"; then
  [ "$(kind "$cand_target")" = dir ] || refuse 'unsafe candidate channel directory'
fi
mkdir -p -- "$cand_target/app" &&
  rsync -a "$build/app/" "$cand_target/app/" || refuse 'cannot assemble the candidate app'
stamp "$build/source/index.html" > "$cand_target/app/index.html"
if [ "$plain_copy" = yes ]; then
  sh dev/tools/stamp-source.sh "$cand_target/app/index.html" . || refuse 'source stamp failed'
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
  sh dev/tools/stamp-source.sh "$cand_target/app/index.html" . "$source_changes" || refuse 'source stamp failed'
else
  sh dev/tools/stamp-source.sh "$cand_target/app/index.html" . || refuse 'source stamp failed'
fi      # N9 point 7: the source commit (+changes if dev/app is not committed)
case "$mode" in
  scratch) sed -i "\|name=\"app-source\"|a <meta name=\"app-build-kind\" content=\"feature:$branch@$short_sha\">" "$cand_target/app/index.html" ;;
  detached) sed -i "\|name=\"app-source\"|a <meta name=\"app-detached\" content=\"$detached_sha\">" "$cand_target/app/index.html" ;;
esac
# The published copy has the real Google Drive settings (deploy-config/drive-config.js); dev/app/drive-config.js stays empty so development and the tests never reach Google.
[ -f deploy-config/drive-config.js ] && cp deploy-config/drive-config.js "$cand_target/app/drive-config.js"
printf '<!doctype html><meta charset="utf-8"><meta http-equiv="refresh" content="0; url=app/index.html"><title>Gonkulator</title><a href="app/index.html">Open the app</a>\n' > "$cand_target/index.html"
# Install the exact demo set validated and staged at preflight.
mv -T -- "$build/try" "$cand_target/app/try" || refuse 'cannot install staged demo fixtures in the candidate'
# The service worker (plan item 2): its release is this app version and build, and it keeps every file of this deploy except try/ (the sample club, fetched as it is).
# index.html is in the list too, as the page the app opens to when offline.
list=$(cd "$cand_target/app" && find . -type f ! -path './try/*' ! -name sw.js | sed 's#^\./##' | sort)
json=$(printf '%s\n' "$list" | node -e 'const l=require("fs").readFileSync(0,"utf8").split("\n").filter(Boolean);process.stdout.write(JSON.stringify(l))')
cache_prefix=awana-shell-
[ "$channel" = live ] || cache_prefix=awana-playtest-shell-
case "$mode:$channel" in
  scratch:live) cache_prefix=awana-feature-shell- ;;
  scratch:playtest) cache_prefix=awana-feature-playtest-shell- ;;
esac
sed -e "s|awana-shell-|$cache_prefix|g" -e "s|__RELEASE__|$rel|" -e "s|__SHELL__|$json|" dev/app/sw.js > "$cand_target/app/sw.js"
# Compare with the committed playtest output so a local rebuild cannot move the version baseline.
committed_version=
if [ "$channel" = playtest ] && [ "$plain_copy" = no ] && [ "$mode" != scratch ] &&
  git show HEAD:deploy/playtest/app/index.html > "$build/committed-index.html" 2>/dev/null; then
  committed_version=$(ver "$build/committed-index.html")
  case "$committed_version" in
    "$candidate_version-playtest."[0-9]*)
      if [ "$candidate_build" -lt "${committed_version#"$candidate_version-playtest."}" ]; then
        refuse "playtest app-version moves backward ($committed_version to $app_version). Advance the app-candidate-build number in dev/app/index.html"
      fi ;;
  esac
fi
if [ "$channel" = playtest ] && [ "$committed_version" = "$app_version" ]; then
  playtest_base=$(git log -1 --format=%H HEAD -- deploy/playtest/app/index.html)
  if ! git diff --quiet "$playtest_base" -- dev/app ':(exclude)dev/app/test'; then
    refuse "source files changed but playtest app-version is unchanged ($app_version). Advance the app-candidate-build number in dev/app/index.html"
  fi
  git archive -o "$build/committed.tar" HEAD deploy/playtest/app &&
    tar -xf "$build/committed.tar" -C "$build" || refuse 'cannot read the committed playtest build'
  grep -Ev 'name="app-(source|build-kind|detached)"' "$cand_target/app/index.html" > "$build/playtest-index.html"
  grep -Ev 'name="app-(source|build-kind|detached)"' "$build/committed-index.html" > "$build/playtest-head.html"
  if ! cmp -s "$build/playtest-index.html" "$build/playtest-head.html" ||
    ! diff -qr -x index.html "$build/deploy/playtest/app" "$cand_target/app" >/dev/null; then
    refuse "files changed but playtest app-version is unchanged ($app_version). Advance the app-candidate-build number in dev/app/index.html"
  fi
fi
# Use paths relative to the target so scratch names are never interpreted as find patterns.
scan_prune=./playtest
marker_path=
if [ "$mode" = scratch ]; then
  scan_prune=
  marker_path="./$scratch_marker"
fi
bad=$(cd "$cand_target" && find . -path "$scan_prune" -prune -o -type f ! -path "$marker_path" ! -path './app/try/*' ! \( -name '*.js' -o -name '*.html' -o -name '*.css' -o -name manifest.json -o -name 'icon*.png' -o -name icon.svg \) -print)
[ -d "$cand_target/app/try" ] && bad="$bad$(find "$cand_target/app/try" -type f ! \( -name '*TEST*.json' -o -name '*TEST*.csv' -o -name manifest.json \))"
if [ -n "$bad" ]; then echo "STOP: non-code files in deploy/:"; echo "$bad"; refuse "non-code files in the $channel candidate"; fi

validator=dev/app/test/deploy-contents.test.js
[ -f "$validator" ] || refuse "missing content validator for $channel"
if ! (
  unset DEPLOY_CONTENTS_CHANNEL
  if [ "$channel" = playtest ]; then
    export DEPLOY_CONTENTS_CHANNEL=playtest
  fi
  export DEPLOY_CONTENTS_ROOT="$cand"
  exec node "$validator"
) > "$build/validator.log" 2>&1; then
  cat "$build/validator.log" >&2
  refuse "content validation failed for $channel"
fi

swap_failure() {
  printf 'STOP: swap failed at %s; restoring the previous output\n' "$stage" >&2
  exit 1
}

stage='S0 (prepare)'
output_root="$repo/deploy"
[ "$mode" != scratch ] || output_root=$target
root_kind=$(kind "$output_root")
target_kind=$(kind "$compare_target")
case "$root_kind:$target_kind" in dir:dir|dir:missing|missing:missing) ;; *) refuse 'unsafe output directory' ;; esac
device_path=$compare_target
while [ ! -d "$device_path" ]; do device_path=$(dirname "$device_path"); done
candidate_device=$(stat -c %d -- "$txn") || refuse 'cannot identify candidate device'
target_device=$(stat -c %d -- "$device_path") || refuse 'cannot identify output device'
[ "$candidate_device" = "$target_device" ] || refuse 'the candidate is on another filesystem'
app_kind=$(kind "$compare_target/app")
index_kind=$(kind "$compare_target/index.html")
case "$app_kind:$index_kind" in dir:file|dir:missing|missing:file|missing:missing) ;; *) refuse 'unsafe app or redirect' ;; esac
if [ "$index_kind" = file ]; then
  cp -p -- "$compare_target/index.html" "$txn/old-index.html" || swap_failure
fi
docs_kind=missing
handoff_kind=missing
handoff_size=0
handoff=docs/handoff.md
if [ "$mode" = detached ]; then
  docs_kind=$(kind docs)
  handoff_kind=$(kind "$handoff")
  case "$docs_kind:$handoff_kind" in
    dir:file) handoff_size=$(stat -c %s "$handoff") || swap_failure ;;
    dir:dir|dir:missing|missing:missing) ;;
    *) refuse 'unsafe detached build record path' ;;
  esac
fi
old_app_id=-
if [ "$app_kind" = dir ]; then old_app_id=$(file_id "$compare_target/app") || swap_failure; fi
new_app_id=$(file_id "$cand_target/app") &&
  new_index_id=$(file_id "$cand_target/index.html") &&
  tree_id=$(file_id "$cand_target") &&
  identity=$(target_identity "$compare_target") || swap_failure
printf '%s\n' awana-swap-1 "$mode" "$channel" "$identity" "$root_kind" \
  "$target_kind" "$app_kind" "$index_kind" "$docs_kind" "$handoff_kind" "$handoff_size" \
  "$old_app_id" "$new_app_id" "$new_index_id" "$tree_id" > "$txn/swap.tmp" &&
  mv -T -- "$txn/swap.tmp" "$txn/swap" &&
  sync_paths "$txn" "$cand_parent" "$device_path" || swap_failure

if [ "$new_scratch" = yes ]; then
  stage='S2 (install scratch folder)'
  # GNU mv can report success after skipping a collision. The source must be gone.
  mv -nT -- "$cand" "$target" && ! entry "$cand" &&
    sync_paths "$txn" "$cand_parent" || swap_failure
else
  mkdir -p -- "$target" || swap_failure
  stage='S1 (move old app aside)'
  if [ "$app_kind" = dir ]; then
    mv -T -- "$target/app" "$txn/old-app" &&
      sync_paths "$target" "$txn" || swap_failure
  fi
  stage='S2 (install candidate app)'
  mv -T -- "$cand_target/app" "$target/app" &&
    sync_paths "$cand_target" "$target" || swap_failure
  stage='S3 (replace redirect)'
  mv -fT -- "$cand_target/index.html" "$target/index.html" &&
    sync_paths "$cand_target" "$target" "$device_path" || swap_failure
fi

list_output() {
  if [ "$mode" = scratch ]; then
    files=$(find "$target" -type f -print) || return 1
  else
    files=$(find "$target" -path "$target/playtest" -prune -o -type f -print) || return 1
  fi
  printf '%s\n' "$files" | sort
}
if [ "$mode" = detached ]; then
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
  stage='S4 (write detached build record)'
  printf '%s\n' recording > "$txn/recording.tmp" &&
    mv -T -- "$txn/recording.tmp" "$txn/recording" &&
    sync_paths "$txn" || swap_failure
  if ! record_detached; then
    echo 'STOP: could not write the detached build record to docs/handoff.md' >&2
    exit 1
  fi
  sync_paths "$handoff" docs "$repo" || swap_failure
fi
stage='S5 (commit)'
printf '%s\n' committed > "$txn/committed.tmp" &&
  sync_paths "$txn/committed.tmp" &&
  mv -T -- "$txn/committed.tmp" "$txn/committed" || swap_failure
if ! sync_paths "$txn"; then
  uncertain=yes
  printf 'STOP: uncertain commit; inspect or recover the journal at %s\n' "$txn" >&2
  exit 1
fi
if [ "$mode" = detached ]; then
  list_output
  echo "$target/ refreshed"
else
  echo "$target/ refreshed:"
  list_output
fi
if [ "$mode" = scratch ]; then
  echo "NOTE: feature-branch build of $channel in $target; not for deploy/"
fi
