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
if [ "${FOCUS:-}" = thirty ]; then
git init -q --bare "$t/thirty.git" && mkdir -p "$t/thirty"
racers=() thirty="" thirty_tree=""
for i in $(seq -w 1 30); do mkdir -p "$t/thirty/$i" && echo "log $i of thirty" > "$t/thirty/$i/a.txt"; done
for i in $(seq -w 1 30); do
  (cd "$repo" && QA_LOGS_REMOTE="$t/thirty.git" QA_LOGS_RACE_MS="240000 250 2000" "$here/save-log.sh" "$t/thirty/$i" "evals/thirty/20261224T0000${i}Z" > "$t/thirty/$i.out" 2>&1; echo $? > "$t/thirty/$i.rc") &
  racers+=($!)
done
wait "${racers[@]}"
for i in $(seq -w 1 30); do
  thirty+="$(cat "$t/thirty/$i.rc")"
  grep -qx 0 "$t/thirty/$i.rc" || thirty+=" [$i: $(tail -n 1 "$t/thirty/$i.out")] "
  thirty_tree+="$(printf '100644 blob %s\tevals/thirty/20261224T0000%sZ/a.txt' "$(git hash-object "$t/thirty/$i/a.txt")" "$i")"$'\n'
done
ok "$thirty" "$(printf '0%.0s' $(seq 30))" "thirty saves started at once against one remote all exit 0"
ok "$(git -C "$t/thirty.git" ls-tree -r qa-logs evals/thirty)"$'\n' "$thirty_tree" "and the branch holds the thirty folders, each byte for byte what was saved"
ok "$(git -C "$t/thirty.git" rev-list --count qa-logs) $(git -C "$t/thirty.git" rev-list --count --min-parents=2 qa-logs) $(git -C "$t/thirty.git" rev-list --count --max-parents=0 qa-logs)" "30 0 1" "and its history is linear: thirty commits, no merge, one root"
[ -z "${THIRTY_KEEP:-}" ] || cp "$t"/thirty/*.out "$THIRTY_KEEP"/
else
git init -q --bare "$t/racing.git" && git init -q --bare "$t/refetch.git" && git init -q --bare "$t/longerr.git"
ok "$(QA_LOGS_REMOTE="$t/racing.git" save "$t/logs" "evals/racing/20261223T000000Z") $(QA_LOGS_REMOTE="$t/refetch.git" save "$t/logs" "evals/refetch/20261223T000000Z") $(QA_LOGS_REMOTE="$t/longerr.git" save "$t/logs" "evals/longerr/20261223T000000Z")" "0 0 0" "three more remotes get a qa-logs branch"
cat > "$t/refetch.git/hooks/pre-receive" <<HOOK
#!/bin/sh
[ -e "$t/refetch.refused" ] && exit 0
: > "$t/refetch.refused"
echo "error: cannot lock ref 'refs/heads/qa-logs': is at 1111111111111111111111111111111111111111 but expected 0000000000000000000000000000000000000000" >&2
exit 1
HOOK
mkdir -p "$t/git-refetch" && printf '#!/bin/sh\ncase " $* " in *" fetch -q --depth 1 "*) echo x >> "%s"; [ "$(grep -c "" "%s")" = 2 ] && exit 128 ;; esac\nexec "%s" "$@"\n' "$t/refetch.n" "$t/refetch.n" "$(command -v git)" > "$t/git-refetch/git"
chmod 700 "$t/refetch.git/hooks/pre-receive" "$t/git-refetch/git"
ok "$(PATH="$t/git-refetch:$PATH" QA_LOGS_REMOTE="$t/refetch.git" QA_LOGS_RACE_MS="20000 100 400" save "$t/logs" "evals/refetch/20261224T000000Z") $(grep -c '^save-log: qa-logs could not be fetched for attempt 2, after a race with another push; trying again$' "$t/out") $(git -C "$t/refetch.git" cat-file -e qa-logs:evals/refetch/20261224T000000Z/a.txt && echo landed)" "0 1 landed" "a retry whose fetch fails, as when the ref moves under it, waits and tries again, and the save lands"
cat > "$t/longerr.git/hooks/pre-receive" <<HOOK
#!/bin/sh
[ -e "$t/longerr.refused" ] && exit 0
: > "$t/longerr.refused"
echo "error: cannot lock ref 'refs/heads/qa-logs': is at 1111111111111111111111111111111111111111 but expected 0000000000000000000000000000000000000000" >&2
seq 4000 | sed 's/^/a long refusal, line /' >&2
exit 1
HOOK
chmod 700 "$t/longerr.git/hooks/pre-receive"
ok "$(QA_LOGS_REMOTE="$t/longerr.git" QA_LOGS_RACE_MS="20000 100 400" save "$t/logs" "evals/longerr/20261224T000000Z") $(grep -c 'not a race' "$t/out") $(git -C "$t/longerr.git" cat-file -e qa-logs:evals/longerr/20261224T000000Z/a.txt && echo landed)" "0 0 landed" "a race refusal followed by 130 KB of text is still read as a race (pipefail with grep -q once took it for another error), and the save lands"
cat > "$t/racing.git/hooks/pre-receive" <<HOOK
#!/bin/sh
date +%s%3N >> "$t/racing.tries"
echo "error: cannot lock ref 'refs/heads/qa-logs': is at 1111111111111111111111111111111111111111 but expected 0000000000000000000000000000000000000000" >&2
exit 1
HOOK
chmod 700 "$t/racing.git/hooks/pre-receive"
before="$(date +%s%3N)"
racing() { (cd "$repo" && QA_LOGS_REMOTE="$t/racing.git" QA_LOGS_RACE_MS="4000 100 400" timeout -k 5 60 "$here/save-log.sh" "$t/logs" "evals/racing/20261224T000000Z" > "$t/racing.out$1" 2>&1); echo $?; }
ok "$(racing 1)" 1 "a remote that refuses every push as a race ends the save with exit 1"
after="$(date +%s%3N)"
ok "$(grep -cE '^save-log: could not push in 4 s \(pushes lost to a race: '"$(grep -c '' "$t/racing.tries")"'; retries that could not fetch qa-logs: 0\); nothing was saved, run the same save again$' "$t/racing.out1") $((after - before >= 4000)) $((after - $(head -n 1 "$t/racing.tries") < 7000)) $(($(grep -c '' "$t/racing.tries") > 2))" "1 1 1 1" "at its 4 s deadline, not sooner and not much later, after more than two tries, and says so"
ok "$(racing 2) $(for o in 1 2; do sed -n 's/^save-log: trying again in \([0-9.]*\) s (window [0-9.]* s)$/\1/p' "$t/racing.out$o" | head -n 3 | tr '\n' ' '; echo; done | awk 'NR == 1 {a = $0} NR == 2 {b = $0} {for (i = 1; i <= NF; i++) if ($i > 0.1 * 2 ^ (i - 1)) over++} END {print (a != b ? "differ" : "same"), over + 0}')" "1 differ 0" "a second save draws other waits, each within its window: 0.1 s, then 0.2 s, then 0.4 s"
ok "$(grep -cxF 'race="${QA_LOGS_RACE_MS:-240000 2000 8000}"' "$here/save-log.sh") $(grep -cF 'window that starts at 2 s and doubles up to 8 s, until 240 s after the first try' "$here/save-log.sh")" "1 1" "the real race times: a window of 2 s doubling up to 8 s and a deadline of 240 s, as the header states"
mkdir -p "$t/git-nofetch" && printf '#!/bin/sh\ncase " $* " in *" fetch -q --depth 1 "*) echo x >> "%s"; [ "$(grep -c "" "%s")" -gt 1 ] && exit 128 ;; esac\nexec "%s" "$@"\n' "$t/nofetch.n" "$t/nofetch.n" "$(command -v git)" > "$t/git-nofetch/git" && chmod 700 "$t/git-nofetch/git"
ok "$(PATH="$t/git-nofetch:$PATH" racing 3) $(grep -cxE "save-log: could not push in 4 s \\(pushes lost to a race: 1; retries that could not fetch qa-logs: $(grep -c '^save-log: qa-logs could not be fetched for attempt' "$t/racing.out3")\\); nothing was saved, run the same save again" "$t/racing.out3") $(($(grep -c '^save-log: qa-logs could not be fetched for attempt' "$t/racing.out3") > 2))" "1 1 1" "a save whose one push lost a race and whose retries could not fetch qa-logs says so at its deadline"
windows() { sed -n 's/^save-log: trying again in [0-9.]* s (window \([0-9.]*\) s)$/\1/p' "$t/racing.out$1"; }
ok "$(windows 3 | head -n 4 | paste -sd ' ') $(windows 1 | awk '{w = 100 * 2 ^ (NR - 1); if (w > 400) w = 400; if (int($1 * 1000 + 0.5) != w) bad++} END {print (NR > 1 && !bad)}')" "0.100 0.200 0.400 0.400 1" "the window starts at 0.1 s and doubles up to its 0.4 s cap: 0.1, 0.2, 0.4, then 0.4, in both 4 s saves"
ok "$(QA_LOGS_RACE_MS='x[$(touch '"$t"'/raced)] 1 1' save "$t/logs" "evals/racing/20261224T000001Z") $([ -e "$t/raced" ] && echo ran || echo none)" "1 none" "a QA_LOGS_RACE_MS that is not three whole numbers stops the save (exit 1) before any of it is evaluated"
[ -z "${RACING_KEEP:-}" ] || cp "$t"/racing.out* "$t"/racing.tries "$RACING_KEEP"/ 2>/dev/null
[ -z "${RACING_KEEP:-}" ] || printf "margin_ms %s tries %s waits_out1 %s waits_out3 %s nofetch_lines_out3 %s\n" "$((after - $(head -n 1 "$t/racing.tries")))" "$(grep -c "" "$t/racing.tries")" "$(grep -c "^save-log: trying again" "$t/racing.out1")" "$(grep -c "^save-log: trying again" "$t/racing.out3")" "$(grep -c "^save-log: qa-logs could not be fetched" "$t/racing.out3")" > "$RACING_KEEP/margin.txt"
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
scopeval="ghh_$(head -c 90 /dev/urandom | base64 | tr -dc A-Za-z0-9 | head -c 43)"
link="https://app.example/review/o/r/pull/11?scope=$scopeval&tab=1"
jq -n --arg b "$QA see [the review]($link). Verdict: pass" --arg sha "$sha" '{id:21, user:{login:"o"}, body:$b, commit_id:$sha, submitted_at:"2026-11-29T02:00:00Z", html_url:"https://x/r"}' > "${A}_pulls_11_reviews_21"
jq -s . "${A}_pulls_11_reviews_21" > "${A}_pulls_11_reviews"
jq -n --arg b "Walkthrough [open]($link) &amp;scope=$scopeval" '[{id:31, created_at:"2026-11-29T01:00:00Z", html_url:"https://x/c", body:$b}]' > "${A}_issues_11_comments"
printf '#!/bin/sh\necho 41\n' > "$t/stub/run-list"; chmod +x "$t/stub/run-list"
printf '#!/bin/sh\ncase "$*" in *--log*) echo "fetched %s" ;; *) echo "CI run 41: success %s" ;; esac\n' "$link" "$link" > "$t/stub/run-view"; chmod +x "$t/stub/run-view"
ok "$(stub "$here/archive-review.sh" 11 21)" 0 "archive-review.sh saves a review whose comments carry a scope= link"
saved="$(for f in review.md comments.md ci-runs.txt run-41.log; do git -C "$t/remote.git" show "qa-logs:pr/11/1234567/review-20261129T020000Z/$f" 2>/dev/null; done)"
ok "$(grep -o 'scope=masked' <<<"$saved" | wc -l)" 5 "the scope= value is masked in the review, the comment (also as &amp;), the run list and the run log"
ok "$(grep -cF "${scopeval:4}" <<<"$saved")" 0 "and no part of the saved archive holds it"
d11="pr/11/1234567/review-20261129T020000Z"
printf '#!/bin/sh\necho "read at another moment"\n' > "$t/stub/run-view"
jq '.id = 23 | .submitted_at = "2026-11-29T03:00:00Z"' "${A}_pulls_11_reviews_21" > "${A}_pulls_11_reviews_23"
jq '.id = 22' "${A}_pulls_11_reviews_21" > "${A}_pulls_11_reviews_22"
echo '{"sha":"0000000000000000000000000000000000000000"}' > "${A}_commits_qa-logs"
ok "$(stub "$here/archive-review.sh" 11 23) $(git -C "$t/remote.git" show "qa-logs:pr/11/1234567/review-20261129T030000Z/review.md" | head -n 1)" "0 # Review 23 on #11" "archive-review.sh saves a review that qa-logs does not hold, as before"
tip11="$(git -C "$t/remote.git" rev-parse qa-logs)"
echo "{\"sha\":\"$tip11\"}" > "${A}_commits_qa-logs"
git -C "$t/remote.git" show "qa-logs:$d11/review.md" > "${A}_contents_${d11//\//_}_review.md"
ok "$(stub "$here/archive-review.sh" 11 21) $(cat "$t/out") $(git -C "$t/remote.git" rev-parse qa-logs)" "0 url: https://github.com/o/r/tree/$tip11/$d11 (review 21 on #11 is archived already) $tip11" "a review whose folder holds its review.md already, with run logs read at another moment, is archived already: exit 0, one line with the link, nothing pushed"
ok "$(stub "$here/archive-review.sh" 11 22) $(cat "$t/out") $(git -C "$t/remote.git" rev-parse qa-logs)" "1 archive-review: $d11 in qa-logs holds another review, not review 22 on #11; nothing was saved $tip11" "a review whose folder name is taken by another review's id is an error (exit 1), and nothing is pushed"
fi
echo "focused self-test: $pass/$((pass + fail)) passed"
[ "$fail" -eq 0 ]
