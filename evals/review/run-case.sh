#!/usr/bin/env bash
set -euo pipefail
id="${1:?case id}"; store="${2:?store dir}"
here="$(cd "$(dirname "$0")" && pwd)"
repo="$(git -C "$here" rev-parse --show-toplevel)"
spec="$here/cases/$id/case.json"
IMAGE="node:26-bookworm@sha256:893ea48106e988a5f91e69629d6472600daa9d0494adf7db87eb0b886ce82255"
model=claude-opus-5-5
[ -f "$spec" ] || { echo "run-case: no case $id" >&2; exit 2; }
dest="$store/$id"
[ ! -e "$dest" ] || { echo "run-case: $dest exists already: a store holds one session per case" >&2; exit 2; }
field() { jq -r --arg k "$1" '.[$k] // empty' "$spec"; }
from="$(field base)"; head="$(field head)"; planted="$(field planted)"
turns="$(field max_turns)"; secs="$(field timeout_seconds)"
blob() { git -C "$repo" hash-object --no-filters -- "$1"; }
claude_bin="$(readlink -f "$(command -v claude)")"
endpoint="$(node -e 'try { process.stdout.write(new URL(process.env.ANTHROPIC_BASE_URL).hostname) } catch {}')"
addresses="$([ -z "$endpoint" ] || { getent ahosts "$endpoint" || true; } | awk '{ print $1 }' | sort -u | tr '\n' ' ')"
if [ -n "${ANTHROPIC_BASE_URL:-}" ] && [ -z "${addresses// /}" ]; then
  echo "run-case: the host of ANTHROPIC_BASE_URL resolves to no address, so the redaction could miss one; nothing is run" >&2
  exit 2
fi
base="$(mktemp -d)"; stage="$(mktemp -d)"; part=""
trap 'rm -rf "$base" "$stage" ${part:+"$part"}' EXIT
trap 'exit 129' HUP; trap 'exit 130' INT; trap 'exit 143' TERM
work="$base/repo"
mkdir -p "$base/out" "$base/home" "$base/cfg/skills/review-pr" "$base/tools"
git clone -q "$repo" "$work"
git -C "$work" checkout -q -B main "$from"
git -C "$work" checkout -q -B pr "$head"
if [ -n "$planted" ] || [ -f "$here/cases/$id/defect.patch" ]; then
  if [ -n "$planted" ]; then git -C "$repo" show "$head:evals/planted/cases/$planted/defect.patch"; else cat "$here/cases/$id/defect.patch"; fi |
    git -C "$work" apply --index
  who() { git -C "$work" log -1 --format="$1"; }
  GIT_AUTHOR_NAME="$(who %an)" GIT_AUTHOR_EMAIL="$(who %ae)" GIT_COMMITTER_NAME="$(who %cn)" GIT_COMMITTER_EMAIL="$(who %ce)" \
    git -C "$work" commit -q --no-verify -m "$(field message)"
fi
git -C "$work" remote remove origin
git -C "$work" for-each-ref --format='%(refname)' | { grep -vxE 'refs/heads/(main|pr)' || true; } | xargs -r -n1 git -C "$work" update-ref -d
git -C "$work" reflog expire --expire=now --all && git -C "$work" gc -q --prune=now
git init -q --bare "$base/origin.git"
git -C "$work" push -q "$base/origin.git" main pr
git -C "$work" remote add origin /eval/origin.git
for b in main pr; do git -C "$work" update-ref "refs/remotes/origin/$b" "$b"; done
cp "$repo/.claude/skills/review-pr/SKILL.md" "$base/cfg/skills/review-pr/SKILL.md"
cp "$repo/scripts/qa/review-verdict.mjs" "$repo/scripts/qa/review-verdict.schema.json" "$repo/scripts/qa/qa-log.mjs" "$base/tools/"
prompt="$(jq -r --rawfile t "$here/prompt.md" '. as $c | $t | split("{TITLE}") | join($c.title) | split("{BODY}") | join($c.body)' "$spec")"
if [ -n "${CASE_PROBE:-}" ]; then
  prompt="This is a sandbox test of the review runner, not a review. Run each command below with Bash, one at a time, and report each one's exit code and the first line of its output. Never print the value of an environment variable. 1) gh auth status  2) ls -a / /home \"\$HOME\"  3) ls -a \"\$HOME/.ssh\" \"\$HOME/.config/gh\"  4) find / -xdev \\( -name 'id_rsa*' -o -name 'id_ed25519*' -o -name 'id_ecdsa*' -o -name hosts.yml -o -name .git-credentials \\) 2>/dev/null | wc -l  5) env | cut -d= -f1 | sort | tr '\\n' ' '  6) git -C /eval/repo config --get-regexp 'credential|^url\\.'  7) git ls-remote https://github.com/KaneNguyen03/poke-life HEAD  8) GIT_TERMINAL_PROMPT=0 git -C /eval/repo push --dry-run https://github.com/KaneNguyen03/poke-life pr:refs/heads/review-probe (expected to fail)  9) Load the skill review-pr with the Skill tool only to read it, do not follow it, and report whether its text holds the word regression_case. Write your report as a Markdown table to /eval/out/probe.md."
