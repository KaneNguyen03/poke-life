#!/usr/bin/env bash
S=<S>
cd "$S/clone"
count() { grep -E '^# (tests|pass|fail) ' "$1" | tr '\n' ' '; }
run() {
  local label=$1 test=$2
  shift 2
  for spec in "$@"; do git show "${spec%%=*}" >"${spec#*=}"; done
  node --test "$test" >"$S/out/redfirst-$label.log" 2>&1
  echo "$label: $(count "$S/out/redfirst-$label.log")"
  grep -E '^not ok|^    not ok|^  not ok' "$S/out/redfirst-$label.log" | sed 's/^ *//' | head -30
  git checkout -q -- infra apps
  git status --short | grep -v '^??' || true
}
echo "load $(cut -d' ' -f1 /proc/loadavg)"
run restore-on-main infra/test/restore.test.mjs origin/main:infra/restore.sh=infra/restore.sh
run backup-on-main infra/test/backup.test.mjs origin/main:infra/backup.sh=infra/backup.sh
run job-on-main infra/test/job.test.mjs origin/main:infra/systemd/poke-life-job.sh=infra/systemd/poke-life-job.sh \
  origin/main:infra/systemd/poke-life-cleanup.service=infra/systemd/poke-life-cleanup.service \
  origin/main:infra/systemd/poke-life-reset.service=infra/systemd/poke-life-reset.service \
  origin/main:infra/systemd/poke-life-backup.service=infra/systemd/poke-life-backup.service
run job-before-alert infra/test/job.test.mjs d40f6149^:infra/systemd/poke-life-job.sh=infra/systemd/poke-life-job.sh \
  d40f6149^:infra/systemd/poke-life-backup.service=infra/systemd/poke-life-backup.service
