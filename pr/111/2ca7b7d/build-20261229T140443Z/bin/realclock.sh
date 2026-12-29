#!/usr/bin/env bash
# realclock.sh <label> <scripts/qa dir>: the machine's own clock, a git that waits 0.3 s per call,
# a remote that refuses every push in GitHub's kept words. When does each try begin?
label="$1"; here="$2"; L="$(cd "$(dirname "$0")/.." && pwd)"; w="$(mktemp -d "$L/rc.XXXXXX")"; trap 'rm -rf "$w"' EXIT
unset GH_TOKEN GITHUB_TOKEN ANTHROPIC_AUTH_TOKEN ANTHROPIC_API_KEY; real="$(command -v git)"; mkdir -p "$w/bin" "$w/src"; echo x > "$w/src/a.txt"
"$real" init -q --bare "$w/r.git"
printf '#!/bin/sh\n[ "$*" = +%%s%%3N ] || exec /usr/bin/date "$@"\n/usr/bin/date +%%s%%3N | tee -a "%s"\n' "$w/reads" > "$w/bin/date"
cat > "$w/bin/git" <<X
#!/bin/sh
case " \$* " in
  *" fetch -q --depth 1 "*) echo "fetch \$((\$(/usr/bin/date +%s%3N) - \$(head -n 1 "$w/reads") - 6000))" >> "$w/tries" ;;
  *" push -q --no-verify "*) echo "push \$((\$(/usr/bin/date +%s%3N) - \$(head -n 1 "$w/reads") - 6000))" >> "$w/tries"; sed -n 1p "$L/bin/github-refusals.txt" >&2; exit 1 ;;
esac
/usr/bin/sleep 0.05
exec "$real" "\$@"
X
chmod 700 "$w/bin/"*
export GIT_AUTHOR_NAME=qa GIT_AUTHOR_EMAIL=qa@invalid
GIT_COMMITTER_NAME=qa GIT_COMMITTER_EMAIL=qa@invalid; export GIT_COMMITTER_NAME GIT_COMMITTER_EMAIL
(cd "$REPO" && PATH="$PATH" QA_LOGS_REMOTE="$w/r.git" bash "$here/save-log.sh" "$w/src" evals/seed/20261229T000000Z > /dev/null 2>&1) || echo "seed failed"
for i in 1 2 3 4 5; do rm -f "$w/reads" "$w/tries"
  (ulimit -v 8388608; cd "$REPO" && PATH="$w/bin:$PATH" QA_LOGS_REMOTE="$w/r.git" QA_LOGS_RACE_MS="6000 1000 4000" nice -n 10 timeout -k 5 600 "$here/save-log.sh" "$w/src" evals/rc/20261229T000000Z > "$w/out" 2>&1); rc=$?
  echo "$label run $i exit=$rc load=$(cut -d' ' -f1 /proc/loadavg) tries=$(grep -c push "$w/tries") fetches begun after the deadline: $(awk '$1 == "fetch" && $2 > 0 {printf "+%d ms ", $2; n++} END {if (!n) printf "none"}' "$w/tries"); last fetch $(grep fetch "$w/tries" | tail -n 1 | cut -d' ' -f2) ms"
done
