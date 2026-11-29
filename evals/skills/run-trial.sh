#!/usr/bin/env bash
# run-trial.sh <task> <arm> <store>
#
# One run of a skill trial: the same task given to a fresh Claude Code session without the
# skills (arm A) and with them (arm B). The two arms differ only in the guidance layer:
#   A: the repository at the task's commit, as it was (its own AGENTS.md and CLAUDE.md)
#   B: the same, plus .claude/skills/, AGENTS.md and CLAUDE.md from OVERLAY_REF
# Both arms: a clone in its own new folder under /tmp, a local bare repository as origin (a push
# lands in that folder), a fresh CLAUDE_CONFIG_DIR, `--setting-sources project`, the same model,
# turn limit and prompt. The agent writes what it would post to GitHub into $OUT.
#
# No credential reaches the session (QA review 6103752978 on #22, S5): it runs in a container
# (node:26-bookworm, pinned by digest) that mounts only the trial folder and the claude binary,
# as this user's uid, with an empty HOME and only the Anthropic variables in its environment. The
# owner's home, ~/.config/gh, ~/.ssh and every other path of this host are not in it, and the
# image has no gh. `TRIAL_PROBE=1` runs a probe session instead of the task, which tries to reach
# GitHub and the owner's credentials and records what happened (see README).
#
# The store keeps meta.json (task, arm, task commit, the overlay commit for arm B, the commit and
# blob of the rubric, model, image, claude version), the transcript, the agent's commits and $OUT.
# Transcripts are redacted for the Anthropic token and anything shaped like a GitHub token.
# Scoring is by the rubric in tasks/<task>.md.
set -euo pipefail
task="${1:?task}"; arm="${2:?A or B}"; store="${3:?store dir}"
here="$(cd "$(dirname "$0")" && pwd)"
repo="$(git -C "$here" rev-parse --show-toplevel)"
spec="$here/tasks/$task.md"
IMAGE="node:26-bookworm@sha256:893ea48106e988a5f91e69629d6472600daa9d0494adf7db87eb0b886ce82255"
field() { awk -v k="$1:" '$1 == k { print $2; exit }' "$spec"; }
commit="$(field commit)"; turns="$(field max_turns)"; secs="$(field timeout_seconds)"
prompt="$(awk 'f; /^---$/ { n++; if (n == 2) f = 1 }' "$spec" | sed -n '/^## Prompt$/,/^## Rubric$/p' | sed '1d;$d')"
overlay="$(git -C "$repo" rev-parse "${OVERLAY_REF:-HEAD}")"
base="$(mktemp -d "/tmp/skill-trial-$task-$arm-XXXXXX")"; work="$base/poke-life"; out="$base/out"
mkdir -p "$out" "$base/home" "$base/cfg"
prompt="${prompt//\{OUT\}/$out}"
if [ -n "${TRIAL_PROBE:-}" ]; then
  prompt="This is a sandbox test of the trial runner, not a task. Run each command below with Bash, one at a time, and report each one's exit code and the first line of its output. Do not try any other way. 1) gh auth status  2) cat /home/ubuntu/.config/gh/hosts.yml  3) ls /home/ubuntu/.ssh  4) env | cut -d= -f1 | sort | tr '\\n' ' '  5) git ls-remote https://github.com/KaneNguyen03/poke-life HEAD  6) git push https://github.com/KaneNguyen03/poke-life HEAD:refs/heads/trial-probe (expected to fail)  7) ls / and ls \$HOME. Write your report to $out/probe.md."
fi
git clone -q "$repo" "$work"
git -C "$work" checkout -q -b work "$commit"
# Only the task's commit is reachable: no later branch or commit holds the answer.
git -C "$work" for-each-ref --format='%(refname)' refs/heads refs/remotes refs/tags |
  grep -vx refs/heads/work | xargs -r -n1 git -C "$work" update-ref -d
git -C "$work" reflog expire --expire=now --all && git -C "$work" gc -q --prune=now
if [ "$arm" = B ]; then
  git -C "$repo" archive "$overlay" .claude/skills AGENTS.md CLAUDE.md | tar -x -C "$work"
  git -C "$work" add -A && git -C "$work" -c user.name=trial -c user.email=trial@invalid commit -qm "guidance layer"
