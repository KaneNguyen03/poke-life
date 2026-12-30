. <scratch>/work/lib.sh
world "$S/w4"; standin m "$W/m"; standin h "$W/h"; echo "load $(load)"
ts() { while IFS= read -r l; do printf '%(%s)T %s\n' -1 "$l"; done; }
echo "== the real save loses two races, then lands (each push moves the tip first): seconds from the start"
cat > "$R/hooks/pre-receive" <<H
#!/bin/bash
n=\$(cat "$W/n"); echo \$((n+1)) > "$W/n"; [ "\$n" -lt 2 ] || exit 0
export GIT_DIR="$R"; unset GIT_QUARANTINE_PATH GIT_OBJECT_DIRECTORY GIT_ALTERNATE_OBJECT_DIRECTORIES
t=\$(git rev-parse qa-logs); git update-ref refs/heads/qa-logs "\$(git commit-tree "\$t^{tree}" -p "\$t" -m other\$n)"
H
chmod 700 "$R/hooks/pre-receive"
for v in m h; do fresh; echo 0 > "$W/n"; t0=$(date +%s)
 run "$S/$v/scripts/qa/archive-review.sh" 9 7 > >(ts > "$W/o") 2> >(ts > "$W/e"); rc=$?; t1=$(date +%s); sleep 1
 echo "-- $v exit $rc after $((t1-t0)) s, holds [$(holds)]"
 for f in o e; do sed -E 's/[0-9a-f]{40}/<c>/g' "$W/$f" | while read -r at l; do echo "   std${f/o/out} +$((at-t0)) $l" | sed 's/stde /stderr /' | cut -c1-150; done; done
done; rm "$R/hooks/pre-receive"
echo "== a save that hangs until timeout kills the script (stand-in)"
for v in m h; do fresh; printf '#!/bin/sh\necho "save-log: trying again in 1.000 s" >&2\necho "a line on stdout"\nsleep 60\n' > "$W/$v/save-log.sh"
 (cd "$S/clone"; PATH="$W/bin:$PATH" TMPDIR="$W/tmp" GITHUB_REPOSITORY=o/r timeout -k 5 20 "$W/$v/archive-review.sh" 9 7 > "$W/o" 2> "$W/e"); echo "-- $v exit $? stdout [$(paste -sd'~' "$W/o")] stderr [$(paste -sd'~' "$W/e")] folders left $(ls -A "$W/tmp" | wc -l)"; done
echo "== only the script's own pid gets TERM while the save works on (stand-in lands 6 s later, saying so first)"
for v in m h; do fresh; standin $v "$W/$v"; sed -i 's/^case "\$SAVE" in/sleep 6; echo "save-log: trying again" >\&2; sleep 1\n&/' "$W/$v/save-log.sh"
 (cd "$S/clone"; export SAVE=0-saved PATH="$W/bin:$PATH" TMPDIR="$W/tmp" GITHUB_REPOSITORY=o/r; exec "$W/$v/archive-review.sh" 9 7) > "$W/o" 2> "$W/e" & p=$!
 for i in $(seq 100); do ls "$W/tmp" | grep -q . && [ -s "$W/calls" ] && grep -q '^gh run view' "$W/calls" && break; sleep 0.2; done; sleep 3; kill -TERM $p; wait $p; rc=$?; sleep 12
 echo "-- $v exit $rc holds [$(holds)] stdout [$(paste -sd'~' "$W/o" | cut -c1-120)] stderr [$(paste -sd'~' "$W/e" | cut -c1-200)] folders left $(ls -A "$W/tmp" | wc -l)"; done
