#!/bin/bash
# usage: scope-sim.sh <workflow.yml> <repo> <event> <base-sha-or-empty> <label> <simdir> [job]
# Runs the planted-defects-e2e "scope" step's run text as GitHub runs it (bash -e {0}),
# with /tmp/planted-base replaced by <simdir>/planted-base so the shared /tmp path is never used.
wf=$1 repo=$2 event=$3 base=$4 label=$5 sim=$6 job=${7:-planted-defects-e2e}
rm -rf "$sim"; mkdir -p "$sim"
python3 -I - "$wf" "$sim" "$job" <<'PY'
import sys, yaml
wf, sim, job = sys.argv[1], sys.argv[2], sys.argv[3]
d = yaml.safe_load(open(wf))
step = next(s for s in d['jobs'][job]['steps'] if s.get('id') == 'scope')
pb = sim + '/planted-base'
pre = '' if job == 'planted-defects-e2e' else 'eval "$EXTRACT_PLANTED"\n'
open(sim + '/step.sh', 'w').write(pre + step['run'].replace('/tmp/planted-base', pb))
open(sim + '/extract.sh', 'w').write(d['env']['EXTRACT_PLANTED'].replace('/tmp/planted-base', pb))
PY
: > "$sim/output"; : > "$sim/env"; : > "$sim/summary"
( cd "$repo" && env -i PATH="$PATH" HOME="$HOME" \
    EXTRACT_PLANTED="$(cat "$sim/extract.sh")" BASE_SHA="$base" BASE_REF="${base:+main}" EVENT="$event" \
    GITHUB_OUTPUT="$sim/output" GITHUB_ENV="$sim/env" GITHUB_STEP_SUMMARY="$sim/summary" \
    bash -e "$sim/step.sh" > "$sim/stdout" 2>&1 )
code=$?
echo "== $label [$job]: event=$event base=${base:0:8} step_exit=$code output=[$(tr '\n' ' ' < "$sim/output")] env=[$(tr '\n' ' ' < "$sim/env" | sed "s#$sim#<sim>#g")]"
sed "s#$sim#<sim>#g" "$sim/summary" | sed 's/^/   summary: /'
grep -E "warning|Error|error" "$sim/stdout" | sed "s#$sim#<sim>#g" | head -3 | sed 's/^/   log: /'
