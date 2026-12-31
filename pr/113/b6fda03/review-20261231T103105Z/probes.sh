. <scratch>/work/lib.sh
world "$S/wp"; echo "load $(load)"
tok="ghp_$(head -c 60 /dev/urandom | base64 | tr -dc A-Za-z0-9 | head -c 36)"
echo "== a review quoting a made-up token, the real save-log.sh"
review "Independent QA review quotes $tok. Verdict: fail"
for v in h mut/mine-no-stderr-held mut/mine-no-last-true m; do T="$S/$v/scripts/qa/archive-review.sh"; [ -f "$T" ] || T="$S/$v/archive-review.sh"; r=
 for w in closed full both kept; do fresh; : > "$W/o"
  case $w in closed) run "$T" 9 7 > "$W/o" 2>&- ;; full) run "$T" 9 7 > "$W/o" 2> /dev/full ;; both) truncate -s 1M "$W/cap"; (ulimit -f 1024; run "$T" 9 7 >> "$W/cap" 2>&1) ;; kept) run "$T" 9 7 > "$W/o" 2>&1 ;; esac 2>/dev/null; rc=$?
  r+=" $w $rc [$(holds)] token $(cat "$W/o" "$W/cap" 2>/dev/null | grep -acF "${tok:6:20}");"; done; echo "$v |$r"; done
review "Independent QA review. Verdict: pass"; standin m "$W/sm"; standin h "$W/sh"
echo "== N1: killed by timeout while the save hangs"
for v in m h; do cp "$W/s$v/save-log.sh" "$W/keep"; printf '#!/bin/sh\necho "save-log: first message" >&2\necho "a line on stdout"\nsleep 60\n' > "$W/s$v/save-log.sh"; fresh
 (ulimit -v 8388608; cd "$S/clone"; PATH="$W/bin:$PATH" TMPDIR="$W/tmp" GITHUB_REPOSITORY=o/r timeout -k 5 20 "$W/s$v/archive-review.sh" 9 7 > "$W/o" 2> "$W/e"); echo "$v exit $? stdout [$(paste -sd'~' "$W/o")] stderr [$(paste -sd'~' "$W/e")]"; cp "$W/keep" "$W/s$v/save-log.sh"; done
echo "== N3: saved: on stderr, nothing landed"; for v in m h; do fresh; SAVE=0-stderr-saved run "$W/s$v/archive-review.sh" 9 7 > "$W/o" 2>&1; echo "$v exit $? holds [$(holds)]"; done
echo "== N2: stat ends 0 without a number"; mkdir "$W/st"; printf '#!/bin/sh\nexit 0\n' > "$W/st/stat"; chmod 700 "$W/st/stat"
for v in m h; do fresh; SAVE=0-saved XPATH="$W/st" run "$W/s$v/archive-review.sh" 9 7 > "$W/o" 2>&1; echo "$v exit $? run-1.log: $(git -C "$R" show "qa-logs:$DEST/run-1.log" | paste -sd'~')"; done
echo "== N5: landed with exit 1, or silent with exit 0, and stdout lost"
for s in 1-landed 0-landed-unsaid; do for v in m h; do r=; for w in gone limit closed; do fresh; case $w in gone) exec 8> >(:); wait $!; SAVE=$s run "$W/s$v/archive-review.sh" 9 7 >&8 2>/dev/null; rc=$?; exec 8>&- ;; limit) truncate -s 1M "$W/cap"; (ulimit -f 1024; SAVE=$s run "$W/s$v/archive-review.sh" 9 7 >> "$W/cap" 2>/dev/null) 2>/dev/null; rc=$? ;; closed) SAVE=$s run "$W/s$v/archive-review.sh" 9 7 >&- 2>/dev/null; rc=$? ;; esac; r+=" $w $rc"; done; echo "$s | $v |$r"; done; done
echo "end load $(load)"
