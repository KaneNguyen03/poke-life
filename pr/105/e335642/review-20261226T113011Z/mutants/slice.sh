#!/usr/bin/env bash
# qa.test.sh: self-test of scripts/qa/ against a local bare repository (never the real qa-logs).
# Needs git, node and gitleaks. Run: bash scripts/qa/qa.test.sh   (CI: workflow qa-scripts)
# Each check names the failure it guards against: QA review 6103310703 on #18 (M1-M9, S1-S4) and
# QA review 6103674627 (SF1-SF6, N1-N11). archive-ci-run.sh, archive-pr.sh and qa-log.mjs run
# against a stub gh on PATH that serves fixtures, so nothing here touches GitHub.
set -uo pipefail
here="${QA_HERE:?}"; repo="${QA_REPO:?}"
t="$(mktemp -d)"
trap 'rm -rf "$t"' EXIT
git init -q --bare "$t/remote.git"
export QA_LOGS_REMOTE="$t/remote.git" GIT_AUTHOR_NAME=qa GIT_AUTHOR_EMAIL=qa@invalid
unset GH_TOKEN GITHUB_TOKEN ANTHROPIC_AUTH_TOKEN ANTHROPIC_API_KEY
pass=0; fail=0
ok() { if [ "$1" = "$2" ]; then pass=$((pass + 1)); echo "ok   $3"; else fail=$((fail + 1)); echo "FAIL $3 (got $1, want $2)"; fi; }
masked() {
  node -e '
const { existsSync, readFileSync } = require("node:fs");
const [head, rc, file] = process.argv.slice(1);
const octet = "0*(?:25[0-5]|2[0-4][0-9]|1?[0-9]?[0-9])";
const rules = [
  ["report server", /(?:https?:\/\/|(?<=\\n)|(?<![a-z0-9.\\-]))[a-z0-9.-]*(?::[0-9]{1,5})?\/allure-docker-service/gi, ""],
  ["tailnet address", new RegExp(`(?<=^|[^0-9.])0*100\\.0*(?:6[4-9]|[7-9][0-9]|1[01][0-9]|12[0-7])\\.${octet}\\.${octet}(?=[^0-9.]|\\.(?:[^0-9]|$)|$)`, "gm"), ""],
  ["tailnet address", /(?<![0-9a-f:])fd7a:115c:a1e0(?::[0-9a-f:]*)/gi, ""],
  ["tailnet host", /(?<![a-z0-9.-])[a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)*\.ts\.net\b/gi, ""],
];
const seen = new Map();
const count = new Map();
const mask = (line) =>
  rules.reduce(
    (text, [name, rule]) =>
      text.replace(rule, (found) => {
        const key = `${name} ${found}`;
        if (!seen.has(key)) {
          count.set(name, (count.get(name) ?? 0) + 1);
          seen.set(key, count.get(name));
        }
        return `<${name} ${seen.get(key)}>`;
      }),
    line.replaceAll("\0", "<NUL>").replace(/\r$/, "").replaceAll("\r", "<CR>"),
  );
const out = [mask(head)];
if (rc !== "0") {
  if (!existsSync(file)) out.push("     | (no output file)");
  else {
    const text = readFileSync(file, "utf8").replace(/\n$/, "");
    if (text === "") out.push("     | (no output)");
    else for (const line of text.split("\n")) out.push(`     | ${mask(line)}`);
  }
}
process.stdout.write(out.join("\n") + "\n");
' "$@"
}
held() {
  node -e '
const { readFileSync, writeFileSync } = require("node:fs");
const [report, file] = process.argv.slice(1);
const found = JSON.parse(readFileSync(report, "utf8"));
const lines = readFileSync(file, "utf8").replace(/\n$/, "").split("\n");
const flagged = new Map();
for (const f of found.filter((x) => x.RuleID !== "save-log-read-mark"))
  for (let n = f.StartLine; n <= Math.max(f.StartLine, f.EndLine); n++)
    if (Number.isInteger(n) && n >= 1 && n <= lines.length)
      flagged.set(n, [...new Set([...(flagged.get(n) ?? []), String(f.RuleID).replace(/[^a-z0-9-]/gi, "")])]);
if (!flagged.size) process.exit(1);
for (const [n, ids] of flagged)
  lines[n - 1] = `${n === 1 ? lines[0].split(" ")[0] : "     |"} <line held back by the log guard: ${ids.sort().join(", ")}>`;
writeFileSync(file, lines.join("\n") + "\n");
' "$@"
}
guard_flags=(--no-banner --redact --log-level error --ignore-gitleaks-allow -c "$here/gitleaks-logs.toml")
guard_limit=120
guarded() {
  local d code=0 round why
  command -v gitleaks > /dev/null 2>&1 || { echo "FAIL <held back: gitleaks is not installed, so the log guard cannot clear this output>"; return 1; }
  d="$(mktemp -d "$t/guard.XXXXXX" 2> /dev/null)" && [ -n "$d" ] && [ -d "$d" ] || { echo "FAIL <held back: ran could not make a folder to scan this output in>"; return 1; }
  masked "$@" > "$d/out.txt" || code=$?
  for round in 1 2 3 4; do
    [ "$code" = 0 ] || break
    timeout "$guard_limit" gitleaks dir "$d" "${guard_flags[@]}" --report-format json --report-path "$d.json" > /dev/null 2>&1 || code=$?
    if { [ "$code" = 0 ] || [ "$code" = 1 ]; } && [ "$(node -e 'process.stdout.write(String(JSON.parse(require("node:fs").readFileSync(process.argv[1], "utf8")).filter((f) => f.RuleID !== "save-log-read-mark").length))' "$d.json" 2>/dev/null)" = 0 ]; then
      cat "$d/out.txt"; rm -rf -- "$d" "$d.json"; return 0
    fi
    [ "$code" = 1 ] && held "$d.json" "$d/out.txt" 2>/dev/null && code=0 || break
  done
  case "$code" in
    0) why="still flagged after round $round" ;;
    124) why="gitleaks did not finish in $guard_limit s" ;;
    *) why="gitleaks exit $code, round $round" ;;
  esac
  echo "FAIL <held back: the log guard could not clear this output ($why)>"
  rm -rf -- "$d" "$d.json"
  return 1
}
ran() {
  local head
  if [ "$1" = 0 ]; then pass=$((pass + 1)); head="ok   $2"; else fail=$((fail + 1)); head="FAIL $2 (got $1, want 0)"; fi
  guarded "$head" "$1" "$3" || { [ "$1" != 0 ] || { pass=$((pass - 1)); fail=$((fail + 1)); }; }
}
save() { (cd "$repo" && "$here/save-log.sh" "$@" >"$t/out" 2>&1); echo $?; }
fake_token() { local v; v="ghp_$(head -c 60 /dev/urandom | base64 | tr -dc A-Za-z0-9 | head -c 36)"; echo "$v" >> "$t/tokens"; printf '%s' "$v"; }
mkdir -p "$t/logs" && echo "hello" > "$t/logs/a.txt"
# A stub gh: `gh api <path>` serves $STUB/api/<path with / as _, query dropped> (through --jq when
# given); `gh <cmd> <sub> ...` runs $STUB/<cmd>-<sub>. Every call is logged in $STUB/calls.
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
stub() { (cd "$repo" && PATH="$t/bin:$PATH" STUB="$t/stub" GITHUB_REPOSITORY=o/r "$@" >"$t/out" 2>&1); echo $?; }
A="$t/stub/api/repos_o_r"
QA="Independent QA review by a Claude Opus 5.5 agent."
sha=1234567890abcdef1234567890abcdef12345678
mkdir -p "$t/stub2/api" && git init -q --bare "$t/arch.git"
B="$t/stub2/api/repos_o_r"
stub2() { (cd "$repo" && PATH="$t/bin:$PATH" STUB="$t/stub2" GITHUB_REPOSITORY=o/r QA_LOGS_REMOTE="$t/arch.git" "$@" >"$t/out" 2>&1); echo $?; }
arev() { jq -n --arg id "$2" --arg at "$3" --arg sha "$sha" --arg b "$QA archive $2. Verdict: pass" '{id:($id|tonumber), user:{login:"o"}, body:$b, commit_id:$sha, submitted_at:$at, html_url:"https://x/r"}' > "${B}_pulls_$1_reviews_$2"; }
apr() { local pr="$1"; shift; for r in "$@"; do arev "$pr" ${r/@/ }; done; jq -s . "${B}_pulls_${pr}_reviews_"* > "${B}_pulls_${pr}_reviews"; echo '[]' > "${B}_issues_${pr}_comments"; }
echo '{"tree":[]}' > "${B}_git_trees_qa-logs"
printf '#!/bin/sh\nexit 0\n' > "$t/stub2/run-list"; chmod +x "$t/stub2/run-list"
ok "$(QA_LOGS_REMOTE="$t/arch.git" save "$t/logs" "evals/arch/20261226T000000Z")" 0 "the archive remote gets a qa-logs branch"
cat > "$t/racegit" <<'W'
#!/bin/sh
d="$(dirname "$0")"
real="$(cat "$d/real")"
case " $* " in
  *" push -q --no-verify origin "*)
    if [ "$(cat "$d/mode")" != quiet ] && [ ! -e "$d/done" ]; then
      : > "$d/done"
      dest="$(cat "$d/dest")"
      tree="$("$real" -C "$2" rev-parse 'HEAD^{tree}')"
      if [ "$(cat "$d/mode")" = other ]; then
        export GIT_INDEX_FILE="$d/index"
        "$real" -C "$2" read-tree HEAD
        blob="$(echo "read at another moment" | "$real" -C "$2" hash-object -w --stdin)"
        "$real" -C "$2" update-index --add --cacheinfo "100644,$blob,$dest/run-1.log"
        tree="$("$real" -C "$2" write-tree)"
        unset GIT_INDEX_FILE
      fi
      racer="$("$real" -C "$2" commit-tree "$tree" -p 'HEAD^' -m 'qa-logs: another archive of this review')"
      "$real" -C "$2" push -q origin "$racer:refs/heads/qa-logs"
      printf '{"sha":"%s"}\n' "$racer" > "$(cat "$d/fix")_commits_qa-logs"
      "$real" -C "$2" show "$racer:$dest/review.md" > "$(cat "$d/fix")_contents_$(printf '%s' "$dest" | tr / _)_review.md"
    fi ;;
  *" diff --cached --quiet "*)
    if [ "$(cat "$d/mode")" = quiet ] && [ ! -e "$d/done" ]; then : > "$d/done"; exit 0; fi ;;
