#!/usr/bin/env bash
# Build the folder to save from out/, logs/ and the probe scripts; redact; scan. Exit 1 if anything is left.
set -uo pipefail
S=<S>
D=$S/save
rm -rf "$D"; mkdir -p "$D/01-clean-clone" "$D/probe" "$D/70-loop"
for f in "$S"/logs/*.log; do cp "$f" "$D/01-clean-clone/$(basename "${f%.log}").txt"; done
for f in "$S"/out/*.txt; do cp "$f" "$D/"; done
for f in "$S"/out/*.log; do cp "$f" "$D/$(basename "${f%.log}").txt"; done
cp "$S"/out/loop/* "$D/70-loop/"
for f in "$S"/probe/*.sh "$S"/probe/*.py "$S"/probe/*.mjs; do cp "$f" "$D/probe/"; done
cp "$S/prep-save.sh" "$S/mkrecord.py" "$D/probe/"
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
    -e "s#(zqk|qmk)[A-Za-z0-9]+#<marker>#g" \
    -e "s#sentry_key=<masked>,]*#sentry_key=<masked>
    "$f"
done
bad=0
if grep -rnE '/tmp/tmp\.|/home/[A-Za-z]|(127\.0\.0\.1|localhost):[0-9]' "$D" | grep -v '/home/someone' | grep -v '/home/John Smith' | grep -vF '$S/home'; then bad=1; fi
if grep -rqiF -e "$host" "$D"; then echo "host name found"; bad=1; fi
n=$(grep -rlE '(zqk|qmk)[A-Za-z0-9]' "$D" | wc -l)
echo "files holding a marker value: $n"
((n == 0)) || bad=1
echo "files: $(find "$D" -type f | wc -l); bytes: $(du -sb "$D" | cut -f1)"
exit $bad
