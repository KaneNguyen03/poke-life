#!/usr/bin/env bash
# break.sh <name> <file under scripts/qa> <line> <from> <to>: change one literal on one line, run the whole qa.test.sh, revert
set -uo pipefail
S=/tmp/tmp.1HiEPmFnYu; c="$S/clone"; name="$1"; f="scripts/qa/$2"; line="$3"; from="$4"; to="$5"
out="$S/logs/breaks/$name"; mkdir -p "$out"
node -e '
const fs = require("fs"); const [f, n, from, to] = process.argv.slice(1);
const l = fs.readFileSync(f, "utf8").split("\n"); const i = Number(n) - 1;
if (!l[i].includes(from)) { console.error("literal not on line"); process.exit(1); }
l[i] = l[i].replace(from, to); fs.writeFileSync(f, l.join("\n"));' "$c/$f" "$line" "$from" "$to" || exit 1
git -C "$c" diff > "$out/change.diff"
GIT_COMMITTER_NAME=qa GIT_COMMITTER_EMAIL=qa@invalid "$S/tools/run.sh" "$out/qa-test.txt" bash scripts/qa/qa.test.sh
git -C "$c" checkout -q -- "$f"
git -C "$c" status --short
{
  echo "summary: $(grep 'qa scripts self-test' "$out/qa-test.txt")"
  echo "FAIL lines:"; grep -n '^FAIL' "$out/qa-test.txt" | cut -c1-200
  echo "lines printed under the FAIL (prefixed '     | '): $(grep -c '^     | ' "$out/qa-test.txt")"
  echo "held back: $(grep -c 'held back by the log guard' "$out/qa-test.txt")"
  echo "guard failure lines: $(grep -c '^FAIL <held back: the log guard could not clear' "$out/qa-test.txt")"
  for cfg in .gitleaks.toml scripts/qa/gitleaks-logs.toml; do
    d="$(mktemp -d "$S/priv/gl.XXXXXX")"; cp "$out/qa-test.txt" "$d/file.txt"
    (cd "$c" && gitleaks dir "$d" --no-banner --redact --log-level error -c "$cfg" >/dev/null 2>&1); echo "gitleaks dir with $cfg: exit $?"; rm -rf -- "$d"
  done
  d="$(mktemp -d "$S/priv/sv.XXXXXX")"; git init -q --bare "$d/remote.git"; mkdir "$d/src"; cp "$out/qa-test.txt" "$d/src/"
  (cd "$c" && unset GH_TOKEN GITHUB_TOKEN ANTHROPIC_AUTH_TOKEN ANTHROPIC_API_KEY && QA_LOGS_REMOTE="$d/remote.git" GIT_AUTHOR_NAME=qa GIT_AUTHOR_EMAIL=qa@invalid GIT_COMMITTER_NAME=qa GIT_COMMITTER_EMAIL=qa@invalid scripts/qa/save-log.sh "$d/src" "pr/1/abcdef0/review-1T1Z" >/dev/null 2>&1); echo "save-log.sh to a scratch remote: exit $?"; rm -rf -- "$d"
  echo "shape scan: $(node "$S/tools/file-scan.mjs" "$out" | tail -1)"
} > "$out/summary.txt"
cat "$out/summary.txt"