esac
exec "$real" "$@"
W
racer() { mkdir -p "$t/race-$1" && cp "$t/racegit" "$t/race-$1/git" && chmod 700 "$t/race-$1/git" && command -v git > "$t/race-$1/real" && echo "$1" > "$t/race-$1/mode" && echo "$2" > "$t/race-$1/dest" && echo "$B" > "$t/race-$1/fix"; }
apr 12 41@2026-12-01T01:00:00Z 42@2026-12-01T02:00:00Z
racer same pr/12/1234567/review-20261201T010000Z
ok "$(PATH="$t/race-same:$PATH" stub2 "$here/archive-pr.sh" 12) $(grep -c '^archive-pr: 2 saved, 0 kept already, 0 withheld, 0 skipped$' "$t/out") $(git -C "$t/arch.git" log --format=%s qa-logs -- pr/12/1234567/review-20261201T010000Z | paste -sd '|') $(grep -c '^url: .*(review 41 on #12 is archived already)$' "$t/out") $(git -C "$t/arch.git" ls-tree --name-only qa-logs:pr/12/1234567 | wc -l)" "0 1 qa-logs: another archive of this review 1 2" "a save that loses a race to another archive of the same review, byte for byte, counts as saved, and the run goes on to the next review"
apr 13 51@2026-12-02T01:00:00Z 52@2026-12-02T02:00:00Z
racer other pr/13/1234567/review-20261202T010000Z
ok "$(PATH="$t/race-other:$PATH" stub2 "$here/archive-pr.sh" 13) $(grep -c '^archive-pr: 2 saved, 0 kept already, 0 withheld, 0 skipped$' "$t/out") $(git -C "$t/arch.git" log --format=%s qa-logs -- pr/13/1234567/review-20261202T010000Z | paste -sd '|') $(grep -c '^url: .*(review 51 on #13 is archived already)$' "$t/out") $(git -C "$t/arch.git" show qa-logs:pr/13/1234567/review-20261202T010000Z/run-1.log)" "0 1 qa-logs: another archive of this review 1 read at another moment" "a save whose folder another archive of the same review landed first, with other bytes, counts as saved, keeps that archive's bytes, and the run goes on"
apr 14 61@2026-12-03T01:00:00Z 62@2026-12-03T02:00:00Z
racer quiet pr/14/1234567/review-20261203T010000Z
ok "$(PATH="$t/race-quiet:$PATH" stub2 "$here/archive-pr.sh" 14) $(grep -c '^archive-pr: 1 saved, 0 kept already, 0 withheld, 1 skipped$' "$t/out") $(grep -c 'review 61 on #14 skipped (exit 1)' "$t/out") $(git -C "$t/arch.git" ls-tree --name-only qa-logs:pr/14/1234567 | tr '\n' ' ')" "0 1 1 review-20261203T020000Z " "a save that ends with exit 0 and no folder on qa-logs is reported as skipped, not saved, and the run goes on"
mkdir -p "$t/apr" && cp "$here/archive-pr.sh" "$t/apr/" && printf '#!/bin/sh\necho "save-log: nothing changed in a folder"\nexit 0\n' > "$t/apr/archive-review.sh" && chmod 700 "$t/apr/archive-review.sh"
ok "$(stub2 "$t/apr/archive-pr.sh" 12) $(grep -c '^archive-pr: 0 saved, 0 kept already, 0 withheld, 2 skipped$' "$t/out")" "0 1" "archive-pr.sh counts an exit 0 without a saved: or url: line as skipped and goes on"
apr 15 71@2026-12-04T01:00:00Z 72@2026-12-04T02:00:00Z 73@2026-12-04T03:00:00Z 74@2026-12-04T04:00:00Z 75@2026-12-04T05:00:00Z 76@2026-12-04T06:00:00Z
held15() { git -C "$t/arch.git" cat-file -e "qa-logs:pr/15/1234567/review-20261204T0$1" 2>/dev/null && echo held || echo none; }
printf '#!/bin/sh\necho "HTTP 403: API rate limit exceeded (https://api.github.com/repos/o/r/actions/runs)" >&2\nexit 1\n' > "$t/stub2/run-list"
ok "$(stub2 "$here/archive-review.sh" 15 71) $(tail -n 1 "$t/out") $(held15 10000Z)" "1 archive-review: the runs on 1234567 could not be listed; nothing was saved none" "a run list that cannot be read stops the archive: exit 1, nothing saved"
printf '#!/bin/sh\nn=20\nwhile [ $# -gt 0 ]; do [ "$1" = --limit ] && n="$2"; shift; done\nseq 101 125 | head -n "$n"\n' > "$t/stub2/run-list"
printf '#!/bin/sh\ncase "$*" in *--log*) echo "log of run $1" ;; *) echo "CI run $1: success" ;; esac\n' > "$t/stub2/run-view"; chmod +x "$t/stub2/run-view"
ok "$(stub2 "$here/archive-review.sh" 15 72) $(git -C "$t/arch.git" ls-tree --name-only qa-logs:pr/15/1234567/review-20261204T020000Z | grep -c '^run-[0-9]*\.log$') $(git -C "$t/arch.git" show qa-logs:pr/15/1234567/review-20261204T020000Z/ci-runs.txt | grep -c '^CI run')" "0 25 25" "a commit with 25 runs, more than gh run list gives by default, is saved with all 25 run logs"
printf '#!/bin/sh\nn=20\nwhile [ $# -gt 0 ]; do [ "$1" = --limit ] && n="$2"; shift; done\nseq 1 1500 | head -n "$n"\n' > "$t/stub2/run-list"
ok "$(stub2 "$here/archive-review.sh" 15 73) $(tail -n 1 "$t/out") $(held15 30000Z)" "1 archive-review: 1234567 has 1000 runs or more, more than one list holds; nothing was saved none" "a list that may not hold every run (1000 or more) stops the archive: exit 1, nothing saved"
printf '#!/bin/sh\necho 201\n' > "$t/stub2/run-list"
printf '#!/bin/sh\ncase "$*" in *--log*) echo "failed to get run log: HTTP 410: Server Error (https://api.github.com/repos/o/r/actions/runs/$1/logs)" >&2; exit 1 ;; *) echo "CI run $1: success" ;; esac\n' > "$t/stub2/run-view"
ok "$(stub2 "$here/archive-review.sh" 15 74) $(git -C "$t/arch.git" show qa-logs:pr/15/1234567/review-20261204T040000Z/run-201.log)" "0 log expired" "a log GitHub no longer has (HTTP 410) is saved as log expired"
printf '#!/bin/sh\ncase "$*" in *--log*) echo "failed to get run log: HTTP 403: API rate limit exceeded (https://api.github.com/repos/o/r/actions/runs/$1/logs)" >&2; exit 1 ;; *) echo "CI run $1: success" ;; esac\n' > "$t/stub2/run-view"
ok "$(stub2 "$here/archive-review.sh" 15 75) $(tail -n 1 "$t/out") $(held15 50000Z)" "1 archive-review: the log of run 201 could not be read (failed to get run log: HTTP 403: API rate limit exceeded (https://api.github.com/repos/o/r/actions/runs/201/logs)); nothing was saved none" "a log that cannot be read for another reason (a rate limit) stops the archive: exit 1, nothing saved"
printf '#!/bin/sh\ncase "$*" in *--log*) echo "run $1 is still in progress; logs will be available when it is complete" >&2; exit 1 ;; *) echo "CI run $1: in_progress" ;; esac\n' > "$t/stub2/run-view"
ok "$(stub2 "$here/archive-review.sh" 15 76) $(tail -n 1 "$t/out") $(held15 60000Z)" "1 archive-review: the log of run 201 could not be read (run 201 is still in progress; logs will be available when it is complete); nothing was saved none" "a run still in progress stops the archive: exit 1, nothing saved"
echo "slice: $pass/$((pass + fail)) passed"
[ "$fail" -eq 0 ]
