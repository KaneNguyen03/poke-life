#!/usr/bin/env bash
S=/tmp/tmp.1HiEPmFnYu; w="$(mktemp -d $S/priv/n23.XXXXXX)"; rev=24f75b58e6649dd2869ddd1eb91ff54271373cca
git -C $S/clone archive $rev scripts/qa | tar -x -C $w; q=$w/scripts/qa
sed -n '/^pass=0; fail=0$/,/^ran() {$/p' $q/qa.test.sh > $w/fns.sh; sed -n '/^ran() {$/,/^}$/p' $q/qa.test.sh | tail -n +2 >> $w/fns.sh
printf 'line one\nline two\n' > $w/run.txt; mkdir -p $w/cwd
echo "N3: t points at a folder that does not exist; ran runs from an empty folder"
before_root=$( [ -e /out.txt ] && echo present || echo absent )
out="$(cd $w/cwd && here=$q t=$w/missing bash -c 'source "$1"; ran 1 "stub" "$2"; echo "counts pass=$pass fail=$fail"' _ $w/fns.sh $w/run.txt 2>&1)"
echo "  printed: $(printf '%s' "$out" | tr '\n' '/')"
echo "  $w/missing exists afterwards: $([ -e $w/missing ] && echo yes || echo no); entries in the empty working folder: $(ls -A $w/cwd | wc -l); /out.txt before $before_root, after $( [ -e /out.txt ] && echo present || echo absent )"
mk() { mkdir -p "$w/$1"; printf '#!/bin/sh\n%s\n' "$2" > "$w/$1/gitleaks"; chmod 700 "$w/$1/gitleaks"; }
mk hang "echo \$\$ > $w/hang.pid; exec sleep 600"
echo "N2: a gitleaks that hangs, with the default limit (120 s)"
s0=$(date +%s); out="$(cd $w/cwd && here=$q t=$w/t PATH="$w/hang:$PATH" bash -c 'mkdir -p "$t"; source "$1"; ran 0 "stub" "$2"; echo "counts pass=$pass fail=$fail"' _ $w/fns.sh $w/run.txt 2>&1)"; secs=$(( $(date +%s) - s0 ))
hp=$(cat $w/hang.pid); sleep 1
echo "  after ${secs}s: $(printf '%s' "$out" | tr '\n' '/') | hung pid $hp: $([ -d /proc/$hp ] && echo STILL RUNNING || echo gone) | guard folders left in t: $(ls -A $w/t | wc -l)"
mk deaf "echo \$\$ > $w/deaf.pid; trap '' TERM; while :; do sleep 1; done"
echo "N2: a gitleaks that ignores TERM, limit 2 s, bounded by an outer timeout of 20 s"
s0=$(date +%s); out="$(cd $w/cwd && here=$q t=$w/t PATH="$w/deaf:$PATH" timeout -s KILL 20 bash -c 'source "$1"; guard_limit=2; ran 0 "stub" "$2"; echo "counts pass=$pass fail=$fail"' _ $w/fns.sh $w/run.txt 2>&1)"; code=$?; secs=$(( $(date +%s) - s0 ))
dp=$(cat $w/deaf.pid); echo "  outer exit $code after ${secs}s: $(printf '%s' "$out" | tr '\n' '/' | cut -c1-160) | that gitleaks pid $dp: $([ -d /proc/$dp ] && echo still running || echo gone)"
[ -d /proc/$dp ] && { for c in $(awk -v pp=$dp '$4==pp {print $1}' /proc/[0-9]*/stat 2>/dev/null); do kill -KILL $c 2>/dev/null; done; kill -KILL $dp; echo "  stopped my stub by pid $dp"; }
echo "N2: timeout itself missing from PATH (gitleaks present)"
mkdir -p $w/notimeout; for tool in node mktemp cat rm gitleaks bash; do ln -s "$(command -v $tool)" $w/notimeout/$tool; done
out="$(cd $w/cwd && here=$q t=$w/t PATH=$w/notimeout bash -c 'source "$1"; ran 0 "stub" "$2"; echo "counts pass=$pass fail=$fail"' _ $w/fns.sh $w/run.txt 2>&1)"
echo "  printed: $(printf '%s' "$out" | tr '\n' '/')"
rm -rf -- "$w"
