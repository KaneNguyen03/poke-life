#!/usr/bin/env bash
# Build the folder to save from out/, logs/ and the probe scripts; redact; scan. Exit 1 if anything is left.
set -uo pipefail
S=<S>
D=$S/save
rm -rf "$D"; mkdir -p "$D/01-clean-clone" "$D/probe" "$D/70-loop"
cp "$S/logs/01-infra-tests.log" "$D/01-infra-tests.txt"
cp "$S/logs/02-ops-tests.log" "$D/01-clean-clone/ops-tests.txt"
for f in lint typecheck test build lint-again checks-summary image-build; do
  [[ -f $S/logs/03-$f.log ]] && cp "$S/logs/03-$f.log" "$D/01-clean-clone/$f.txt"
done
cp "$S/logs/04-image-build.log" "$D/01-clean-clone/image-build.txt"
cp "$S/logs/guards-test.log" "$D/02-guards-selftest.txt"
for f in "$S"/out/*.txt; do cp "$f" "$D/"; done
for f in "$S"/out/redfirst-*.log; do cp "$f" "$D/04-$(basename "${f%.log}").txt"; done
[[ -f $S/out/52-restore-sessions.txt ]] && mv "$D/52-restore-sessions.txt" "$D/52a-restore-sessions-first-try-stale-session.txt"
cp "$S"/out/loop/* "$D/70-loop/"
for f in "$S"/probe/*.sh "$S"/probe/*.py "$S"/probe/*.mjs; do cp "$f" "$D/probe/"; done
cp "$S/run-checks.sh" "$S/prep-save.sh" "$D/probe/"
{ echo "One report as my listener got it (live, backup with a copy that fails; the key masked):"; cat "$S/probe/accept-req-17.raw.head"; echo; echo; cat "$S/probe/accept-req-17.raw.body"; } >"$D/27-one-request-masked.txt"
sed -i 's#/home/kane#/home/someone#g; s#kane-creds#my-creds#g' "$D/20-own-line-cases.txt" "$D/probe/ownline-cases.sh"
# redact: machine paths, user and host names, ports
host=$(hostname); user=$(id -un)
find "$D" -type f -print0 | while IFS= read -r -d '' f; do
  sed -i -E \
    -e "s#$S#<S>#g" \
    -e "s#/home/$user#<home>#g" \
    -e "s#/tmp/claude-[0-9]+[^ ]*#<tmp>#g" \
    -e "s#/tmp/tmp\.[A-Za-z0-9]+#<tmp>#g" \
    -e "s#(127\.0\.0\.1|localhost|0\.0\.0\.0|\[::1\]):[0-9]{2,5}#\1:<port>#g" \
    -e "s#port [0-9]{2,5}#port <port>#g" \
    -e "s#\b$host\b#<host>#g" \
    -e "s#\b$user\b#<user>#g" \
    -e "s#(mrk|MARK)[A-Za-z0-9]+#<marker>#g" \
    -e "s#sentry_key=<masked>,]*#sentry_key=<masked>
    "$f"
done
# scan
bad=0
if grep -rnE '/tmp/tmp\.|/home/[A-Za-z]|(127\.0\.0\.1|localhost):[0-9]' "$D" | grep -v '/home/someone\|/home/John Smith\|$S/home'; then bad=1; fi
grep -rqiF -e "$host" "$D" && { echo "host name found"; bad=1; }
for v in <marker> <marker> <marker> <marker> <marker>; do
  n=$(grep -rlF "$v" "$D" | wc -l)
  echo "files holding the throwaway DSN key $v: $n"
done
echo "files: $(find "$D" -type f | wc -l); bytes: $(du -sb "$D" | cut -f1)"
exit $bad