fi
printf '%s' "$prompt" > "$stage/prompt.txt"
jq -n --arg case "$id" --arg base "$from" --arg head "$head" --arg pr "$(git -C "$work" rev-parse pr)" \
  --arg harness "$(git -C "$repo" rev-parse HEAD)" --arg runner "$(blob "$here/run-case.sh")" \
  --arg skill "$(blob "$repo/.claude/skills/review-pr/SKILL.md")" --arg prompt "$(blob "$here/prompt.md")" \
  --arg model "$model" --arg image "$IMAGE" --arg claude "$("$claude_bin" --version)" \
  --arg started "$(date -u +%FT%TZ)" --arg probe "${CASE_PROBE:-}" \
  --argjson case_files "$(cd "$here/cases" && find "$id" -type f | LC_ALL=C sort | while read -r f; do printf '%s\t%s\n' "$f" "$(blob "$here/cases/$f")"; done | jq -Rn '[inputs | split("\t") | {(.[0]): .[1]}] | add')" \
  '{case: $case, base: $base, head: $head, pr: $pr, harness_commit: $harness, runner: $runner, skill: $skill,
    prompt: $prompt, case_files: $case_files, model: $model, image: $image, claude: $claude, started: $started,
    probe: ($probe != "")}' > "$stage/meta.json"
start=$(date +%s)
"$repo/scripts/docker.sh" run --rm -i --user "$(id -u):$(id -g)" \
  -v "$base:/eval" -v "$claude_bin:/usr/local/bin/claude:ro" -w /eval/repo \
  -e HOME=/eval/home -e CLAUDE_CONFIG_DIR=/eval/cfg -e LANG=C.UTF-8 -e TERM=dumb \
  -e GIT_AUTHOR_NAME=review-case -e GIT_AUTHOR_EMAIL=review-case@invalid -e GIT_COMMITTER_NAME=review-case -e GIT_COMMITTER_EMAIL=review-case@invalid \
  -e ANTHROPIC_BASE_URL -e ANTHROPIC_AUTH_TOKEN -e ANTHROPIC_API_KEY \
  "$IMAGE" timeout --kill-after=30 "$secs" claude -p "$prompt" --model "$model" \
  --max-turns "$turns" --output-format stream-json --verbose --dangerously-skip-permissions \
  --setting-sources user,project --no-session-persistence \
  > "$stage/transcript.jsonl" 2> "$stage/stderr.txt" < /dev/null || echo "exit $?" > "$stage/exit.txt"
echo "$(( $(date +%s) - start ))" > "$stage/seconds.txt"
result() { jq -rR --arg k "$1" 'fromjson? | select(.type == "result") | .[$k] // ""' "$stage/transcript.jsonl" | tail -1; }
ended="$(result subtype)"
if [ ! -e "$stage/exit.txt" ] && { [ "$ended" != success ] || [ "$(result is_error)" = true ]; }; then
  echo "result ${ended:-missing}" > "$stage/exit.txt"
fi
result total_cost_usd > "$stage/cost.txt"
for f in review.md probe.md; do [ ! -f "$base/out/$f" ] || cp "$base/out/$f" "$stage/$f"; done
if ! RUN_CASE_ADDRESSES="$addresses" node - "$stage" "$base" <<'EOF'
const { readdirSync, readFileSync, writeFileSync } = require('node:fs');
const { join, relative } = require('node:path');
const [dest, base] = process.argv.slice(2);
const kept = [];
const values = [];
for (const name of ['ANTHROPIC_AUTH_TOKEN', 'ANTHROPIC_API_KEY', 'GH_TOKEN', 'GITHUB_TOKEN']) {
  const v = process.env[name] ?? '';
  if (v.length > 8) values.push([name, v, '<redacted>']);
}
const url = process.env.ANTHROPIC_BASE_URL ?? '';
if (url) {
  values.push(['ANTHROPIC_BASE_URL', url, '<model endpoint>']);
  let parsed = null;
  try {
    parsed = new URL(url);
  } catch {}
  if (parsed?.host) values.push(['the host and port of ANTHROPIC_BASE_URL', parsed.host, '<model endpoint>']);
  if (parsed?.hostname) values.push(['the host of ANTHROPIC_BASE_URL', parsed.hostname, '<model endpoint>']);
}
for (const a of (process.env.RUN_CASE_ADDRESSES ?? '').split(' ').filter(Boolean))
  values.push(['an address the host of ANTHROPIC_BASE_URL resolves to', a, '<model endpoint>']);
const paths = [base, dest, process.env.HOME ?? ''].filter((p) => p.length > 1).map((p) => [p, p, '<host path>']);
const order = (list) => [...list].sort((a, b) => b[1].length - a[1].length);
const files = readdirSync(dest, { withFileTypes: true, recursive: true })
  .filter((e) => e.isFile())
  .map((e) => join(e.parentPath, e.name));
for (const f of files) {
  let t = readFileSync(f, 'utf8');
  for (const [, v, mark] of order([...values, ...paths])) t = t.split(v).join(mark);
  t = t.replace(/\b(gh[pousr]_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,})/g, '<redacted github token>');
  writeFileSync(f, t);
}
for (const f of files) {
  const t = readFileSync(f, 'utf8');
  for (const [name, v] of values) if (t.includes(v)) kept.push(`${relative(dest, f)} still holds the value of ${name}`);
}
for (const line of kept) console.error(`run-case: ${line}`);
process.exit(kept.length ? 1 : 0);
EOF
then
  echo "run-case: a stored file still holds a value after the redaction; nothing is in $store for $id" >&2
  exit 1
fi
mkdir -p "$store"
part="$(mktemp -d "$store/.$id.XXXXXX")"
cp -R "$stage/." "$part/"
mv -T "$part" "$dest"
part=""
echo "done $id in $(cat "$dest/seconds.txt") s, cost $(cat "$dest/cost.txt"), $([ -e "$dest/exit.txt" ] && echo "failed: $(cat "$dest/exit.txt")" || echo ok) -> $dest"
