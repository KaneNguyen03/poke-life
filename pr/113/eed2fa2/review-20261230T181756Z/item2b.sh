. <scratch>/work/lib.sh
world "$S/w2b"; echo "load $(load)"
tok="ghp_$(head -c 60 /dev/urandom | base64 | tr -dc A-Za-z0-9 | head -c 36)"
review "Independent QA review quotes $tok. Verdict: fail"
# the author's survivor: 2>&1 dropped
mkdir -p "$W/s"; cp -r "$S/h/scripts" "$W/s/"; python3 -I - "$W/s/scripts/qa/archive-review.sh" <<'E'
import sys; p=sys.argv[1]; s=open(p).read(); a=' 2>&1)" || code=$?'; assert s.count(a)==1; open(p,'w').write(s.replace(a,')" || code=$?'))
E
mkdir -p "$W/fail" "$W/early" "$W/none"
printf '#!/bin/sh\nexit 1\n' > "$W/fail/tee"; printf '#!/bin/sh\nexec <&-\nexit 0\n' > "$W/early/tee"; chmod 700 "$W/fail/tee" "$W/early/tee"
for f in /usr/bin/*; do n="${f##*/}"; [ "$n" = tee ] || ln -s "$f" "$W/none/$n"; done; ln -s "$(command -v gitleaks)" "$W/none/gitleaks"
echo "== real save-log.sh, a review quoting a made-up token: exit, withheld-worthy lines, remote, token in output"
for tee in works fail none early; do for v in m h; do
  fresh; T="$S/$v/scripts/qa/archive-review.sh"
  case $tee in works) XPATH= run "$T" 9 7 ;; none) (ulimit -v 8388608; cd "$S/clone"; PATH="$W/bin:$W/none" TMPDIR="$W/tmp" GITHUB_REPOSITORY=o/r QA_LOGS_REMOTE="$R" exec nice timeout -k 5 600 "$T" 9 7) ;; *) XPATH="$W/$tee" run "$T" 9 7 ;; esac > "$W/o" 2> "$W/e"; rc=$?
  echo "tee $tee | $v | exit $rc | stdout: $(grep -oE '^(RuleID|File|Line|Fingerprint|save-log):' "$W/o" | paste -sd' ') | stderr: $(grep -oE '^(RuleID|File|Line|Fingerprint|save-log):' "$W/e" | paste -sd' ') | holds [$(holds)] | token seen $(cat "$W/o" "$W/e" | grep -cF "${tok:6:20}")"
done; done
echo "== the same refusal where stderr is lost: main, head, head without 2>&1"
for v in "$S/m" "$S/h" "$W/s"; do for w in closed full bothfile; do fresh
 case $w in closed) run "$v/scripts/qa/archive-review.sh" 9 7 > "$W/o" 2>&- ;; full) run "$v/scripts/qa/archive-review.sh" 9 7 > "$W/o" 2> /dev/full ;; bothfile) truncate -s 1M "$W/cap"; (ulimit -f 1024; run "$v/scripts/qa/archive-review.sh" 9 7 >> "$W/cap" 2>&1) ;; esac; rc=$?
 echo "${v##*/} | stderr $w | exit $rc | holds [$(holds)]"; done; done
