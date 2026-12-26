#!/usr/bin/env bash
# Race harness: a stub gh whose qa-logs reads come from the scratch bare repository itself.
# Sourced by the race probes. Needs P (probe folder) and Q (the scripts/qa folder under test).
set -uo pipefail
mkdir -p "$P/bin" "$P/fix"
[ -d "$P/arch.git" ] || git init -q --bare "$P/arch.git"
cat > "$P/bin/gh" <<'GH'
#!/usr/bin/env bash
echo "$$ $*" >> "$P/calls"
if [ "$1" = api ]; then
  shift; filter=""; path=""
  while [ $# -gt 0 ]; do case "$1" in --jq) filter="$2"; shift 2 ;; -H) shift 2 ;; -*) shift ;; *) path="$1"; shift ;; esac; done
  [ ! -e "$P/fail-$(printf '%s' "${path%%\?*}" | tr '/' '_' | cut -c1-60)" ] || { echo "HTTP 502: Bad Gateway (https://api.github.com/$path)" >&2; exit 1; }
  case "$path" in
    repos/o/r/commits/qa-logs)
      [ ! -e "$P/fail-tip" ] || { echo "HTTP 403: API rate limit exceeded (https://api.github.com/$path)" >&2; exit 1; }
      t="$(git -C "$P/arch.git" rev-parse -q --verify refs/heads/qa-logs)" || { echo "HTTP 404: Branch not found (https://api.github.com/$path)" >&2; exit 1; }
      if [ -n "$filter" ]; then echo "$t"; else echo "{\"sha\":\"$t\"}"; fi; exit 0 ;;
    repos/o/r/contents/*)
      p="${path#repos/o/r/contents/}"; ref="${path##*\?ref=}"; p="${p%%\?*}"
      git -C "$P/arch.git" show "$ref:$p" 2>/dev/null || { echo "HTTP 404: Not Found (https://api.github.com/$path)" >&2; exit 1; }
      exit 0 ;;
    repos/o/r/git/trees/qa-logs*)
      echo '{"tree":[]}' | { if [ -n "$filter" ]; then jq -r "$filter"; else cat; fi; }; exit 0 ;;
  esac
  f="$P/fix/$(printf '%s' "${path%%\?*}" | tr '/' '_')"
  [ -f "$f" ] || { echo "stub gh: no fixture for $path" >&2; exit 1; }
  if [ -n "$filter" ]; then jq -r "$filter" "$f"; else cat "$f"; fi
  exit
fi
cmd="$1"; sub="$2"; shift 2
[ -x "$P/$cmd-$sub" ] || { echo "stub gh: no $cmd $sub" >&2; exit 1; }
exec "$P/$cmd-$sub" "$@"
GH
chmod 700 "$P/bin/gh"
printf '#!/bin/sh\necho 41\n' > "$P/run-list"; chmod 700 "$P/run-list"
# BYTES=same: every process writes the same log; BYTES=other: each writes its own pid.
cat > "$P/run-view" <<'RV'
#!/bin/sh
case "$*" in
  *--log*) if [ "${BYTES:-same}" = other ]; then echo "log of run $1 read by $PPID $(date +%s%N)"; else echo "log of run $1"; fi ;;
  *) echo "CI run $1: success" ;;
esac
RV
chmod 700 "$P/run-view"
QAL="Independent QA review by a Claude agent."
sha=1234567890abcdef1234567890abcdef12345678
# review <pr> <id> <submitted_at>
review() {
  jq -n --arg id "$2" --arg at "$3" --arg sha "$sha" --arg b "$QAL review $2. Verdict: pass" \
    '{id:($id|tonumber), user:{login:"o"}, body:$b, commit_id:$sha, submitted_at:$at, html_url:"https://x/r"}' > "$P/fix/repos_o_r_pulls_$1_reviews_$2"
  jq -s . "$P"/fix/repos_o_r_pulls_"$1"_reviews_[0-9]* > "$P/fix/repos_o_r_pulls_$1_reviews"
  echo '[]' > "$P/fix/repos_o_r_issues_$1_comments"
}
run() { (cd <scratch>/clone && PATH="$P/bin:$PATH" P="$P" GITHUB_REPOSITORY=o/r QA_LOGS_REMOTE="$P/arch.git" \
  GIT_AUTHOR_NAME=qa GIT_AUTHOR_EMAIL=qa@invalid GIT_COMMITTER_NAME=qa GIT_COMMITTER_EMAIL=qa@invalid TMPDIR="$P/tmp" "$@"); }
mkdir -p "$P/tmp"
