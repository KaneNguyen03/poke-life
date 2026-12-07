#!/usr/bin/env bash
set -uo pipefail
S=/tmp/tmp.w4iPIPuJhh
L=$S/logs/limit
mkdir -p "$L"
run() {
  local id="$1" pattern="$2"
  git -C $S/probe checkout -q -- scripts
  node $S/bin/mutate.mjs $S/probe "$id" > /dev/null
  git -C $S/probe diff -- scripts > "$L/$id.diff"
  cd $S/probe
  $S/bin/gate.sh true
  TMPDIR=$S/tmp node --test --test-reporter=spec --test-name-pattern "$pattern" scripts/qa/allure.test.mjs > "$L/$id.txt" 2>&1 &
  local npid=$!
  echo "== $id: node pid $npid, pattern '$pattern'"
  local i
  for i in $(seq 1 20); do
    printf 't=%2ss node=%s processes-of-run=%s temp-homes=%s\n' "$i" \
      "$( [ -d /proc/$npid ] && echo alive || echo exited)" \
      "$(ps -eo pid=,args= | grep -E "$S/tmp/|$S/probe/scripts/qa/allure-run.sh|sleep 2[01]$" | grep -vc grep)" \
      "$(find $S/tmp -maxdepth 1 -name 'allure-run-test-*' | wc -l)"
    sleep 1
  done
  wait "$npid"; echo "node exit $?"
  grep -E '^✖|^✔|timed out|cancelled|^ℹ (pass|fail|cancelled)' "$L/$id.txt" | sort -u | head -12
  ps -eo pid=,args= | grep -E "$S/tmp/|$S/probe/scripts/qa/allure-run.sh" | grep -v grep || echo "no process of the run left"
  find $S/tmp -maxdepth 1 -name 'allure-run-test-*' | sed 's/^/temp home left: /'
  git -C $S/probe checkout -q -- scripts
  cd - > /dev/null
}
run LIM 'S2: an interrupt at the load gate'
: run LIMW
