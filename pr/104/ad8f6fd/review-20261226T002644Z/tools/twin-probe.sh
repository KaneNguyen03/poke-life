#!/usr/bin/env bash
# edit a case's removed line in the clone (uncommitted), run the runner on that case, revert
set -uo pipefail
S=<scratch>; C=$S/clone; out=$S/logs/item2-twin-probe.txt
cd $C; [[ -z $(git status --porcelain) ]] || { echo dirty; exit 9; }
probe() { # id file line sed-expr label
  local id=$1 file=$2 line=$3 expr=$4 label=$5
  echo "### $id: $label ($file:$line)" >> $out
  sed -i "${line}${expr}" "$file"
  git diff -U0 -- "$file" | grep '^[-+][^-+]' >> $out
  echo "load $(cut -d' ' -f1 /proc/loadavg)" >> $out
  nice -n 10 node evals/planted/run.mjs --only "$id" > $S/logs/twin-$id-$label.txt 2>&1; echo "runner exit $?" >> $out
  grep -E "^(baseline|CAUGHT|SURVIVED|STALE|FAILED_OTHERWISE|BASELINE_FAILS|TIMED_OUT)|planted defects|applied" $S/logs/twin-$id-$label.txt | cut -c1-300 >> $out
  git checkout -q -- "$file"; [[ -z $(git status --porcelain) ]] || { echo "revert failed" >> $out; exit 9; }
  echo >> $out
}
probe p88-deploy-restore-signals-not-ignored infra/deploy.sh 54 "s/TERM\$/TERM QUIT/" add-QUIT
probe p88-deploy-restore-signals-not-ignored infra/deploy.sh 54 "s/^  /    /" reindent
probe p91-restore-open-session infra/restore.sh 94 's/refuse_open_sessions$/refuse_open_sessions "$database"/' add-arg
probe p91-job-no-db-wait infra/systemd/poke-life-job.sh 42 's/wait_for_db$/wait_for_db cleanup/' add-arg
probe p91-restore-report-interruptible infra/restore.sh 103 "s/TERM\$/TERM QUIT/" add-QUIT-unique
probe p88-deploy-restore-signals-not-ignored infra/deploy.sh 89 "s/TERM\$/TERM QUIT/" twin-edited
