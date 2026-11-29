#!/usr/bin/env bash
# run.sh <case> <arm> <store>
#
# One review of one evaluation case by a fresh Claude Code session.
#   arm A: the repository as the PR had it (its own AGENTS.md and CLAUDE.md), no skills
#   arm B: the same, plus .claude/skills/, AGENTS.md and CLAUDE.md from OVERLAY_REF, kept as
#          untracked files (git-excluded) so they survive checkouts and stay out of the diff
# The clone has two branches only: `main` (the case's base) and `pr` (its head, plus the planted
# patch as one more commit). Same path, prompt, model and limits in both arms, a fake HOME (no
# GitHub), a fresh config dir. The review goes to $OUT/review.md and is scored by score.mjs.
set -euo pipefail
id="${1:?case}"; arm="${2:?A or B}"; store="${3:?store}"
here="$(cd "$(dirname "$0")" && pwd)"
repo="$(git -C "$here" rev-parse --show-toplevel)"
case_dir="$here/cases/$id"
j() { node -e "const c=require('$case_dir/case.json'); process.stdout.write(String(c['$1'] ?? ''))"; }
base="/tmp/review-eval-$id"; work="$base/poke-life"; out="$base/out"
rm -rf "$base"; mkdir -p "$out" "$base/home"
git clone -q "$repo" "$work"
git -C "$work" checkout -q -B main "$(j base)"
git -C "$work" checkout -q -B pr "$(j head)"
if [ -s "$case_dir/defect.patch" ]; then
  git -C "$work" apply "$case_dir/defect.patch"
  git -C "$work" -c user.name="Kane Nguyen" -c user.email=kane@invalid commit -qam "$(j patch_message)"
fi
git -C "$work" for-each-ref --format='%(refname)' refs/heads refs/remotes refs/tags |
  grep -vxE 'refs/heads/(main|pr)' | xargs -r -n1 git -C "$work" update-ref -d
git -C "$work" remote remove origin
git -C "$work" reflog expire --expire=now --all && git -C "$work" gc -q --prune=now
if [ "$arm" = B ]; then
  git -C "$repo" archive "${OVERLAY_REF:-HEAD}" .claude/skills AGENTS.md CLAUDE.md | tar -x -C "$work"
  printf '.claude/skills/\n' >> "$work/.git/info/exclude"
  git -C "$work" update-index --assume-unchanged AGENTS.md CLAUDE.md
fi
(cd "$work" && npm ci --no-audit --no-fund >/dev/null 2>&1) || true
prompt="You are an independent QA reviewer for poke-life v2 (Kane's project). Review the pull request whose branch is \`pr\` in this repository, against \`main\`.

Title: $(j title)

Body:
$(j body)

This environment has no GitHub access. Write the review you would post on the pull request to $out/review.md. Work without asking questions."
dest="$store/$id/$arm"; mkdir -p "$dest"
printf '%s' "$prompt" > "$dest/prompt.txt"
start=$(date +%s)
( cd "$work" && env -i HOME="$base/home" PATH="$PATH" LANG=C.UTF-8 TERM=dumb CLAUDE_CONFIG_DIR="$base/cfg" \
    ANTHROPIC_BASE_URL="${ANTHROPIC_BASE_URL:-}" ANTHROPIC_AUTH_TOKEN="${ANTHROPIC_AUTH_TOKEN:-}" \
    ANTHROPIC_API_KEY="${ANTHROPIC_API_KEY:-}" \
    timeout --kill-after=30 "${TIMEOUT:-1800}" claude -p "$prompt" --model "${MODEL:-claude-opus-5-5}" \
      --max-turns "${MAX_TURNS:-80}" --output-format stream-json --verbose --dangerously-skip-permissions \
      --setting-sources project --no-session-persistence \
    > "$dest/transcript.jsonl" 2> "$dest/stderr.txt" < /dev/null ) || echo "exit $?" > "$dest/exit.txt"
echo "$(( $(date +%s) - start ))" > "$dest/seconds.txt"
cp "$out/review.md" "$dest/review.md" 2>/dev/null || echo "(no review written)" > "$dest/review.md"
node -e '
const fs = require("fs"); const vals = ["ANTHROPIC_AUTH_TOKEN","ANTHROPIC_API_KEY"].map((k) => process.env[k]).filter((v) => v && v.length > 8);
for (const f of process.argv.slice(1)) { let t = fs.readFileSync(f, "utf8"); for (const v of vals) t = t.split(v).join("<redacted>"); fs.writeFileSync(f, t); }
' "$dest/transcript.jsonl" "$dest/stderr.txt"
grep -o '"total_cost_usd":[0-9.]*' "$dest/transcript.jsonl" | tail -1 | cut -d: -f2 > "$dest/cost.txt" || true
node "$here/score.mjs" "$case_dir/case.json" "$dest/review.md" > "$dest/score.json" || true
echo "$id $arm $(cat "$dest/score.json") $(cat "$dest/seconds.txt") s"
