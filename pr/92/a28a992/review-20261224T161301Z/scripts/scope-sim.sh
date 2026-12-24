#!/bin/bash
# usage: scope-sim.sh <workflow.yml> <repo> <event> <base-sha-or-empty> <label> <simdir> [job]
# Runs a job's "scope" step as GitHub runs it: no shell: -> bash -e {0}; shell: bash ->
# bash --noprofile --norc -eo pipefail {0}; other -> as written. /tmp/planted-base is replaced
# by <simdir>/planted-base so the shared /tmp path is never used.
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
sh = step.get('shell')
argv = 'bash -e' if sh is None else ('bash --noprofile --norc -eo pipefail' if sh == 'bash' else sh.replace('{0}', '').strip())
open(sim + '/shell', 'w').write(argv)
PY
: > "$sim/output"; : > "$sim/env"; : > "$sim/summary"
shell=$(cat "$sim/shell")
( cd "$repo" && env -i PATH="$PATH" HOME="$HOME" \
    EXTRACT_PLANTED="$(cat "$sim/extract.sh")" BASE_SHA="$base" BASE_REF="${base:+main}" EVENT="$event" \
    GITHUB_OUTPUT="$sim/output" GITHUB_ENV="$sim/env" GITHUB_STEP_SUMMARY="$sim/summary" \
    $shell "$sim/step.sh" > "$sim/stdout" 2>&1 )
code=$?
echo "== $label [$job, $shell]: event=$event base=${base:0:8} step_exit=$code output=[$(tr '\n' ' ' < "$sim/output")] env=[$(tr '\n' ' ' < "$sim/env" | sed "s#$sim#<sim>#g")]"
sed "s#$sim#<sim>#g" "$sim/summary" | grep -E "e2e-scope|Error|error|fatal" | head -2 | sed 's/^/   summary: /'
grep -E "::error::|::warning::|fatal|Error" "$sim/stdout" | sed "s#$sim#<sim>#g" | head -3 | sed 's/^/   log: /'
