#!/usr/bin/env bash
# Runs archive-ci-run.sh of a clone against a stub gh and a local bare remote (as qa.test.sh does).
# usage: stub-harness.sh <clone> <workdir>
set -uo pipefail
repo="$1"; t="$2"; here="$repo/scripts/qa"
mkdir -p "$t"
git init -q --bare "$t/remote.git"
export QA_LOGS_REMOTE="$t/remote.git" GIT_AUTHOR_NAME=qa GIT_AUTHOR_EMAIL=qa@invalid GIT_COMMITTER_NAME=qa GIT_COMMITTER_EMAIL=qa@invalid
unset GH_TOKEN GITHUB_TOKEN ANTHROPIC_AUTH_TOKEN ANTHROPIC_API_KEY
mkdir -p "$t/bin" "$t/stub/api"
cat > "$t/bin/gh" <<'GH'
#!/usr/bin/env bash
echo "$*" >> "$STUB/calls"
if [ "$1" = api ]; then
  shift; filter=""; path=""
  while [ $# -gt 0 ]; do case "$1" in --jq) filter="$2"; shift 2 ;; -*) shift ;; *) path="$1"; shift ;; esac; done
  f="$STUB/api/$(printf '%s' "${path%%\?*}" | tr '/' '_')"
  [ -f "$f" ] || { echo "stub gh: no fixture for $path" >&2; exit 1; }
  if [ -n "$filter" ]; then jq -r "$filter" "$f"; else cat "$f"; fi
  exit
fi
cmd="$1"; sub="$2"; shift 2
[ -x "$STUB/$cmd-$sub" ] || { echo "stub gh: no $cmd $sub" >&2; exit 1; }
exec "$STUB/$cmd-$sub" "$@"
GH
chmod +x "$t/bin/gh"
A="$t/stub/api/repos_o_r"
PSHA=68e68f1c6a59a4c281a4ac4ad74b5220f3c7313c
# run <id> <name> <branch-json-string> : writes the run fixtures
fixture() {
  jq -n --argjson id "$1" --arg name "$2" --arg br "$3" --arg sha "$PSHA" \
    '{id:$id, run_attempt:1, name:$name, event:"pull_request", conclusion:"success", head_branch:$br, head_sha:$sha, run_started_at:"2026-12-03T10:15:00Z", html_url:"https://x/\($id)"}' > "${A}_actions_runs_$1_attempts_1"
  echo '{"jobs":[]}' > "${A}_actions_runs_$1_attempts_1_jobs"
}
echo '[{"number":47}]' > "${A}_commits_${PSHA}_pulls"
# download <dir-with-artifact-tree>: run-download copies that tree into --dir
download_from() {
  printf '#!/bin/sh\nwhile [ $# -gt 0 ]; do [ "$1" = --dir ] && d="$2"; shift; done\ncp -R "%s/." "$d/"\n' "$1" > "$t/stub/run-download"
  chmod +x "$t/stub/run-download"
}
run_archive() { (cd "$repo" && PATH="$t/bin:$PATH" STUB="$t/stub" GITHUB_REPOSITORY=o/r "$here/archive-ci-run.sh" "$1" 1 >"$t/out-$1-$2" 2>&1); echo $?; }
tree() { git -C "$t/remote.git" ls-tree -r --name-only qa-logs 2>/dev/null | grep "$1" | tr '\n' ' '; }
art() { local d="$t/art/$1"; mkdir -p "$d"; echo "$d"; }
planted() { jq -n --arg tier "$1" '{tier:$tier, commit:"e9a50c5e9a50c5e9a50c5e9a50c5e9a50c5e9a50", total:1, notes:[], redefined:[], results:[{id:"p1-auth-guard", result:"CAUGHT", evidence:"FAIL | x"}]}'; }

say() { printf '%s\n' "$*"; }

# 1. A CI run holding only junit.xml and coverage-summary.json
d="$(art 601)"; mkdir -p "$d/test-reports"; echo '<testsuites tests="1" failures="0"/>' > "$d/test-reports/junit.xml"; echo '{"total":{}}' > "$d/test-reports/coverage-summary.json"
fixture 601 CI b; download_from "$d"
say "1 CI run with junit.xml + coverage-summary.json: exit $(run_archive 601 a); ci: [$(tree 'ci-601-1')]; evals: [$(tree '^evals/')]"

# 2. A CI run holding reports/x/results.json
d="$(art 602)"; mkdir -p "$d/x"; echo '{"tier":"pr","results":"no"}' > "$d/x/results.json"
fixture 602 CI b; download_from "$d"
say "2 CI run with x/results.json: exit $(run_archive 602 a); ci: [$(tree 'ci-602-1')]; evals: [$(tree '^evals/')]"

# 3. A planted run with only the v1 tier
d="$(art 603)"; mkdir -p "$d/planted-defects-v1"; planted v1 > "$d/planted-defects-v1/results.json"
fixture 603 planted-defects b; download_from "$d"
say "3 planted run with only v1: exit $(run_archive 603 a); evals: [$(tree '603')]" | sed 's#ci/[^ ]*##g'
say "  stdout tail: $(tail -3 "$t/out-603-a" | tr '\n' ' ')"

# 4. The same run archived a second time
say "4 second archive of run 603: exit $(run_archive 603 b); last line: $(tail -1 "$t/out-603-b")"

# 5. All three tiers, and a branch name holding shell syntax (head_branch is the PR author's)
d="$(art 604)"; for a in planted-defects:pr planted-defects-v1:v1 planted-defects-db:db; do mkdir -p "$d/${a%%:*}"; planted "${a##*:}" > "$d/${a%%:*}/results.json"; done
fixture 604 planted-defects "x\$(touch $t/PWNED)\`touch $t/PWNED2\`;*" ; download_from "$d"
say "5 three tiers, branch with \$(..), backticks, ; and *: exit $(run_archive 604 a); evals: [$(tree '^evals/.*604')]"
say "  ref stored: $(git -C "$t/remote.git" show "qa-logs:evals/planted-db/20261203T101500Z-604-1-68e68f1/results.json" 2>/dev/null | jq -r .ref)"
say "  PWNED files: $(ls "$t" | grep -c PWNED)"
say "  commit messages: $(git -C "$t/remote.git" log --format=%s qa-logs | grep 604 | tr '\n' '|')"

# 6. A directory named results.json under planted-defects (holding an .xml that keep-reports keeps)
d="$(art 605)"; mkdir -p "$d/planted-defects/results.json"; echo '<testsuites tests="1"/>' > "$d/planted-defects/results.json/a.xml"
mkdir -p "$d/planted-defects-v1"; planted v1 > "$d/planted-defects-v1/results.json"
fixture 605 planted-defects b; download_from "$d"
say "6 a directory named results.json in the pr tier: exit $(run_archive 605 a); ci kept: $(tree 'planted-defects-605' | wc -w); evals: [$(tree '^evals/.*605')]"
say "  stderr: $(grep -m2 -E 'Error|refused|EISDIR' "$t/out-605-a" | tr '\n' ' ' | cut -c1-200)"

# 7. The second tier's save fails (the remote refuses evals/planted-v1): what is left, and a re-run
d="$(art 606)"; for a in planted-defects:pr planted-defects-v1:v1 planted-defects-db:db; do mkdir -p "$d/${a%%:*}"; planted "${a##*:}" > "$d/${a%%:*}/results.json"; done
fixture 606 planted-defects b; download_from "$d"
cat > "$t/remote.git/hooks/pre-receive" <<'HOOK'
#!/bin/sh
while read old new ref; do
  if git diff --name-only "$old" "$new" 2>/dev/null | grep -q '^evals/planted-v1/.*-606-'; then echo "refused by test hook" >&2; exit 1; fi
done
exit 0
HOOK
chmod +x "$t/remote.git/hooks/pre-receive"
say "7 tier v1 save refused by the remote: exit $(run_archive 606 a); saved: [$(tree '606' | sed 's#ci/[^ ]*##g')]; ci folder: $(tree 'planted-defects-606' | wc -w) files"
rm -f "$t/remote.git/hooks/pre-receive"
say "  re-run after the remote accepts again: exit $(run_archive 606 b); last line: $(tail -1 "$t/out-606-b")"
say "  evals of 606 after the re-run: [$(tree '^evals/.*606')]"
