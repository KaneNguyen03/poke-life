#!/usr/bin/env bash
# zh.sh: harness for zip probes. Sourced. Needs P (probe folder) and Q (scripts/qa under test).
set -uo pipefail
mkdir -p "$P/bin" "$P/fix" "$P/tmp"
[ -d "$P/arch.git" ] || git init -q --bare "$P/arch.git"
cat > "$P/bin/gh" <<'GH'
#!/usr/bin/env bash
echo "$$ $*" >> "$P/calls"
if [ "$1" = api ]; then
  shift; filter=""; path=""
  while [ $# -gt 0 ]; do case "$1" in --jq) filter="$2"; shift 2 ;; -H) shift 2 ;; -*) shift ;; *) path="$1"; shift ;; esac; done
  case "$path" in
    repos/o/r/actions/runs/*/logs)
      id="${path#repos/o/r/actions/runs/}"; id="${id%/logs}"
      [ ! -f "$P/zip-$id.fail" ] || { cat "$P/zip-$id.fail" >&2; exit 1; }
      cat "$P/zip-$id"; exit $? ;;
    repos/o/r/commits/qa-logs|repos/o/r/contents/*) echo "gh: Not Found (HTTP 404)" >&2; exit 1 ;;
  esac
  f="$P/fix/$(printf '%s' "${path%%\?*}" | tr '/' '_')"
  [ -f "$f" ] || { echo "stub gh: no fixture for $path" >&2; exit 1; }
  if [ -n "$filter" ]; then jq -r "$filter" "$f"; else cat "$f"; fi
  exit
fi
cmd="$1"; sub="$2"; shift 2
case "$cmd $sub" in
  "run list") cat "$P/runs" ;;
  "run view") echo "CI run $1: success" ;;
  *) echo "stub gh: no $cmd $sub" >&2; exit 1 ;;
esac
GH
chmod 700 "$P/bin/gh"
sha=1234567890abcdef1234567890abcdef12345678
review() {
  jq -n --arg id "$2" --arg at "$3" --arg sha "$sha" --arg b "Independent QA review by a Claude agent. review $2. Verdict: pass" \
    '{id:($id|tonumber), user:{login:"o"}, body:$b, commit_id:$sha, submitted_at:$at, html_url:"https://x/r"}' > "$P/fix/repos_o_r_pulls_$1_reviews_$2"
  jq -s . "$P"/fix/repos_o_r_pulls_"$1"_reviews_[0-9]* > "$P/fix/repos_o_r_pulls_$1_reviews"
  echo '[]' > "$P/fix/repos_o_r_issues_$1_comments"
}
run() { (cd <scratch>/clone && PATH="$P/bin:$PATH" P="$P" GITHUB_REPOSITORY=o/r QA_LOGS_REMOTE="$P/arch.git" \
  GIT_AUTHOR_NAME=qa GIT_AUTHOR_EMAIL=qa@invalid GIT_COMMITTER_NAME=qa GIT_COMMITTER_EMAIL=qa@invalid TMPDIR="$P/tmp" "$@"); }
# mkzip <out> <name> <file> [<name> <file> ...]
mkzip() { python3 -I -c 'import sys, zipfile
with zipfile.ZipFile(sys.argv[1], "w", zipfile.ZIP_DEFLATED) as z:
    for n, f in zip(sys.argv[2::2], sys.argv[3::2]):
        z.write(f, n)' "$@"; }
k=0
# probe <name>: one review, one run 900+k, served from $P/zip-<id> (or .fail); prints exit, time, RSS, saved bytes
probe() {
  k=$((k + 1)); local id=$((900 + k)) rid=$((7000 + k)) at dest rc
  at="$(date -u -d "2026-12-08T00:00:00Z + $rid seconds" +%Y-%m-%dT%H:%M:%SZ)"
  review 70 "$rid" "$at"
  dest="pr/70/1234567/review-$(date -u -d "$at" +%Y%m%dT%H%M%SZ)"
  echo "$id" > "$P/runs"
  [ -z "${ZIP:-}" ] || cp "$ZIP" "$P/zip-$id"
  [ -z "${FAIL:-}" ] || printf '%s\n' "$FAIL" > "$P/zip-$id.fail"
  rc=0
  ( ulimit -v 8388608; run /usr/bin/time -f '%e s, max RSS %M KB' -o "$P/t-$k" timeout -k 5 600 "$Q/archive-review.sh" 70 "$rid" ) > "$P/o-$k" 2>&1 || rc=$?
  {
    echo "### $1"
    echo "exit $rc; $(cat "$P/t-$k" | tail -n 1); load $(cut -d' ' -f1 /proc/loadavg); last line: $(tail -n 1 "$P/o-$k" | cut -c1-200)"
    if git -C "$P/arch.git" cat-file -e "qa-logs:$dest/run-$id.log" 2>/dev/null; then
      echo "saved run-$id.log: $(git -C "$P/arch.git" cat-file -s "qa-logs:$dest/run-$id.log") bytes; headers: $(git -C "$P/arch.git" show "qa-logs:$dest/run-$id.log" | grep -a '^==> .* <==$' | head -n 6 | tr '\n' '|')"
    else echo "nothing saved"; fi
  } >> "$P/z.txt"
}
