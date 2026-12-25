#!/usr/bin/env bash
S=<S>
cd "$S/mut"
git checkout -q -- infra
run() {
  local label=$1 test=$2
  shift 2
  for spec in "$@"; do git show "${spec%%=*}" >"${spec#*=}"; done
  node --test "$test" >"$S/out/04-redfirst-$label.log" 2>&1
  echo "$label: $(grep -E '^ℹ (tests|pass|fail) ' "$S/out/04-redfirst-$label.log" | tr '\n' ' ') load=$(cut -d' ' -f1 /proc/loadavg)"
  grep -E '^\s*✖' "$S/out/04-redfirst-$label.log" | grep -v 'failing tests' | sed 's/^ *//; s/ ([0-9.]*ms)$//' | grep -v '^✖ infra/' | sort -u | head -12
  git checkout -q -- infra
}
run restore-at-ce1b8597 infra/test/restore.test.mjs ce1b8597:infra/restore.sh=infra/restore.sh
run backup-at-ce1b8597 infra/test/backup.test.mjs ce1b8597:infra/backup.sh=infra/backup.sh
run job-at-ce1b8597 infra/test/job.test.mjs ce1b8597:infra/systemd/poke-life-job.sh=infra/systemd/poke-life-job.sh
run backup-at-44044b0c infra/test/backup.test.mjs 44044b0c:infra/backup.sh=infra/backup.sh
echo "tree after: $(git status --short | wc -l) changed"
