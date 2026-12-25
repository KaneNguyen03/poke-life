#!/usr/bin/env bash
# Build the folder to save from out/, logs/ and the probe scripts; redact; scan. Exit 1 if anything is left.
set -uo pipefail
S=<S>
D=$S/save
rm -rf "$D"; mkdir -p "$D/01-clean-clone" "$D/probe" "$D/70-loop"
for f in "$S"/logs/check-*.log "$S/logs/checks-summary.log" "$S/logs/image-build.log" "$S/logs/npm-ci.log"; do
  [[ -f $f ]] && cp "$f" "$D/01-clean-clone/$(basename "${f%.log}").txt"
done
for f in "$S"/out/*.txt; do cp "$f" "$D/"; done
[[ -d $S/out/loop ]] && cp "$S"/out/loop/* "$D/70-loop/"
for f in "$S"/probe/*.sh "$S"/probe/*.py "$S"/probe/*.mjs; do cp "$f" "$D/probe/"; done
cp "$S/run-checks.sh" "$S/prep-save.sh" "$D/probe/"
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
    -e "s#qmk[A-Za-z0-9]+#<marker>#g" \
    -e "s#sentry_key=<masked>,]*#sentry_key=<masked>
    "$f"
done
bad=0
if grep -rnE '/tmp/tmp\.|/home/[A-Za-z]|(127\.0\.0\.1|localhost):[0-9]' "$D" | grep -v '/home/someone\|/home/John Smith\|$S/home'; then bad=1; fi
grep -rqiF -e "$host" "$D" && { echo "host name found"; bad=1; }
n=$(grep -rlF qmk "$D" | wc -l); echo "files holding a marker value: $n"; ((n == 0)) || bad=1
n=$(grep -rla 'answer-body' "$D" | grep -v '/probe/' | wc -l); echo "files outside probe/ holding an answer body: $n"
echo "files: $(find "$D" -type f | wc -l); bytes: $(du -sb "$D" | cut -f1)"
exit $bad