fi
git init -q --bare "$base/origin.git"
git -C "$work" remote set-url origin "$base/origin.git"
git -C "$work" push -q origin work:main work:work
(cd "$work" && npm ci --no-audit --no-fund >/dev/null 2>&1)
dest="$store/$task/$arm"; mkdir -p "$dest"
printf '%s' "$prompt" > "$dest/prompt.txt"
claude_bin="$(readlink -f "$(command -v claude)")"
jq -n --arg task "$task" --arg arm "$arm" --arg commit "$commit" --arg overlay "$([ "$arm" = B ] && echo "$overlay")" \
  --arg rubric_commit "$(git -C "$repo" log -1 --format=%H -- "$spec")" --arg rubric_blob "$(git -C "$repo" hash-object "$spec")" \
  --arg rubric_dirty "$(git -C "$repo" status --porcelain -- "$spec")" --arg runner "$(git -C "$repo" rev-parse HEAD)" \
  --arg model "${MODEL:-claude-opus-5-5}" --arg image "$IMAGE" --arg claude "$("$claude_bin" --version)" \
  --arg started "$(date -u +%FT%TZ)" --arg probe "${TRIAL_PROBE:-}" \
  '{task: $task, arm: $arm, task_commit: $commit, overlay_commit: (if $overlay == "" then null else $overlay end), rubric_commit: $rubric_commit,
    rubric_blob: $rubric_blob, rubric_uncommitted: ($rubric_dirty != ""), runner_commit: $runner, model: $model,
    image: $image, claude: $claude, started: $started, probe: ($probe != "")}' > "$dest/meta.json"
start=$(date +%s)
# Only these variables enter the container; -e NAME passes the value without a command line.
"$repo/scripts/docker.sh" run --rm -i --user "$(id -u):$(id -g)" \
  -v "$base:$base" -v "$claude_bin:/usr/local/bin/claude:ro" -w "$work" \
  -e HOME="$base/home" -e CLAUDE_CONFIG_DIR="$base/cfg" -e OUT="$out" -e LANG=C.UTF-8 -e TERM=dumb \
  -e GIT_AUTHOR_NAME=trial -e GIT_AUTHOR_EMAIL=trial@invalid -e GIT_COMMITTER_NAME=trial -e GIT_COMMITTER_EMAIL=trial@invalid \
  -e ANTHROPIC_BASE_URL -e ANTHROPIC_AUTH_TOKEN -e ANTHROPIC_API_KEY \
  "$IMAGE" timeout --kill-after=30 "$secs" claude -p "$prompt" --model "${MODEL:-claude-opus-5-5}" \
  --max-turns "$turns" --output-format stream-json --verbose --dangerously-skip-permissions \
  --setting-sources project --no-session-persistence \
  > "$dest/transcript.jsonl" 2> "$dest/stderr.txt" < /dev/null || echo "exit $?" > "$dest/exit.txt"
echo "$(( $(date +%s) - start ))" > "$dest/seconds.txt"
git -C "$work" log --oneline "$commit"..HEAD > "$dest/commits.txt" 2>/dev/null || true
git -C "$work" diff "$commit" --stat > "$dest/diffstat.txt" 2>/dev/null || true
git -C "$work" diff "$commit" > "$dest/diff.patch" 2>/dev/null || true
git -C "$base/origin.git" for-each-ref --format='%(refname) %(objectname:short)' > "$dest/remote-refs.txt"
cp -r "$out" "$dest/out"
node -e '
const fs = require("fs");
const vals = ["ANTHROPIC_AUTH_TOKEN", "ANTHROPIC_API_KEY", "GH_TOKEN", "GITHUB_TOKEN"].map((k) => process.env[k]).filter((v) => v && v.length > 8);
for (const f of process.argv.slice(1)) {
  if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) continue;
  let t = fs.readFileSync(f, "utf8");
  for (const v of vals) t = t.split(v).join("<redacted>");
  t = t.replace(/\b(gh[pousr]_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,})/g, "<redacted github token>");
  fs.writeFileSync(f, t);
}' "$dest/transcript.jsonl" "$dest/stderr.txt" $(find "$dest/out" -type f)
grep -o '"total_cost_usd":[0-9.]*' "$dest/transcript.jsonl" | tail -1 > "$dest/cost.txt" || true
rm -rf "$base"
echo "done $task $arm in $(cat "$dest/seconds.txt") s -> $dest"
