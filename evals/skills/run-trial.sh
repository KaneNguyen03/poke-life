#!/usr/bin/env bash
# run-trial.sh <task> <arm> <store>
#
# One run of a skill trial: the same task given to a fresh Claude Code session without the
# skills (arm A) and with them (arm B). The two arms differ only in the guidance layer:
#   A: the repository at the task's commit, as it was (its own AGENTS.md and CLAUDE.md)
#   B: the same, plus .claude/skills/, AGENTS.md and CLAUDE.md from OVERLAY_REF
# Both arms: the same path (/tmp/skill-trial-<task>), a local bare repository as origin (a push lands in /tmp),
# a fake HOME (no GitHub credentials, so nothing reaches GitHub), a fresh CLAUDE_CONFIG_DIR,
# `--setting-sources project`, the same model, turn limit and prompt. The agent writes what it
# would post to GitHub into $OUT. The store keeps the transcript, the agent's commits and $OUT.
# Scoring is by the rubric in tasks/<task>.md, written before the runs.
set -euo pipefail
task="${1:?task}"; arm="${2:?A or B}"; store="${3:?store dir}"
here="$(cd "$(dirname "$0")" && pwd)"
repo="$(git -C "$here" rev-parse --show-toplevel)"
spec="$here/tasks/$task.md"
field() { awk -v k="$1:" '$1 == k { print $2; exit }' "$spec"; }
commit="$(field commit)"; turns="$(field max_turns)"; secs="$(field timeout_seconds)"
prompt="$(awk 'f; /^---$/ { n++; if (n == 2) f = 1 }' "$spec" | sed -n '/^## Prompt$/,/^## Rubric$/p' | sed '1d;$d')"
OVERLAY_REF="${OVERLAY_REF:-HEAD}"
base="/tmp/skill-trial-$task"; work="$base/poke-life"; out="$base/out"
prompt="${prompt//\{OUT\}/$out}"
rm -rf "$base"; mkdir -p "$base" "$out"
git clone -q "$repo" "$work"
git -C "$work" checkout -q -b work "$commit"
# Only the task's commit is reachable: no later branch or commit holds the answer.
git -C "$work" for-each-ref --format='%(refname)' refs/heads refs/remotes refs/tags |
  grep -vx refs/heads/work | xargs -r -n1 git -C "$work" update-ref -d
git -C "$work" reflog expire --expire=now --all && git -C "$work" gc -q --prune=now
if [ "$arm" = B ]; then
  git -C "$repo" archive "$OVERLAY_REF" .claude/skills AGENTS.md CLAUDE.md | tar -x -C "$work"
  git -C "$work" add -A && git -C "$work" -c user.name=trial -c user.email=trial@invalid commit -qm "guidance layer"
fi
git init -q --bare "$base/origin.git"
git -C "$work" remote set-url origin "$base/origin.git"
git -C "$work" push -q origin work:main work:work
(cd "$work" && npm ci --no-audit --no-fund >/dev/null 2>&1)
mkdir -p "$base/home"
dest="$store/$task/$arm"; mkdir -p "$dest"
printf '%s' "$prompt" > "$dest/prompt.txt"
start=$(date +%s)
( cd "$work" && env -i HOME="$base/home" PATH="$PATH" LANG=C.UTF-8 TERM=dumb OUT="$out" \
    CLAUDE_CONFIG_DIR="$base/cfg" GIT_AUTHOR_NAME=trial GIT_AUTHOR_EMAIL=trial@invalid \
    GIT_COMMITTER_NAME=trial GIT_COMMITTER_EMAIL=trial@invalid \
    ANTHROPIC_BASE_URL="${ANTHROPIC_BASE_URL:-}" ANTHROPIC_AUTH_TOKEN="${ANTHROPIC_AUTH_TOKEN:-}" \
    ANTHROPIC_API_KEY="${ANTHROPIC_API_KEY:-}" \
    timeout --kill-after=30 "$secs" claude -p "$prompt" --model "${MODEL:-claude-opus-5-5}" \
      --max-turns "$turns" --output-format stream-json --verbose --dangerously-skip-permissions \
      --setting-sources project --no-session-persistence \
    > "$dest/transcript.jsonl" 2> "$dest/stderr.txt" < /dev/null ) || echo "exit $?" > "$dest/exit.txt"
echo "$(( $(date +%s) - start ))" > "$dest/seconds.txt"
git -C "$work" log --oneline "$commit"..HEAD > "$dest/commits.txt" 2>/dev/null || true
git -C "$work" diff "$commit" --stat > "$dest/diffstat.txt" 2>/dev/null || true
git -C "$work" diff "$commit" > "$dest/diff.patch" 2>/dev/null || true
git -C "$base/origin.git" for-each-ref --format='%(refname) %(objectname:short)' > "$dest/remote-refs.txt"
cp -r "$out" "$dest/out"
node -e '
const fs = require("fs"); const vals = ["ANTHROPIC_AUTH_TOKEN","ANTHROPIC_API_KEY"].map((k) => process.env[k]).filter((v) => v && v.length > 8);
for (const f of process.argv.slice(1)) { if (!fs.existsSync(f)) continue; let t = fs.readFileSync(f, "utf8"); for (const v of vals) t = t.split(v).join("<redacted>"); fs.writeFileSync(f, t); }
' "$dest/transcript.jsonl" "$dest/stderr.txt"
grep -o '"total_cost_usd":[0-9.]*' "$dest/transcript.jsonl" | tail -1 > "$dest/cost.txt" || true
echo "done $task $arm in $(cat "$dest/seconds.txt") s -> $dest"
