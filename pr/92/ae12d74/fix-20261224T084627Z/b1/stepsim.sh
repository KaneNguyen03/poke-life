#!/bin/bash
# usage: stepsim.sh <workflow-file> <name> <tree> <base-sha> [event]
W=$1; name=$2; wt=$3; base=$4; event=${5:-pull_request}; D=<scratch>; mkdir -p $D
pb=$D/planted-base-$name; rm -rf $pb
awk '/^  EXTRACT_PLANTED: \|$/ {on=1; next} on && /^    / {print substr($0,5); next} on {exit}' $W | sed "s#/tmp/planted-base#$pb#g" > $D/$name.extract
awk '/^  planted-defects-e2e:/ {j=1} j && /id: scope/ {s=1} s && /^        shell: / {sub(/^        shell: /,""); print > "/dev/stderr"} s && /^        run: \|$/ {on=1; next} on && /^          / {print substr($0,11); next} on {exit}' $W 2>$D/$name.shell | sed "s#/tmp/planted-base#$pb#g" > $D/$name.step
sh=$(cat $D/$name.shell); case "$sh" in "") cmd="bash -e";; bash) cmd="bash --noprofile --norc -eo pipefail";; *) cmd="${sh% \{0\}}";; esac
: > $D/$name.output; : > $D/$name.env; : > $D/$name.summary
( cd $wt && EXTRACT_PLANTED="$(cat $D/$name.extract)" BASE_SHA=$base BASE_REF=main EVENT=$event GITHUB_OUTPUT=$D/$name.output GITHUB_ENV=$D/$name.env GITHUB_STEP_SUMMARY=$D/$name.summary <scratch> $cmd $D/$name.step > $D/$name.log 2>&1 ); rc=$?
echo "[$name] shell: ${sh:-(none)} -> $cmd; step exit $rc; GITHUB_OUTPUT: [$(tr '\n' ' ' < $D/$name.output)]; GITHUB_ENV: [$(sed 's#'$pb'#<base>#; s/--base [0-9a-f]*/--base <sha>/' $D/$name.env | tr '\n' ' ')]"
echo "   log: $(sed "s#$pb#<base>#g" $D/$name.log | tr '\n' '|' | cut -c1-260)"
