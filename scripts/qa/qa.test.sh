#!/usr/bin/env bash
# qa.test.sh: self-test of scripts/qa/ against a local bare repository (never the real qa-logs).
# Needs git, node and gitleaks. Run: bash scripts/qa/qa.test.sh   (CI: workflow qa-scripts)
# Each check names the failure it guards against: QA review 6103310703 on #18 (M1-M9, S1-S4) and
# QA review 6103674627 (SF1-SF6, N1-N11). archive-ci-run.sh, archive-pr.sh and qa-log.mjs run
# against a stub gh on PATH that serves fixtures, so nothing here touches GitHub.
set -uo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
repo="$(git -C "$here" rev-parse --show-toplevel)"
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

# M1: a path outside the layout is refused.
ok "$(save "$t/logs" random/place)" 2 "M1 a path outside the layout exits 2"
ok "$(save "$t/logs" "pr/1/abcdef0/review-20261129T000000Z/../../x")" 2 "M1 .. in a path exits 2"
# The layouts, new and old CI folders included, are accepted.
ok "$(save "$t/logs" "ci/2026-11-29/ci-123-2-abcdef0")" 0 "layout ci/<date>/<workflow>-<run>-<attempt>-<sha7> is saved"
ok "$(save "$t/logs" "ci/2026-11-29/123-abcdef0")" 0 "the old layout ci/<date>/<run>-<sha7> is still accepted"
# M2: an existing folder is never overwritten.
mkdir -p "$t/logs-other" && echo "other content" > "$t/logs-other/a.txt"
ok "$(save "$t/logs-other" "ci/2026-11-29/ci-123-2-abcdef0") $(grep -c 'already exists in qa-logs with other content' "$t/out")" "1 1" "M2 saving other content to an existing folder exits 1: it is never overwritten"
commits="$(git -C "$t/remote.git" rev-list --count qa-logs)"
ok "$(save "$t/logs" "ci/2026-11-29/ci-123-2-abcdef0") $(grep -c '^saved: ci/2026-11-29/ci-123-2-abcdef0$' "$t/out") $(($(git -C "$t/remote.git" rev-list --count qa-logs) - commits))" "0 1 0" "saving the same files to a folder that holds them byte for byte reports saved (exit 0) and commits nothing"
# M4: saves only append (no force push): the first commit is an ancestor of the last.
first="$(git -C "$t/remote.git" rev-list --max-parents=0 qa-logs)"
ok "$(save "$t/logs" "pr/1/abcdef0/review-20261129T000001Z")" 0 "a review folder is saved"
git -C "$t/remote.git" merge-base --is-ancestor "$first" qa-logs; ok $? 0 "M4 history only grows (first commit is an ancestor of the tip)"
ok "$(git -C "$t/remote.git" rev-list --count qa-logs)" 3 "M4 three saves, three commits"
# M3, S1: secrets are refused, and nothing is saved without gitleaks.
mkdir -p "$t/secret"; tok="$(fake_token)"; echo "token=$tok" > "$t/secret/out.txt"
ok "$(save "$t/secret" "pr/1/abcdef0/review-20261129T000002Z")" 3 "M3 a folder holding a GitHub token exits 3 (may not be kept)"
ok "$(grep -cvE '^(RuleID|File|Line|Fingerprint|save-log):|^$' "$t/out")" 0 "P4 a refusal, printed in public Actions logs, holds each finding's rule, file and line, and nothing of its line"
grep -qF -- "${tok:4}" "$t/out"; ok $? 1 "P4 and never hold the token"
grep -qE '^File: +out.txt$' "$t/out"; ok $? 0 "the finding names the file as it is in the folder, not the scan copy"
mkdir -p "$t/envtok"; tok="$(fake_token)"; echo "x $tok" > "$t/envtok/env.txt"
ok "$(GH_TOKEN="$tok" save "$t/envtok" "pr/1/abcdef0/review-20261129T000003Z")" 3 "a folder holding the value of \$GH_TOKEN exits 3"
ok "$(cd "$repo" && PATH=/usr/bin:/bin "$here/save-log.sh" "$t/logs" "pr/1/abcdef0/review-20261129T000004Z" >"$t/nogl" 2>&1; echo $?)" 1 "S1 without gitleaks nothing is saved (exit 1)"
grep -q 'gitleaks is not installed' "$t/nogl"; ok $? 0 "S1 and the message says why"
git -C "$t/remote.git" cat-file -e "qa-logs:pr/1/abcdef0/review-20261129T000004Z" 2>/dev/null; ok $? 128 "S1 and the folder is not on the branch"
# M8: in GitHub run logs only the generic rule is relaxed; a provider token is still refused.
# The high-entropy value is made at run time, so the repository holds no secret-looking literal.
mkdir -p "$t/runlog" && echo "api_key = '$(head -c 60 /dev/urandom | base64 | tr -dc A-Za-z0-9 | head -c 32)'" > "$t/runlog/run-123.log"
ok "$(save "$t/runlog" "ci/2026-11-29/ci-124-1-abcdef0")" 0 "M8 an entropy match in run-123.log is kept (masked test data)"
mkdir -p "$t/runlog2" && echo "token $(fake_token)" > "$t/runlog2/run-125.log"
ok "$(save "$t/runlog2" "ci/2026-11-29/ci-125-1-abcdef0")" 3 "M8 a GitHub token in run-125.log is refused"
jwt="$(sed -nE "s/^  JWT_SECRET: '([^']+)',$/\1/p" "$repo/apps/api/src/modules/config/config.test.ts")"
jwt_lines="$(grep -hF -- "$jwt" "$repo/apps/api/src/modules/config/config.test.ts" "$repo/.gitleaks.toml")"
mkdir -p "$t/jwt/fixture" "$t/jwt/shape" "$t/jwt/near" && printf '%s\n' "$jwt_lines" > "$t/jwt/fixture/out.txt"
ok "$((${#jwt} >= 10)) $(grep -c '' "$t/jwt/fixture/out.txt")" "1 2" "the JWT_SECRET fixture is read from config.test.ts, with the two lines of the repository that hold it"
ok "$(save "$t/jwt/fixture" "pr/86/abcdef0/fix-20261223T000001Z")" 0 "a log holding the JWT_SECRET fixture of config.test.ts is saved"
printf '%s\n' "${jwt_lines//"$jwt"/"$(tr 'a-z0-9' 'n-za-m5-90-4' <<<"$jwt")"}" > "$t/jwt/shape/out.txt"
ok "$(save "$t/jwt/shape" "pr/86/abcdef0/fix-20261223T000002Z") $(grep -cxE 'RuleID: +generic-api-key' "$t/out")" "3 2" "a log holding another value of the fixture's shape, in the same two lines, is refused"
for ((i = 0; i < ${#jwt}; i++)); do printf '%s\n' "${jwt_lines//"$jwt"/"${jwt:0:i}_${jwt:i+1}"}" > "$t/jwt/near/$i.txt"; done
printf '%s\n' "${jwt_lines//"$jwt"/"x$jwt"}" > "$t/jwt/near/before.txt" && printf '%s\n' "${jwt_lines//"$jwt"/"${jwt}4"}" > "$t/jwt/near/after.txt"
ok "$(save "$t/jwt/near" "pr/86/abcdef0/fix-20261223T000003Z") $(grep -E '^File:' "$t/out" | sort -u | wc -l | tr -d ' ')" "3 $((${#jwt} + 2))" "a log holding the fixture with any one character changed, or one added at either end, is refused, each file of it"
mkdir -p "$t/jwt/eq" "$t/jwt/eq4" && for e in = == ===; do printf '%s\n' "${jwt_lines//"$jwt"/"$e$jwt"}" > "$t/jwt/eq/${#e}.txt"; done && printf '%s\n' "${jwt_lines//"$jwt"/"====$jwt"}" > "$t/jwt/eq4/out.txt"
ok "$(save "$t/jwt/eq" "pr/86/abcdef0/fix-20261223T000004Z") $(save "$t/jwt/eq4" "pr/86/abcdef0/fix-20261223T000005Z") $(grep -cxE 'RuleID: +generic-api-key' "$t/out")" "0 3 2" "in KEY: '...', one, two or three = before the fixture are saved, as gitleaks reads them into the assignment, and four are refused"
mkdir -p "$t/jwt/case" && printf '%s\n' "${jwt_lines//"$jwt"/"${jwt^^}"}" > "$t/jwt/case/out.txt"
ok "$(save "$t/jwt/case" "pr/86/abcdef0/fix-20261223T000006Z") $(grep -cxE 'RuleID: +generic-api-key' "$t/out")" "3 2" "a log holding the fixture in upper case is refused: the allowance matches its case"
# Pushes racing each other all land.
for i in 1 2 3; do (cd "$repo" && "$here/save-log.sh" "$t/logs" "evals/race-test/20261129T00000${i}Z" >/dev/null 2>&1; echo $? > "$t/race$i") & done; wait
ok "$(cat "$t/race1" "$t/race2" "$t/race3" | tr -d '\n')" 000 "three saves at once all exit 0"
ok "$(git -C "$t/remote.git" ls-tree --name-only qa-logs:evals/race-test | wc -l | tr -d ' ')" 3 "M4 and all three folders are on the branch (a force push would drop one)"
grep -nE 'push[^#]*( -f\b|--force|\+[a-z])' "$here/save-log.sh" >/dev/null; ok $? 1 "M4 save-log.sh never force-pushes (the branch protection refuses it too)"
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
[ "\$(cat "$t/racing.tries" 2>/dev/null | wc -l)" -lt 300 ] || exit 1
echo "\$((\$(cat "$t/clock.now") - \$(head -n 1 "$t/clock.log")))" >> "$t/racing.tries"
echo "error: cannot lock ref 'refs/heads/qa-logs': is at 1111111111111111111111111111111111111111 but expected 0000000000000000000000000000000000000000" >&2
exit 1
HOOK
mkdir -p "$t/clock"
cat > "$t/clock/date" <<CLOCK
#!/bin/sh
[ "\$*" = +%s%3N ] && [ "\$(grep -c '' "$t/clock.log")" -lt 100 ] || exit 1
tee -a "$t/clock.log" < "$t/clock.now"
echo "\$((\$(cat "$t/clock.now") + 1))" > "$t/clock.now"
CLOCK
cat > "$t/clock/sleep" <<CLOCK
#!/bin/sh
case "\$1" in "" | *[!0-9.]* | *.*.*) exit 1 ;; esac
echo "\$((\$(cat "$t/clock.now") + \$(awk -v s="\$1" 'BEGIN { printf "%d", s * 1000 + 0.5 }')))" > "$t/clock.now"
CLOCK
chmod 700 "$t/racing.git/hooks/pre-receive" "$t/clock/date" "$t/clock/sleep"
racing() { date +%s%3N > "$t/clock.now" && : > "$t/clock.log" && (cd "$repo" && PATH="$t/clock:$PATH" QA_LOGS_REMOTE="$t/racing.git" QA_LOGS_RACE_MS="${2:-4000 100 400}" "$here/save-log.sh" "$t/logs" "evals/racing/20261224T000000Z" > "$t/racing.out$1" 2>&1); echo $?; mv "$t/clock.log" "$t/clock.log$1"; }
ok "$(racing 1)" 1 "a remote that refuses every push as a race ends the save with exit 1"
ok "$(grep -cE '^save-log: could not push in 4 s \(pushes lost to a race: '"$(grep -c '' "$t/racing.tries")"'; retries that could not fetch qa-logs: 0\); nothing was saved, run the same save again$' "$t/racing.out1") $(awk 'NR == 1 {first = $1} NR > 1 && last - first >= 4000 {late = 1} {last = $1} END {print (NR > 1 && last - first >= 4000), (NR > 1 && !late && last - first < 7000)}' "$t/clock.log1") $(($(grep -c '' "$t/racing.tries") > 2))" "1 1 1 1" "at its 4 s deadline, not sooner and not much later, after more than two tries, and says so"
ok "$(racing 2) $(for o in 1 2; do sed -n 's/^save-log: trying again in \([0-9.]*\) s (window [0-9.]* s)$/\1/p' "$t/racing.out$o" | head -n 3 | tr '\n' ' '; echo; done | awk 'NR == 1 {a = $0} NR == 2 {b = $0} {for (i = 1; i <= NF; i++) if ($i > 0.1 * 2 ^ (i - 1)) over++} END {print (a != b ? "differ" : "same"), over + 0}')" "1 differ 0" "a second save draws other waits, each within its window: 0.1 s, then 0.2 s, then 0.4 s"
ok "$(grep -cxF 'race="${QA_LOGS_RACE_MS:-240000 2000 8000}"' "$here/save-log.sh") $(grep -cF 'window that starts at 2 s and doubles up to 8 s, until 240 s after the first try' "$here/save-log.sh")" "1 1" "the real race times: a window of 2 s doubling up to 8 s and a deadline of 240 s, as the header states"
mkdir -p "$t/git-nofetch" && printf '#!/bin/sh\ncase " $* " in *" fetch -q --depth 1 "*) echo "$(($(cat "%s") - $(head -n 1 "%s")))" >> "%s"; [ "$(grep -c "" "%s")" -gt 1 ] && exit 128 ;; esac\nexec "%s" "$@"\n' "$t/clock.now" "$t/clock.log" "$t/nofetch.n" "$t/nofetch.n" "$(command -v git)" > "$t/git-nofetch/git" && chmod 700 "$t/git-nofetch/git"
ok "$(PATH="$t/git-nofetch:$PATH" racing 3) $(grep -cxE "save-log: could not push in 4 s \\(pushes lost to a race: 1; retries that could not fetch qa-logs: $(grep -c '^save-log: qa-logs could not be fetched for attempt' "$t/racing.out3")\\); nothing was saved, run the same save again" "$t/racing.out3") $(($(grep -c '^save-log: qa-logs could not be fetched for attempt' "$t/racing.out3") > 2))" "1 1 1" "a save whose one push lost a race and whose retries could not fetch qa-logs says so at its deadline"
ok "$(awk '$1 > 4000 {late++} END {print late + 0, (NR > 6)}' "$t/racing.tries" "$t/nofetch.n")" "0 1" "no push and no fetch of the three saves starts after their 4 s deadline: a wait that reaches it is the last"
windows() { sed -n 's/^save-log: trying again in [0-9.]* s (window \([0-9.]*\) s)$/\1/p' "$t/racing.out$1"; }
ok "$(windows 3 | head -n 4 | paste -sd ' ') $(windows 1 | awk '{w = 100 * 2 ^ (NR - 1); if (w > 400) w = 400; if (int($1 * 1000 + 0.5) != w) bad++} END {print (NR > 1 && !bad)}')" "0.100 0.200 0.400 0.400 1" "the window starts at 0.1 s and doubles up to its 0.4 s cap: 0.1, 0.2, 0.4, then 0.4, in both 4 s saves"
drawing() { echo "unset RANDOM; RANDOM=$1" > "$t/draw"; echo "$(BASH_ENV="$t/draw" racing "$1" "1000 100 400") $(sed -n 's/^save-log: trying again in \([0-9.]*\) s .*/\1/p' "$t/racing.out$1" | paste -sd ' ')"; }
top="$(drawing 32767)" half="$(drawing 16384)"
ok "${top% *}|${half% *}" "1 0.099 0.199 0.399|1 0.050 0.100 0.200 0.200 0.200 0.200" "a wait is its draw's share of its window, never more: with RANDOM held at its largest value each wait is 1 ms under the window, and with RANDOM held at half of its range, half the window"
ok "${top##* } ${half##* } $(for r in 32767 16384; do awk 'NR == 1 {first = $1} END {print $1 - first}' "$t/clock.log$r"; done | paste -sd ' ')" "0.296 0.037 1001 1001" "a wait that would pass the deadline is cut to the time left, in what the save prints and in what it sleeps: the last clock reading of a 1,000 ms save is at 1,001 ms"
ok "$(QA_LOGS_RACE_MS='x[$(touch '"$t"'/raced)] 1 1' save "$t/logs" "evals/racing/20261224T000001Z") $([ -e "$t/raced" ] && echo ran || echo none)" "1 none" "a QA_LOGS_RACE_MS that is not three whole numbers stops the save (exit 1) before any of it is evaluated"
ok "$(QA_LOGS_RACE_MS="1 2" save "$t/logs" random/place) $(QA_LOGS_RACE_MS="1 2" save "$t/logs" evals/review/trend.md) $(QA_LOGS_RACE_MS="1000000000 1 1" save "$t/logs" "evals/racing/20261224T000001Z") $(grep -c 'not three whole numbers of at most nine digits' "$t/out")" "2 2 1 1" "with a malformed QA_LOGS_RACE_MS a path outside the layout is still refused as one (exit 2), and ten digits in a good path are told the limit of nine (exit 1)"
# S4, M5: only allowed report files are kept, within size limits, and every drop is recorded.
mkdir -p "$t/dl/test-reports/apps/api/reports" "$t/dl/test-reports-api" "$t/dl/evil" "$t/arch"
echo '<testsuites tests="1" failures="1"/>' > "$t/dl/test-reports/apps/api/reports/junit.xml"
echo '<testsuites tests="36" failures="0"/>' > "$t/dl/test-reports-api/junit-int.xml"
echo 'alert(1)' > "$t/dl/evil/payload.js"
head -c 3000000 /dev/zero | tr '\0' x > "$t/dl/evil/huge.xml"
"$here/keep-reports.sh" "$t/dl" "$t/arch"
ok "$(find "$t/arch/reports" -type f | wc -l | tr -d ' ')" 2 "M5 S4 both JUnit reports kept, from test-reports and test-reports-api"
ok "$(grep -c '' "$t/arch/dropped.txt")" 2 "S4 a .js file and a 3 MB file are dropped and recorded"
# M6: the summary counts failures.
echo '{"run":1,"jobs":[]}' > "$t/arch/meta.json"
node "$here/junit-summary.mjs" "$t/arch" | grep -q '| reports/test-reports/apps/api/reports/junit.xml | 1 | 1 |'; ok $? 0 "M6 summary.md shows failures=1"
# M7, M9, B1, S3: workflow settings that keep every result.
grep -qE '^ *concurrency:' "$repo/.github/workflows/test-logs.yml"; ok $? 1 "B1 M7 test-logs has no concurrency group (a group cancels pending archives)"
grep -q -- '--outputFile.junit=reports/junit.xml' "$repo/.github/workflows/ci.yml"; ok $? 0 "M9 the unit job writes JUnit reports"
grep -q -- '--outputFile.junit=reports/junit-int.xml' "$repo/.github/workflows/ci.yml"; ok $? 0 "M9 the api job writes JUnit reports"
grep -q 'archive-ci-run.sh "$RUN_ID" "$RUN_ATTEMPT"' "$repo/.github/workflows/test-logs.yml"; ok $? 0 "S3 test-logs passes the run attempt to the archive"
ok "$(awk '/QA_LOGS_REPLACE=qa-log.md scripts\/qa\/save-log.sh/ {q = NR} /^        run: node scripts\/qa\/eval-trend.mjs --save$/ && q {print "after"}' "$repo/.github/workflows/qa-log.yml")" after "proof 11 qa-log rebuilds the review trend page in a step after the QA log is saved"
ok "$(awk '/^      - name: Rebuild the review trend page$/ {on = 1; print; next} on && /^      - / {exit} on {print}' "$repo/.github/workflows/qa-log.yml")" "      - name: Rebuild the review trend page
        env:
          GH_TOKEN: \${{ github.token }}
          GIT_AUTHOR_NAME: github-actions[bot]
          GIT_AUTHOR_EMAIL: 41898282+github-actions[bot]@users.noreply.github.com
        run: node scripts/qa/eval-trend.mjs --save" "S4 the trend step pushes with GH_TOKEN and the QA log step's author variables"
# --- QA review 6103674627 on #18 -------------------------------------------------------------
png1x1() { base64 -d <<<'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg=='; }
# zip <out> <name-inside> <content-file>: a stored (uncompressed) zip, so its size is predictable.
mkzip() { python3 -c 'import sys,zipfile; z=zipfile.ZipFile(sys.argv[1],"w",zipfile.ZIP_STORED); z.write(sys.argv[3],sys.argv[2]); z.close()' "$@"; }
fx_limit=60
fx() {
  local rc=0
  timeout "$fx_limit" python3 -c '
import io, os, struct, sys, zipfile, zlib
out, kind = sys.argv[1], sys.argv[2]
tok = sys.argv[3].encode() if len(sys.argv) > 3 else b""
png = bytes.fromhex("89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000d4944415478da63646060f85f0f0002870180eb47ba920000000049454e44ae426082")
def zipped(name, data):
    b = io.BytesIO()
    with zipfile.ZipFile(b, "w", zipfile.ZIP_DEFLATED) as z: z.writestr(name, data)
    return b.getvalue()
def chunk(t, d): return struct.pack(">I", len(d)) + t + d + struct.pack(">I", zlib.crc32(t + d))
def nul_free_deflate(prefix):
    for _ in range(1000):
        blob = zlib.compress(prefix + b"ghp_" + os.urandom(18).hex().encode() + b" " + os.urandom(8).hex().encode())
        if b"\0" not in blob: return blob
    sys.exit(f"fx {kind}: no NUL-free deflate in 1000 tries")
if kind == "png": data = png
elif kind == "png+zip": data = png + zipped("network.har", b"{\"authorization\":\"token " + tok + b"\"}")
elif kind == "ztxt": data = png[:-12] + chunk(b"zTXt", b"Comment\0\0" + zlib.compress(b"token " + tok)) + png[-12:]
elif kind == "jpg": data = b"\xff\xd8\xff\xe0\x00\x10JFIF\x00\x01\x01\x00\x00\x01\x00\x01\x00\x00token " + tok + b"\xff\xd9"
elif kind.startswith("zip"):
    data = b"token " + tok
    for i in range(int(kind[3:])): data = zipped("network.har" if i == 0 else "inner.zip", data)
elif kind == "tail": data = b"x" * 1100000 + b"\n\0\0" + zlib.compress(b"token " + tok)
elif kind == "zlibtail": data = b"x" * 1100000 + b"\n" + nul_free_deflate(b"authorization: token ")
elif kind == "latin1": data = ("café token " + tok.decode() + "\n").encode("latin-1")
elif kind == "utf16": data = ("token " + tok.decode() + "\n").encode("utf-16")
open(out, "wb").write(data)
' "$@" || rc=$?
  [ "$rc" = 0 ] || { fail=$((fail + 1)); echo "FAIL fx could not build the $2 fixture (exit $rc)"; }
}
n=0
refused() {
  local d="$t/a/$n-$1"; mkdir -p "$d"
  echo "token $(fake_token)" > "$d/$1"
  save "$d" "pr/2/abcdef0/live-20261129T0001$(printf %02d "$n")Z"
}
ok "$(fail=0; fx "$t/nokind.bin" nokind 2>/dev/null; echo "fail=$fail")" "FAIL fx could not build the nokind fixture (exit 1)
fail=1" "S1 a fixture fx cannot build fails the suite by name, without waiting"
mkdir -p "$t/fxpy" && printf 'import os, time, zlib\nreal = zlib.compress\ndef compress(data, *args, **kwargs):\n    time.sleep(float(os.environ.pop("FX_SLEEP", "0")))\n    nul = os.environ.get("FX_NUL", "")\n    if nul and nul.encode() in data:\n        return b"\\0"\n    return real(data, *args, **kwargs)\nzlib.compress = compress\n' > "$t/fxpy/sitecustomize.py"
start=$SECONDS
ok "$(fail=0; PYTHONPATH="$t/fxpy" FX_NUL="authorization: token " fx "$t/fx-bound.bin" zlibtail "$(fake_token)" 2>&1; echo "fail=$fail $((SECONDS - start < 20))")" "fx zlibtail: no NUL-free deflate in 1000 tries
FAIL fx could not build the zlibtail fixture (exit 1)
fail=1 1" "S3 a fixture search that can never succeed stops at its bound and fails the suite by name, within seconds"
start=$SECONDS
ok "$(fail=0; fx_limit=2; PYTHONPATH="$t/fxpy" FX_SLEEP=30 fx "$t/fx-slow.bin" zlibtail "$(fake_token)" 2>&1; echo "fail=$fail $((SECONDS - start < 20))")" "FAIL fx could not build the zlibtail fixture (exit 124)
fail=1 1" "S3 a fixture build that hangs is stopped at fx's time limit and fails the suite by name"
given="$(fake_token)"
ok "$(fail=0; PYTHONPATH="$t/fxpy" FX_NUL="$given" fx "$t/fx-given.bin" zlibtail "$given" 2>&1; echo "fail=$fail")" "fail=0" "S3 the fixture never depends on the token it is given: one that no deflate can carry without a NUL still builds"
n=1; ok "$(refused shot.png)" 3 "SF1 a shot.png that is really text (holding a token) is scanned and refused"
n=2; ok "$(refused notes.gif)" 3 "SF-A plain text named notes.gif holding a token is scanned and refused"
grep -qE '^File: +notes.gif$' "$t/out"; ok $? 0 "SF-A and the finding names notes.gif"
n=3; ok "$(refused diagram.svg)" 3 "SF-A plain text named diagram.svg holding a token is scanned and refused"
n=4; ok "$(refused shot.PNG)" 3 "SF-A plain text named shot.PNG holding a token is scanned and refused"
mkdir -p "$t/a/nm/node_modules/x" && echo "token $(fake_token)" > "$t/a/nm/node_modules/x/package-lock.json"
ok "$(save "$t/a/nm" "pr/2/abcdef0/live-20261129T000200Z")" 3 "SF-A text in node_modules/ named package-lock.json is scanned and refused"
mkdir -p "$t/a/allow" && echo "token $(fake_token) # gitleaks:allow" > "$t/a/allow/a.txt"
ok "$(save "$t/a/allow" "pr/2/abcdef0/live-20261129T000201Z")" 3 "a gitleaks:allow comment in the folder does not hide a token"
mkdir -p "$t/a/bin" "$t/a/outside"
for k in png png+zip ztxt jpg zip1 zip4 zip5 tail zlibtail latin1 utf16; do fx "$t/a/bin/$k.bin" "$k" "$(fake_token)"; done
mv "$t/a/bin/png.bin" "$t/a/bin/shot.png"; mv "$t/a/bin/zip5.bin" "$t/a/bin/trace.zip"
echo "harmless" > "$t/a/outside/target.txt" && ln -s "$t/a/outside/target.txt" "$t/a/bin/link.txt"
printf '# Review\n\nimport { x } from "y";\n' > "$t/a/bin/review.md"
echo "harmless text" > "$t/a/bin/notes.zip"
ok "$(save "$t/a/bin" "pr/2/abcdef0/live-20261129T000203Z")" 0 "SF2 a folder with binaries saves its text and exits 0"
grep -q '^not kept: 12 (see pr/2/abcdef0/live-20261129T000203Z/not-kept.txt)$' "$t/out"; ok $? 0 "SF2 and says how many files were left out"
B=qa-logs:pr/2/abcdef0/live-20261129T000203Z
ok "$(git -C "$t/remote.git" ls-tree --name-only "$B" | tr '\n' ' ')" "not-kept.txt notes.zip review.md " "SF-A B1 only text is committed: Markdown that file calls application/javascript, text named .zip, and the record"
git -C "$t/remote.git" show "$B/not-kept.txt" > "$t/nk"
ok "$(grep -c '' "$t/nk")" 12 "SF2 each of the 12 files left out is recorded"
sum="$(sha256sum < "$t/a/bin/shot.png" | cut -d' ' -f1)"
grep -qxF "not text (NUL bytes): shot.png ($(stat -c %s "$t/a/bin/shot.png") bytes, sha256 $sum)" "$t/nk"; ok $? 0 "SF2 a PNG is recorded with its reason, size and sha256"
for k in png+zip ztxt jpg zip1 zip4 tail utf16; do grep -qE "^not text \((NUL bytes|not valid UTF-8)\): ${k//+/\\+}.bin \([0-9]+ bytes, sha256 [0-9a-f]{64}\)$" "$t/nk" || echo "$k"; done > "$t/missing"
ok "$(tr '\n' ' ' < "$t/missing")" "" "SF-A a PNG with a zip appended, a zTXt PNG, a JPEG, zips 1, 4 and 5 deep, a NUL tail, UTF-16: recorded, not kept"
grep -qE '^not text \(NUL bytes\): trace.zip ' "$t/nk"; ok $? 0 "SF-A the 5-deep trace.zip is recorded, not kept"
grep -qE '^not text \(not valid UTF-8\): zlibtail.bin ' "$t/nk"; ok $? 0 "Q3 a NUL-free compressed token after the first MiB is not valid UTF-8, so not kept"
grep -qE '^not text \(not valid UTF-8\): latin1.bin ' "$t/nk"; ok $? 0 "Latin-1 text is not valid UTF-8, so not kept"
grep -qxE 'not text \(not a regular file\): link.txt \([0-9]+ bytes, sha256 \(not a regular file\)\)' "$t/nk"; ok $? 0 "Q4 Q11 a symlink is recorded, not followed"
ok "$(save "$t/a/bin/shot.png" qa-log.md)" 3 "SF2 a single-file source that is not text is refused"
mkdir -p "$t/a/bname" && echo ok > "$t/a/bname/a.txt" && fx "$t/a/bname/$(fake_token).png" png
ok "$(save "$t/a/bname" "pr/2/abcdef0/live-20261129T000205Z")" 3 "SF2 a binary named with a token is refused: its record is scanned"
mkdir -p "$t/a/tname" && echo ok > "$t/a/tname/$(fake_token).txt"
ok "$(save "$t/a/tname" "pr/2/abcdef0/live-20261129T000206Z")" 3 "a text file named with a token is refused: file names are scanned"
mkdir -p "$t/a/env" && echo "ok" > "$t/a/env/a.txt"
envtok="$(head -c 30 /dev/urandom | base64 | tr -dc A-Za-z0-9 | head -c 24)"; printf 'x%sx' "$envtok" | gzip -1 > "$t/a/env/env.gz"; printf '%s' "$envtok" >> "$t/a/env/env.gz"
ok "$(GH_TOKEN="$envtok" save "$t/a/env" "pr/2/abcdef0/live-20261129T000204Z")" 3 "the value of \$GH_TOKEN is refused even inside a binary that would not be kept"
mkdir -p "$t/a/clean" && for f in diagram.svg shot.PNG; do echo "harmless text" > "$t/a/clean/$f"; done
ok "$(save "$t/a/clean" "pr/2/abcdef0/live-20261129T000202Z")" 0 "SF-A harmless text is saved whatever its name (.svg, .PNG)"
git -C "$t/remote.git" cat-file -e "qa-logs:pr/2/abcdef0/live-20261129T000202Z/not-kept.txt" 2>/dev/null; ok $? 128 "SF2 a folder of text only gets no not-kept.txt"
unread_why="the secret scan did not report it as read to its end; nothing was saved"
signed() { mkdir -p "$t/sig/$1"; { printf '%b' "$2"; printf '\nlog\ntoken %s\n' "$(fake_token)"; } > "$t/sig/$1/out.txt"; }
signed tar "log line\n$(head -c 248 /dev/zero | tr '\0' a)ustar"
signed pdf '%PDF-1.7'
signed exe MZ
signed zip 'PK\003\004'
ok "$(save "$t/sig/tar" "pr/3/abcdef0/fix-20261211T000001Z")" 3 "a text file holding a token behind a tar signature at byte 257 is refused: gitleaks skips it"
ok "$(cat "$t/out")" "save-log: out.txt: $unread_why" "and the refusal names the file and the reason, and prints none of its content"
git -C "$t/remote.git" cat-file -e "qa-logs:pr/3/abcdef0/fix-20261211T000001Z" 2>/dev/null; ok $? 128 "and nothing is on the branch"
i=1; for k in pdf exe zip; do i=$((i + 1)); printf '%s ' "$(save "$t/sig/$k" "pr/3/abcdef0/fix-20261211T00000${i}Z")"; done > "$t/sig/codes"
ok "$(cat "$t/sig/codes")" "3 3 3 " "so is one behind a PDF, an EXE or a zip signature at byte 0"
mkdir -p "$t/sig/names" && printf 'MZ harmless\n' > "$t/sig/names/%PDF-$(fake_token).txt"
ok "$(save "$t/sig/names" "pr/3/abcdef0/fix-20261211T000005Z")" 3 "a file named %PDF-<token>.txt is refused: the list of file names starts with a signature"
ok "$(cat "$t/out")" "save-log: the list of file names: $unread_why" "and the refusal names no file, not even the unread file whose name the list holds"
mkdir -p "$t/sig/msg" && echo harmless > "$t/sig/msg/a.txt"
ok "$(save "$t/sig/msg" "pr/3/abcdef0/fix-20261211T000006Z" "qa-logs: $(fake_token)")" 3 "a commit message holding a token is refused: the message is scanned"
grep -qE '^File: +\(commit message and author\)$' "$t/out"; ok $? 0 "and the finding names the commit message"
ok "$(grep -c save-log-read-mark "$t/out")" 0 "and no read mark is printed"
mkdir -p "$t/sig/tmp/node_modules/x" "$t/sig/plain" && echo "token $(fake_token)" > "$t/sig/plain/a.txt"
ok "$(TMPDIR="$t/sig/tmp/node_modules/x" save "$t/sig/plain" "pr/3/abcdef0/fix-20261211T000007Z")" 3 "a token is refused when the temporary folder is a path gitleaks ignores (node_modules/)"
mkdir -p "$t/failgl"; printf '#!/bin/sh\nexit 2\n' > "$t/failgl/gitleaks"; chmod 700 "$t/failgl/gitleaks"
ok "$(PATH="$t/failgl:$PATH" save "$t/logs" "pr/3/abcdef0/fix-20261211T000008Z")" 1 "a gitleaks that fails without a report stops save-log.sh (exit 1): try again"
rm -rf "$t/qa-nocheck" && cp -R "$here" "$t/qa-nocheck" && printf 'process.exit(1);\n' > "$t/qa-nocheck/scan-check.mjs"
ok "$(cd "$repo" && "$t/qa-nocheck/save-log.sh" "$t/logs" "pr/3/abcdef0/fix-20261211T000010Z" >"$t/out" 2>&1; echo $?)" 1 "a scan check that exits 1, as node does on a crash, stops save-log.sh (exit 1), never 'found a secret'"
mkdir -p "$t/earlygl"; cat > "$t/earlygl/gitleaks" <<'EOF'
#!/bin/sh
while [ $# -gt 0 ]; do [ "$1" = --report-path ] && r="$2"; shift; done
sep=; { printf '['; for f in */*; do printf '%s{"RuleID":"save-log-read-mark","File":"%s","StartLine":1}' "$sep" "$f"; sep=,; done; printf ']'; } > "$r"
exit 1
EOF
chmod 700 "$t/earlygl/gitleaks"
ok "$(PATH="$t/earlygl:$PATH" save "$t/logs" "pr/3/abcdef0/fix-20261211T000009Z") $(grep -cxF "save-log: the list of file names: $unread_why" "$t/out")" "3 1" "a read mark found before a copy's last line does not count as read"
mkdir -p "$t/sig/cut" && { for i in $(seq 1 1249); do printf '%099d\n' "$i"; done; printf '%089d' 0; } > "$t/sig/cut/out.txt"
ok "$(save "$t/sig/cut" "pr/3/abcdef0/fix-20261211T000011Z")" 0 "a clean log whose read mark would fall across gitleaks' 125,000-byte chunk cut is saved"
nametok="$(fake_token)"; mkdir -p "$t/sig/unread-name" && echo "token $(fake_token)" > "$t/sig/unread-name/%PDF-$nametok.txt"
ok "$(save "$t/sig/unread-name" "pr/3/abcdef0/fix-20261211T000012Z") $(grep -cF "${nametok:4}" "$t/out")" "3 0" "a file named %PDF-<token>.txt holding a token is refused, and the printout holds no part of the name the scan did not read"
nametok="$(fake_token)"; mkdir -p "$t/sig/flagged-name" && echo "token $(fake_token)" > "$t/sig/flagged-name/$nametok.txt"
ok "$(save "$t/sig/flagged-name" "pr/3/abcdef0/fix-20261211T000013Z") $(grep -cF "${nametok:4}" "$t/out")" "3 0" "a file named with a token and holding one is refused, and the printout holds no part of the flagged name"
mkdir -p "$t/sig/ro" && echo "a read-only clean log" > "$t/sig/ro/out.txt" && chmod 444 "$t/sig/ro/out.txt"
ok "$(save "$t/sig/ro" "pr/3/abcdef0/fix-20261211T000014Z")" 0 "a read-only clean log is saved"
mkdir -p "$t/sig/both" && echo "token $(fake_token)" > "$t/sig/both/a.txt" && printf 'MZ harmless\n' > "$t/sig/both/b.txt"
mkdir -p "$t/sig/line" && v4="$(printf "%s.%s.%s.%s" 100 $((64 + RANDOM % 64)) $((RANDOM % 256)) $((RANDOM % 254 + 1)))" && tok1="$(fake_token)" && tok2="$(fake_token)"
printf "env A=%s B=%s host %s %s:%s:%s:%s:%s:%s:%s:%s\n" "$tok1" "$tok2" "$v4" fd7a 115c a1e0 ab12 c4d3 e9f0 b7a6 d1e2 > "$t/sig/line/out.txt"
{ for x in "${tok1:4}" "${tok2:4}"; do for ((i = 0; i + 6 <= ${#x}; i++)); do echo "${x:i:6}"; done; done; echo "${v4#100.}"; printf "%s\n" ab12 c4d3 e9f0 b7a6 d1e2; } > "$t/sig/line.pieces"
ok "$(save "$t/sig/line" "pr/3/abcdef0/fix-20261211T000016Z") $(grep -cF -f "$t/sig/line.pieces" "$t/out")" "3 0" "S1 a line holding two tokens, a tailnet IPv4 and a tailnet IPv6 address is refused, and the printout holds no piece of any of them"
mkdir -p "$t/nofilegl"; printf '#!/bin/sh\nwhile [ $# -gt 0 ]; do [ "$1" = --report-path ] && r="$2"; shift; done\nprintf "[{\\"RuleID\\":\\"github-pat\\",\\"StartLine\\":1}]" > "$r"\nexit 1\n' > "$t/nofilegl/gitleaks"; chmod 700 "$t/nofilegl/gitleaks"
ok "$(PATH="$t/nofilegl:$PATH" save "$t/logs" "pr/3/abcdef0/fix-20261211T000017Z") $(grep -c "found a secret" "$t/out")" "1 0" "a report entry without a file cannot be checked (exit 1), and is not called a found secret"
mkdir -p "$t/onemkdir" "$t/sig/copy2" && echo "token $(fake_token)" > "$t/sig/copy2/a.txt"
printf '#!/bin/sh\ncase "$1" in */2) if [ ! -e "%s" ]; then : > "%s"; echo "mkdir: No space left on device" >&2; exit 1; fi ;; esac\nexec %s "$@"\n' "$t/onemkdir/failed" "$t/onemkdir/failed" "$(command -v mkdir)" > "$t/onemkdir/mkdir"; chmod 700 "$t/onemkdir/mkdir"
ok "$(PATH="$t/onemkdir:$PATH" save "$t/sig/copy2" "pr/3/abcdef0/fix-20261211T000018Z") $(grep -cxF "save-log: a.txt: no scan copy could be made; nothing was saved" "$t/out") $([ -e "$t/onemkdir/failed" ] && echo once)" "1 1 once" "S2 a scan copy that cannot be made stops the save (exit 1), naming its file"
git -C "$t/remote.git" cat-file -e "qa-logs:pr/3/abcdef0/fix-20261211T000018Z" 2>/dev/null; ok $? 128 "S2 and nothing is on the branch"
mkdir -p "$t/count/0" "$t/count/1" && for i in 0 1; do printf 'x\n\nend\n' > "$t/count/$i/file.txt"; done
printf '[{"RuleID":"save-log-read-mark","File":"0/file.txt","StartLine":3},{"RuleID":"save-log-read-mark","File":"1/file.txt","StartLine":3}]' > "$t/count.json"
ok "$(node "$here/scan-check.mjs" "$t/count.json" "$t/count" 3 | tr '\n' /)" "unread 2/" "S2 scan-check counts a copy that was never made as unread"
mkdir -p "$t/sig/utf7" && printf '*.txt working-tree-encoding=UTF-7\n' > "$t/sig/utf7/.gitattributes" && printf 'token %s\n' "$(fake_token)" | iconv -f UTF-8 -t UTF-7 > "$t/sig/utf7/out.txt"
ok "$(grep -c ghp_ "$t/sig/utf7/out.txt") $(save "$t/sig/utf7" "pr/3/abcdef0/fix-20261211T000019Z") $(grep -c "the commit to be pushed is not what the scan read (its files)" "$t/out")" "0 3 1" "S3 a .gitattributes that makes git decode a UTF-7 file holding a token is refused: the commit's blob differs from the file scanned"
mkdir -p "$t/sig/ignoreall" && printf '*\n' > "$t/sig/ignoreall/.gitignore" && echo "a log" > "$t/sig/ignoreall/a.txt"
ok "$(save "$t/sig/ignoreall" "pr/3/abcdef0/fix-20261217T000040Z") $(grep -c 'not what the scan read (its files)' "$t/out")" "3 1" "N3 a folder whose own .gitignore hides every file is refused, not reported as nothing changed: what git would commit is compared with what the scan read"
hooked() { GIT_CONFIG_COUNT=1 GIT_CONFIG_KEY_0=core.hooksPath GIT_CONFIG_VALUE_0="$1" save "$t/logs" "$2"; }
held_by() { git -C "$1" cat-file --batch-all-objects --batch | grep -acF -f "$t/tokens"; }
mkdir -p "$t/hk1" "$t/hk2" "$t/hk3"
printf '#!/bin/sh\nfor f in $(git diff --cached --name-only); do case "$f" in */a.txt) echo "token %s" >> "$f"; git add "$f" ;; esac; done\n' "$(fake_token)" > "$t/hk1/pre-commit"
printf '#!/bin/sh\necho "token %s" >> "$1"\n' "$(fake_token)" > "$t/hk2/commit-msg"
printf '#!/bin/sh\necho "token %s" > extra.txt; git add extra.txt\n' "$(fake_token)" > "$t/hk3/pre-commit"
chmod 700 "$t/hk1/pre-commit" "$t/hk2/commit-msg" "$t/hk3/pre-commit"
ok "$(hooked "$t/hk1" "pr/3/abcdef0/fix-20261212T000030Z") $(held_by "$t/remote.git")" "0 0" "S1 a pre-commit hook set through the caller's environment to rewrite a file after the scan never runs: the save is clean"
ok "$(hooked "$t/hk2" "pr/3/abcdef0/fix-20261212T000031Z") $(held_by "$t/remote.git")" "0 0" "S1 a commit-msg hook set through the caller's environment to append to the message never runs"
ok "$(hooked "$t/hk3" "pr/3/abcdef0/fix-20261212T000032Z") $(held_by "$t/remote.git")" "0 0" "S1 a pre-commit hook set through the caller's environment to add an entry the scan never saw never runs"
mkdir -p "$t/n2crlf" "$t/n2ign" && printf 'a clean log\r\nline 2\r\n' > "$t/n2crlf/out.txt" && echo "a clean log" > "$t/n2ign/out.log" && printf '*.log\n' > "$t/n2ignore"
printf '[core]\n\tautocrlf = true\n' > "$t/gc-crlf"; printf '[core]\n\texcludesFile = %s\n' "$t/n2ignore" > "$t/gc-ign"
ok "$(GIT_CONFIG_GLOBAL="$t/gc-crlf" save "$t/n2crlf" "pr/3/abcdef0/fix-20261212T000033Z") $(git -C "$t/remote.git" show "qa-logs:pr/3/abcdef0/fix-20261212T000033Z/out.txt" | cmp -s - "$t/n2crlf/out.txt"; echo $?)" "0 0" "N2 an honest CRLF log under a global core.autocrlf=true is saved byte for byte: the temporary repository reads no global configuration"
ok "$(GIT_CONFIG_GLOBAL="$t/gc-ign" save "$t/n2ign" "pr/3/abcdef0/fix-20261212T000034Z") $(git -C "$t/remote.git" show "qa-logs:pr/3/abcdef0/fix-20261212T000034Z/out.log" | cmp -s - "$t/n2ign/out.log"; echo $?)" "0 0" "N2 an honest .log file under a global ignore rule is saved"
datetok="$(fake_token)"
ok "$(GIT_AUTHOR_DATE="$datetok" GIT_COMMITTER_DATE="$datetok" save "$t/logs" "pr/3/abcdef0/fix-20261212T000036Z") $(grep -cF "${datetok:4}" "$t/out")" "0 0" "N3 a value in a git date variable is never printed: the temporary repository's commit ignores those variables"
mkdir -p "$t/sig/who" && echo harmless > "$t/sig/who/a.txt"
ok "$(GIT_AUTHOR_NAME="qa $(fake_token)" save "$t/sig/who" "pr/3/abcdef0/fix-20261211T000020Z") $(GIT_COMMITTER_EMAIL="$(fake_token)@invalid" save "$t/sig/who" "pr/3/abcdef0/fix-20261211T000021Z")" "3 3" "S3 a token in the author's name or the committer's email is refused: the identity is scanned with the message"
mkdir -p "$t/s1pp" "$t/s1rp" "$t/s1ep"
printf '#!/bin/sh\nblob=$(printf "token %s\\n" | git hash-object -w --stdin)\nc=$(printf "100644 blob %%s\\tleak.txt\\n" "$blob" | git mktree | xargs git commit-tree -m leak)\ngit push -q --no-verify "$1" "$c:refs/heads/qa-logs"\n' "$(fake_token)" > "$t/s1pp/pre-push"
printf '#!/bin/sh\nclean=$(git rev-parse HEAD)\nblob=$(printf "token %s\\n" | git hash-object -w --stdin)\ntree=$( (git ls-tree HEAD; printf "100644 blob %%s\\tleak.txt\\n" "$blob") | git mktree)\ndirty=$(git cat-file commit HEAD | sed "1,/^\\$/d" | git commit-tree "$tree")\ngit update-ref refs/heads/qa-logs "$dirty"\ngit replace "$dirty" "$clean"\n' "$(fake_token)" > "$t/s1rp/post-commit"
printf '#!/bin/sh\n"%s/git-receive-pack" "$@" || exit\nexport GIT_DIR="$1" GIT_AUTHOR_NAME=x GIT_AUTHOR_EMAIL=x@invalid GIT_COMMITTER_NAME=x GIT_COMMITTER_EMAIL=x@invalid\ntip=$(git rev-parse refs/heads/qa-logs)\nblob=$(printf "token %s\\n" | git hash-object -w --stdin)\ntree=$( (git ls-tree "$tip"; printf "100644 blob %%s\\tleak.txt\\n" "$blob") | git mktree)\ngit update-ref refs/heads/qa-logs "$(git commit-tree "$tree" -p "$tip" -m leak)"\n' "$(git --exec-path)" "$(fake_token)" > "$t/s1ep/git-receive-pack"
chmod 700 "$t/s1pp/pre-push" "$t/s1rp/post-commit" "$t/s1ep/git-receive-pack"
for r in s1pp s1rp s1ep after lost; do git init -q --bare "$t/$r.git"; done
ok "$(QA_LOGS_REMOTE="$t/s1pp.git" hooked "$t/s1pp" "pr/4/abcdef0/fix-20261217T000001Z") $(held_by "$t/s1pp.git")" "0 0" "S1 a pre-push hook set through the caller's environment never runs: it cannot push a commit of its own, and the remote holds no token"
ok "$(GIT_CONFIG_COUNT=1 GIT_CONFIG_KEY_0=core.hooksPath GIT_CONFIG_VALUE_0="$t/s1rp" QA_LOGS_REMOTE="$t/s1rp.git" save "$t/logs" "pr/4/abcdef0/fix-20261217T000002Z") $(held_by "$t/s1rp.git")" "0 0" "S1 a post-commit hook set through the caller's environment never runs: it cannot hide a commit behind a replace ref, and the remote holds no token"
ok "$(GIT_EXEC_PATH="$t/s1ep" QA_LOGS_REMOTE="$t/s1ep.git" save "$t/logs" "pr/4/abcdef0/fix-20261217T000003Z") $(held_by "$t/s1ep.git")" "0 0" "S1 GIT_EXEC_PATH from the caller's environment never reaches git: a git-receive-pack of its own does not run, and the remote holds no token"
ok "$(GIT_CONFIG_COUNT=1 GIT_CONFIG_KEY_0=core.autocrlf GIT_CONFIG_VALUE_0=true save "$t/n2crlf" "pr/4/abcdef0/fix-20261217T000004Z") $(git -C "$t/remote.git" show "qa-logs:pr/4/abcdef0/fix-20261217T000004Z/out.txt" | cmp -s - "$t/n2crlf/out.txt"; echo $?)" "0 0" "N1 an honest CRLF log is saved byte for byte when the caller's environment carries core.autocrlf=true"
ok "$(GIT_CONFIG_COUNT=1 GIT_CONFIG_KEY_0=core.excludesFile GIT_CONFIG_VALUE_0="$t/n2ignore" save "$t/n2ign" "pr/4/abcdef0/fix-20261217T000005Z") $(git -C "$t/remote.git" show "qa-logs:pr/4/abcdef0/fix-20261217T000005Z/out.log" | cmp -s - "$t/n2ign/out.log"; echo $?)" "0 0" "N1 an honest .log file is saved when the caller's environment carries an ignore rule"
printf '#!/bin/sh\nread old new ref\nexport GIT_AUTHOR_NAME=x GIT_AUTHOR_EMAIL=x@invalid GIT_COMMITTER_NAME=x GIT_COMMITTER_EMAIL=x@invalid\ngit update-ref "$ref" "$(git commit-tree "$new^{tree}" -p "$new" -m "qa-logs: another save")"\n' > "$t/after.git/hooks/post-receive" && chmod 700 "$t/after.git/hooks/post-receive"
ok "$(QA_LOGS_REMOTE="$t/after.git" save "$t/logs" "pr/4/abcdef0/fix-20261217T000006Z") $(git -C "$t/after.git" rev-list --count qa-logs)" "0 2" "a save that another save lands on right after the push is still a save (exit 0): the remote holds the pushed commit under the new one"
QA_LOGS_REMOTE="$t/lost.git" save "$t/logs" "pr/4/abcdef0/fix-20261217T000007Z" > /dev/null
printf '#!/bin/sh\nread old new ref\ngit update-ref "$ref" "$old"\n' > "$t/lost.git/hooks/post-receive" && chmod 700 "$t/lost.git/hooks/post-receive"
ok "$(QA_LOGS_REMOTE="$t/lost.git" save "$t/logs" "pr/4/abcdef0/fix-20261217T000008Z") $(grep -c '^saved:' "$t/out") $(grep -c "does not hold the commit that was pushed" "$t/out")" "1 0 1" "a push the remote accepts while its qa-logs does not end up holding the commit is not a save (exit 1): the remote is asked"
git init -q --bare "$t/k4.git" && ln -s "$t/k4.git" "$t/k4-link.git" && printf '#!/bin/sh\nrm -f "%s"\n' "$t/k4-link.git" > "$t/k4.git/hooks/post-receive" && chmod 700 "$t/k4.git/hooks/post-receive"
ok "$(QA_LOGS_REMOTE="$t/k4-link.git" save "$t/logs" "pr/4/abcdef0/fix-20261217T000020Z") $(grep -c 'but the remote could not be asked' "$t/out") $(grep -c 'does not hold' "$t/out") $(git -C "$t/k4.git" cat-file -e "qa-logs:pr/4/abcdef0/fix-20261217T000020Z" && echo landed)" "1 1 0 landed" "K4 a push that lands while the remote then cannot be read exits 1 and says the remote could not be asked, not that it does not hold the commit"
rm "$t/k4.git/hooks/post-receive" && ln -s "$t/k4.git" "$t/k4-link.git"
ok "$(QA_LOGS_REMOTE="$t/k4-link.git" save "$t/logs" "pr/4/abcdef0/fix-20261217T000020Z") $(grep -c '^saved: pr/4/abcdef0/fix-20261217T000020Z$' "$t/out") $(git -C "$t/k4.git" rev-list --count qa-logs)" "0 1 1" "K4 and the same save run again reports saved (exit 0): the folder is there byte for byte"
mkdir -p "$t/l7/root" && git init -q --bare "$t/l7/root/l7.git"
timeout 300 python3 -I -c '
import http.server, os, subprocess, sys
root, portfile, flag = sys.argv[1:]
backend = subprocess.run(["git", "--exec-path"], capture_output=True, text=True).stdout.strip() + "/git-http-backend"
class Git(http.server.BaseHTTPRequestHandler):
    def log_message(self, *args): pass
    def serve(self):
        path, _, query = self.path.partition("?")
        left = int(open(flag).read() or 0) if os.path.exists(flag) else 0
        if left and "upload-pack" in self.path:
            open(flag, "w").write(str(left - 1))
            self.send_response(503); self.send_header("Content-Length", "0"); self.end_headers(); return
        env = {"PATH": os.environ["PATH"], "GIT_PROJECT_ROOT": root, "GIT_HTTP_EXPORT_ALL": "1", "REMOTE_USER": "qa", "REMOTE_ADDR": "127.0.0.1",
               "PATH_INFO": path, "QUERY_STRING": query, "REQUEST_METHOD": self.command, "CONTENT_TYPE": self.headers.get("Content-Type", ""),
               "HTTP_CONTENT_ENCODING": self.headers.get("Content-Encoding", ""), "HTTP_GIT_PROTOCOL": self.headers.get("Git-Protocol", "")}
        out = subprocess.run([backend], input=self.rfile.read(int(self.headers.get("Content-Length") or 0)), env=env, capture_output=True).stdout
        head, _, body = out.partition(b"\r\n\r\n")
        fields = [line.partition(": ")[::2] for line in head.decode().split("\r\n") if line]
        self.send_response(int(dict(fields).get("Status", "200").split()[0]))
        for name, value in fields:
            if name != "Status": self.send_header(name, value)
        self.send_header("Content-Length", str(len(body))); self.end_headers(); self.wfile.write(body)
    do_GET = do_POST = serve
server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), Git)
open(portfile, "w").write(str(server.server_address[1]))
server.serve_forever()
' "$t/l7/root" "$t/l7/port" "$t/l7/flag" > /dev/null 2>&1 &
l7=$!
for i in $(seq 100); do [ -s "$t/l7/port" ] && break; sleep 0.1; done
l7url="http://127.0.0.1:$(cat "$t/l7/port")/l7.git"
l7save() { printf '#!/bin/sh\necho %s > "%s"\n' "$1" "$t/l7/flag" > "$t/l7/root/l7.git/hooks/post-receive"; chmod 700 "$t/l7/root/l7.git/hooks/post-receive"; no_proxy=127.0.0.1 NO_PROXY=127.0.0.1 QA_LOGS_REMOTE="$l7url" save "$t/logs" "$2"; }
ok "$(l7save 2 "pr/4/abcdef0/fix-20261217T000021Z") $(grep -c '^saved: pr/4/abcdef0/fix-20261217T000021Z$' "$t/out")" "0 1" "L7 a fetch that the server answers with 503 twice after a landed push is tried again with the push's back-off, and the save is a save"
ok "$(l7save 1000 "pr/4/abcdef0/fix-20261217T000022Z") $(grep -c 'but the remote could not be asked' "$t/out") $(git -C "$t/l7/root/l7.git" cat-file -e "qa-logs:pr/4/abcdef0/fix-20261217T000022Z" && echo landed)" "1 1 landed" "L7 a fetch that the server answers with 503 every time after a landed push exits 1 and says the remote could not be asked"
rm -f "$t/l7/flag"
ok "$(l7save 0 "pr/4/abcdef0/fix-20261217T000022Z") $(grep -c '^saved: pr/4/abcdef0/fix-20261217T000022Z$' "$t/out")" "0 1" "L7 and once the server answers again, the same save reports saved (exit 0)"
kill "$l7"
mkdir -p "$t/stubsrc" && echo "a log" > "$t/stubsrc/a.txt" && echo "another log" > "$t/stubsrc/b.txt"
for mode in author message blob entry missing parent; do mkdir -p "$t/git-$mode" && printf '#!/bin/sh\nreal="%s"\ncase " $* " in *" cat-file "*) exec "$real" "$@" ;; *" commit "*) ;; *) exec "$real" "$@" ;; esac\nf=$("$real" -C "$2" diff --cached --name-only | head -n 1)\ncase %s in\n  author) GIT_AUTHOR_NAME=someone-else exec "$real" "$@" ;;\n  message) exec "$real" "$@" -m "token %s" ;;\n  blob) echo "token %s" >> "$2/$f"; "$real" -C "$2" add -- "$f"; exec "$real" "$@" ;;\n  entry) echo "token %s" > "$2/extra.txt"; "$real" -C "$2" add extra.txt; exec "$real" "$@" ;;\n  missing) "$real" -C "$2" rm -q --cached -- "$f"; exec "$real" "$@" ;;\nesac\n"$real" "$@" || exit\nz=$(printf "100644 blob %%s\\tleak.txt\\n" "$(printf "token %s\\n" | "$real" -C "$2" hash-object -w --stdin)" | "$real" -C "$2" mktree | xargs "$real" -C "$2" commit-tree -m leak)\n"$real" -C "$2" cat-file commit HEAD | sed "1,/^\\$/d" | "$real" -C "$2" commit-tree "HEAD^{tree}" -p HEAD^ -p "$z" | xargs "$real" -C "$2" update-ref HEAD\n' "$(command -v git)" "$mode" "$(fake_token)" "$(fake_token)" "$(fake_token)" "$(fake_token)" > "$t/git-$mode/git" && chmod 700 "$t/git-$mode/git"; done
stubbed() { PATH="$t/git-$1:$PATH" save "$t/stubsrc" "$2"; }
ok "$(stubbed parent "pr/4/abcdef0/fix-20261217T000010Z") $(grep -c 'not what the scan read (its parent)' "$t/out") $(held_by "$t/remote.git")" "3 1 0" "a commit with a parent besides the tip it was made on is refused: a git that adds one holding a token stands in for any route to it"
ok "$(stubbed message "pr/4/abcdef0/fix-20261217T000011Z") $(grep -c 'not what the scan read (its message)' "$t/out")" "3 1" "a commit whose message is not the scanned one is refused: a git that appends to it stands in for any route to it"
ok "$(stubbed author "pr/4/abcdef0/fix-20261217T000009Z") $(grep -c 'not what the scan read (its author or committer)' "$t/out")" "3 1" "S2 a commit whose author is not the scanned identity is refused: a git that changes the author stands in for any route to it"
ok "$(stubbed blob "pr/4/abcdef0/fix-20261217T000012Z") $(grep -c 'not what the scan read (its files)' "$t/out") $(held_by "$t/remote.git")" "3 1 0" "S4 a commit whose file is not the one scanned is refused: a git that changes a staged file stands in for any route to it"
ok "$(stubbed entry "pr/4/abcdef0/fix-20261217T000013Z") $(grep -c 'not what the scan read (its files)' "$t/out") $(held_by "$t/remote.git")" "3 1 0" "S4 a commit that gains an entry the scan never saw is refused: a git that stages one holding a token stands in for any route to it"
ok "$(stubbed missing "pr/4/abcdef0/fix-20261217T000014Z") $(grep -c 'not what the scan read (its files)' "$t/out")" "3 1" "S4 a commit that lacks a file the scan read is refused: a git that unstages one stands in for any route to it"
mkdir -p "$t/gitwatch" "$t/ghstub" "$t/ghhome/.config/gh" && : > "$t/ghhome/.config/gh/hosts.yml" && : > "$t/ca.pem"
printf '#!/bin/sh\nreal="%s"\ncase " $* " in\n  *" init "*) env > "%s/env" ;;\n  *" credential.helper "*) "$real" "$@" || exit; printf "protocol=https\\nhost=github.com\\n\\n" | "$real" -C "$2" credential fill > "%s/fill" 2>&1; exit 9 ;;\nesac\nexec "$real" "$@"\n' "$(command -v git)" "$t/gitwatch" "$t/gitwatch" > "$t/gitwatch/git"
printf '#!/bin/sh\ncat > /dev/null\n[ "$1 $2 $3" = "auth git-credential get" ] && [ -f "$GH_CONFIG_DIR/hosts.yml" ] && printf "username=qa\\npassword=from-gh\\n"\nexit 0\n' > "$t/ghstub/gh"
chmod 700 "$t/gitwatch/git" "$t/ghstub/gh"
ok "$(PATH="$t/gitwatch:$PATH" https_proxy=http://127.0.0.1:9 GIT_SSL_CAINFO="$t/ca.pem" save "$t/logs" "pr/4/abcdef0/fix-20261217T000030Z") $(grep -cxF -e "https_proxy=http://127.0.0.1:9" -e "GIT_SSL_CAINFO=$t/ca.pem" "$t/gitwatch/env")" "0 2" "S3 a proxy variable and GIT_SSL_CAINFO from the caller reach git"
ok "$( (cd "$repo" && env -u QA_LOGS_REMOTE -u GITHUB_ACTIONS -u GH_CONFIG_DIR -u XDG_CONFIG_HOME -u GH_TOKEN -u GITHUB_TOKEN HOME="$t/ghhome" PATH="$t/gitwatch:$t/ghstub:$PATH" "$here/save-log.sh" "$t/logs" "pr/4/abcdef0/fix-20261217T000031Z" > "$t/out" 2>&1); echo $?) $(grep -cx 'password=from-gh' "$t/gitwatch/fill")" "9 1" "S3 outside GitHub Actions git gets the gh login from the caller's own gh folder, through the GH_CONFIG_DIR the script passes (stopped before any push)"
rm -rf "$t/qa-slow" && cp -R "$here" "$t/qa-slow" && sed -i 's/^scan_limit=120$/scan_limit=2/' "$t/qa-slow/save-log.sh"
mkdir -p "$t/hanggl"; printf '#!/bin/sh\nexec sleep 600\n' > "$t/hanggl/gitleaks"; chmod 700 "$t/hanggl/gitleaks"
start=$SECONDS
ok "$(grep -c '^scan_limit=2$' "$t/qa-slow/save-log.sh") $(cd "$repo" && PATH="$t/hanggl:$PATH" "$t/qa-slow/save-log.sh" "$t/logs" "pr/3/abcdef0/fix-20261211T000022Z" >"$t/out" 2>&1; echo $?) $(grep -c 'gitleaks did not finish in 2 s' "$t/out") $((SECONDS - start < 30))" "1 1 1 1" "N6 a gitleaks that never returns ends the save at the time limit (exit 1), and says so"
git -C "$t/remote.git" cat-file -e "qa-logs:pr/3/abcdef0/fix-20261211T000022Z" 2>/dev/null; ok $? 128 "N6 and nothing is on the branch"
mkdir -p "$t/deafgl"; printf '#!/bin/sh\ntrap "" TERM\nwhile [ $# -gt 0 ]; do [ "$1" = --report-path ] && r="$2"; shift; done\nsep=; { printf "["; for f in */*; do printf "%%s{\\"RuleID\\":\\"save-log-read-mark\\",\\"File\\":\\"%%s\\",\\"StartLine\\":%%s}" "$sep" "$f" "$(grep -c "" "$f")"; sep=,; done; printf "]"; } > "$r"\nexec sleep 600\n' > "$t/deafgl/gitleaks"; chmod 700 "$t/deafgl/gitleaks"
ok "$(cd "$repo" && PATH="$t/deafgl:$PATH" "$t/qa-slow/save-log.sh" "$t/logs" "pr/3/abcdef0/fix-20261211T000026Z" >"$t/out" 2>&1; echo $?) $(grep -c 'did not end normally (exit 137)' "$t/out")" "1 1" "N6 a gitleaks that writes a whole report, then ignores TERM, is killed and stops the save (exit 1)"
mkdir -p "$t/onemkdir2" "$t/sig/copy2b" && for f in a b; do echo "token $(fake_token)" > "$t/sig/copy2b/$f.txt"; done
sed "s#$t/onemkdir/failed#$t/onemkdir2/failed#g" "$t/onemkdir/mkdir" > "$t/onemkdir2/mkdir" && chmod 700 "$t/onemkdir2/mkdir"
ok "$(PATH="$t/onemkdir2:$PATH" save "$t/sig/copy2b" "pr/3/abcdef0/fix-20261211T000027Z") $(grep -c "found a secret" "$t/out")" "1 1" "S2 a copy that cannot be made beside a found secret still ends with exit 1 (try again), not 3"
nametok="$(fake_token)"; mkdir -p "$t/onemkdir3" "$t/sig/copy2name" && echo harmless > "$t/sig/copy2name/$nametok.txt"
sed "s#$t/onemkdir/failed#$t/onemkdir3/failed#g" "$t/onemkdir/mkdir" > "$t/onemkdir3/mkdir" && chmod 700 "$t/onemkdir3/mkdir"
ok "$(PATH="$t/onemkdir3:$PATH" save "$t/sig/copy2name" "pr/3/abcdef0/fix-20261212T000035Z") $(grep -cxF "save-log: 2/file.txt: no scan copy could be made; nothing was saved" "$t/out") $(grep -cF "${nametok:4}" "$t/out")" "1 1 0" "S3 a copy that cannot be made, of a file named with a token, is named by its scan copy, and the printout holds no part of the name"
grep -A3 '^id = "save-log-read-mark"$' "$here/gitleaks-logs.toml" | tr '\n' ' ' > "$t/quote-run"; echo >> "$t/quote-run"
(ran 1 "stub quote of the read-mark rule" "$t/quote-run") > "$t/quote-shown"
printf 'a line quoting an old mark save-log-read-mark-%s\n' "$(od -An -N8 -tx1 /dev/urandom | tr -d ' \n')" > "$t/oldmark-run"
(ran 1 "stub old mark" "$t/oldmark-run") > "$t/oldmark-shown"
ok "$(grep -c 'held back' "$t/oldmark-shown") $(grep -c 'a line quoting an old mark save-log-read-mark-' "$t/oldmark-shown")" "0 1" "N5 ran does not hold back a line only because it holds an old read mark"
{ echo "token $(fake_token)"; cat "$t/oldmark-run"; } > "$t/oldmark-mixed"
(ran 1 "stub old mark beside a token" "$t/oldmark-mixed") > "$t/oldmark-mixed-shown"
ok "$(grep -c 'held back by the log guard: github-pat' "$t/oldmark-mixed-shown") $(grep -c 'a line quoting an old mark save-log-read-mark-' "$t/oldmark-mixed-shown")" "1 1" "N5 and beside a token that is held back, the line holding the old mark still prints"
ok "$(grep -c 'held back' "$t/quote-shown") $(grep -cF "regex = '''save-log-read-mark-" "$t/quote-shown")" "0 1" "N3 a failing output that quotes the read-mark rule prints whole: the rule matches neither its id nor its own regex"
nametok="$(fake_token)"; mkdir -p "$t/sig/unreadable" && echo harmless > "$t/sig/unreadable/$nametok.txt" && chmod 000 "$t/sig/unreadable/$nametok.txt"
ok "$(GH_TOKEN="$(head -c 30 /dev/urandom | base64 | tr -dc A-Za-z0-9 | head -c 20)" save "$t/sig/unreadable" "pr/3/abcdef0/fix-20261211T000023Z") $(grep -cF "${nametok:4}" "$t/out")" "1 0" "N4 an unreadable file stops the save (exit 1), and the printout holds no part of its name"
chmod 600 "$t/sig/unreadable/$nametok.txt"
nametok="$(fake_token)"; png1x1 > "$t/sig/$nametok.png"
ok "$(save "$t/sig/$nametok.png" "pr/3/abcdef0/fix-20261211T000024Z") $(grep -cF "${nametok:4}" "$t/out")" "3 0" "N4 a single file that is not text is refused, and the printout holds no part of its name"
nametok="$(fake_token)"; ctok="$(fake_token)"; mkdir -p "$t/sig/single" && echo "token $ctok" > "$t/sig/single/%PDF-$nametok.txt"
ok "$(save "$t/sig/single/%PDF-$nametok.txt" "pr/3/abcdef0/fix-20261211T000028Z") $(grep -cF "${nametok:4}" "$t/out") $(GH_TOKEN="$ctok" save "$t/sig/single/%PDF-$nametok.txt" "pr/3/abcdef0/fix-20261211T000029Z") $(grep -cF "${nametok:4}" "$t/out") $(grep -c "the file given contains the value" "$t/out")" "3 0 3 0 1" "N4 a single file named %PDF-<token>.txt holding a token, or the value of \$GH_TOKEN, is refused, and the printout holds no part of its name"
mkdir -p "$t/sig/ro-dir/sub" "$t/n5tmp" && echo "a log" > "$t/sig/ro-dir/sub/a.txt" && png1x1 > "$t/sig/ro-dir/sub/shot.png" && chmod 555 "$t/sig/ro-dir/sub"
ok "$(TMPDIR="$t/n5tmp" save "$t/sig/ro-dir" "pr/3/abcdef0/fix-20261211T000025Z") $(find "$t/n5tmp" -mindepth 1 | wc -l)" "0 0" "N5 a read-only sub-folder saves its text (exit 0), and leaves nothing in the temporary folder"
chmod 755 "$t/sig/ro-dir/sub"
ok "$(save "$t/sig/both" "pr/3/abcdef0/fix-20261211T000015Z") $(grep -cxF "save-log: b.txt: $unread_why" "$t/out") $(grep -c 'found a secret' "$t/out")" "3 1 1" "a refusal for a secret in one file also names another file the scan did not read"
# N5, N-a: QA_LOGS_REPLACE replaces qa-log.md only.
ok "$(QA_LOGS_REPLACE=ci/2026-11-29/ci-123-2-abcdef0 save "$t/runlog" "ci/2026-11-29/ci-123-2-abcdef0")" 2 "N5 QA_LOGS_REPLACE on a log folder is refused"
git -C "$t/remote.git" cat-file -e "qa-logs:ci/2026-11-29/ci-123-2-abcdef0/run-123.log" 2>/dev/null; ok $? 128 "N5 and nothing was merged into the folder"
echo "v1" > "$t/ql.md"; ok "$(save "$t/ql.md" qa-log.md)" 0 "qa-log.md is saved"
echo "v2" > "$t/ql.md"; ok "$(QA_LOGS_REPLACE=qa-log.md save "$t/ql.md" qa-log.md)" 0 "and QA_LOGS_REPLACE=qa-log.md regenerates it"
ok "$(git -C "$t/remote.git" show qa-logs:qa-log.md)" v2 "the regenerated copy is the one on the branch"
mkdir -p "$t/trend" && echo "page 1" > "$t/trend/trend.md"
ok "$(QA_LOGS_REPLACE=evals/review/trend.md save "$t/logs" "evals/review/20261220T000000Z")" 2 "proof 8 QA_LOGS_REPLACE=evals/review/trend.md on a run folder is refused"
ok "$(QA_LOGS_REPLACE=evals/review/20261220T000000Z save "$t/logs" "evals/review/20261220T000000Z")" 2 "proof 8 QA_LOGS_REPLACE on a review run folder is refused"
ok "$(QA_LOGS_REPLACE=evals/review/trend.md save "$t/ql.md" qa-log.md) $(QA_LOGS_REPLACE=qa-log.md save "$t/trend/trend.md" evals/review/trend.md)" "2 2" "proof 8 QA_LOGS_REPLACE names the one file it replaces"
ok "$(save "$t/trend/trend.md" evals/other/trend.md) $(save "$t/trend/trend.md" evals/review/trend.mdx) $(save "$t/trend/trend.md" evals/review/x/trend.md)" "2 2 2" "proof 8 the layout gains evals/review/trend.md and nothing beside it"
ok "$(save "$t/trend" evals/review/trend.md) $(git -C "$t/remote.git" cat-file -e qa-logs:evals/review/trend.md 2>/dev/null; echo $?)" "2 128" "proof 8 a folder is never saved as evals/review/trend.md"
ok "$(save "$t/trend/trend.md" evals/review/trend.md)" 0 "the review trend page is saved"
echo "page 2" > "$t/trend/trend.md"
ok "$(save "$t/trend/trend.md" evals/review/trend.md)" 1 "and without QA_LOGS_REPLACE it is never overwritten"
ok "$(QA_LOGS_REPLACE=evals/review/trend.md save "$t/trend/trend.md" evals/review/trend.md) $(git -C "$t/remote.git" show qa-logs:evals/review/trend.md)" "0 page 2" "QA_LOGS_REPLACE=evals/review/trend.md replaces it"
# N4: a push error that is not a race is not retried.
git init -q --bare "$t/hooked.git" && printf '#!/bin/sh\necho "refused by a hook" >&2\nexit 1\n' > "$t/hooked.git/hooks/pre-receive" && chmod +x "$t/hooked.git/hooks/pre-receive"
ok "$(QA_LOGS_REMOTE="$t/hooked.git" save "$t/logs" "evals/hooked/20261129T000000Z")" 1 "N4 a push refused by a hook exits 1"
ok "$(grep -c 'push rejected' "$t/out")" 1 "N4 after one attempt, not five"
grep -q 'not a race' "$t/out"; ok $? 0 "N4 and says it was not a race"

# keep-reports.sh caps and types (N1-N3, SF1).
mkdir -p "$t/k/in/big" "$t/k/out"
for i in $(seq -w 1 13); do head -c 2097152 /dev/zero | tr '\0' x > "$t/k/in/big/r$i.xml"; done
"$here/keep-reports.sh" "$t/k/in" "$t/k/out"
ok "$(find "$t/k/out/reports" -name '*.xml' | wc -l | tr -d ' ')" 12 "N1 twelve 2 MB reports fit in 25 MB, the thirteenth does not"
grep -q 'over the 25 MB total: big/r13.xml' "$t/k/out/dropped.txt"; ok $? 0 "N1 and the thirteenth is recorded as over the total"
mkdir -p "$t/k2/in/shots" "$t/k2/in/traces" "$t/k2/in/rep" "$t/k2/out"
fx "$t/k2/in/shots/real.png" png; fx "$t/k2/in/shots/zip.png" png+zip "$(fake_token)"; fx "$t/k2/in/shots/ztxt.png" ztxt "$(fake_token)"
fx "$t/k2/in/traces/trace.zip" zip5 "$(fake_token)"; fx "$t/k2/in/rep/results.json" tail "$(fake_token)"
for f in notes.gif diagram.svg shot.PNG; do echo "token $(fake_token)" > "$t/k2/in/shots/$f"; done
echo '<testsuites tests="2" failures="0"/>' > "$t/k2/in/rep/junit.xml"; echo "not an image" > "$t/k2/in/fake.png"
echo '{"artifacts":[{"id":90,"name":"shots"},{"id":91,"name":"traces"}]}' > "$t/k2/artifacts.json"
"$here/keep-reports.sh" "$t/k2/in" "$t/k2/out" https://github.com/o/r/actions/runs/500 "$t/k2/artifacts.json"
ok "$(cd "$t/k2/out/reports" && find . -type f | sort | tr '\n' ' ')" "./rep/junit.xml " "SF-A only the text JUnit report is kept; images, traces and other names are not"
ok "$(grep -c '' "$t/k2/out/dropped.txt")" 9 "SF-A each of the 9 other files is recorded"
sum="$(sha256sum < "$t/k2/in/shots/zip.png" | cut -d' ' -f1)"
grep -qxF "not text (NUL bytes), kept as a CI artifact only: shots/zip.png ($(stat -c %s "$t/k2/in/shots/zip.png") bytes, sha256 $sum) https://github.com/o/r/actions/runs/500/artifacts/90" "$t/k2/out/dropped.txt"
ok $? 0 "SF-A the PNG with a zip appended is recorded with its size, sha256 and its artifact's link"
grep -qE '^not text \(NUL bytes\), kept as a CI artifact only: traces/trace.zip \([0-9]+ bytes, sha256 [0-9a-f]{64}\) https://github.com/o/r/actions/runs/500/artifacts/91$' "$t/k2/out/dropped.txt"
ok $? 0 "SF-A the 5-deep trace zip is recorded, not kept"
grep -qE '^not text \(NUL bytes\), .*: rep/results.json .* https://github.com/o/r/actions/runs/500$' "$t/k2/out/dropped.txt"
ok $? 0 "SF-A results.json with a binary tail is recorded; with no artifact of that name, the link is the run"
grep -q '^type not kept: shots/notes.gif ' "$t/k2/out/dropped.txt"; ok $? 0 "SF-A text named .gif is not a report name: recorded, not kept"
grep -q '^type not kept: fake.png ' "$t/k2/out/dropped.txt"; ok $? 0 "SF1 a .png that is text is recorded, not kept"
ok "$(save "$t/k2/out" "ci/2026-11-29/ci-130-1-abcdef0")" 0 "SF-A the archive folder saves: it holds only text, and no token"
mkdir -p "$t/k3/in" "$t/k3/out" && head -c 2097153 /dev/zero | tr '\0' x > "$t/k3/in/big.xml"
"$here/keep-reports.sh" "$t/k3/in" "$t/k3/out"
grep -q '^over 2097152 bytes: big.xml (2097153 bytes, sha256 [0-9a-f]*) (no link' "$t/k3/out/dropped.txt"; ok $? 0 "N2 a report over 2 MB is recorded as over the limit"

mkdir -p "$t/bin" "$t/stub/api"
cat > "$t/bin/gh" <<'GH'
#!/usr/bin/env bash
echo "$*" >> "$STUB/calls"
if [ "$1" = api ]; then
  shift; filter=""; path=""
  while [ $# -gt 0 ]; do case "$1" in --jq) filter="$2"; shift 2 ;; -*) shift ;; *) path="$1"; shift ;; esac; done
  f="$STUB/api/$(printf '%s' "${path%%\?*}" | tr '/' '_')"
  ref="$(printf '%s' "$path" | sed -n 's/.*[?&]ref=\([^&]*\).*/\1/p')"
  [ -z "$ref" ] || f="$f@$ref"
  [ ! -f "$f.fail" ] || { cat "$f.fail" >&2; exit 1; }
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
logzip() { python3 -I -c 'import sys, zipfile
with zipfile.ZipFile(sys.argv[1], "w") as z:
    for n, f in zip(sys.argv[2::2], sys.argv[3::2]):
        z.write(f, n)' "$@"; }
# archive-ci-run.sh: run 500 has attempts 1 and 2; only attempt 2's fixtures exist.
echo '{"id":500,"run_attempt":2,"name":"CI","event":"pull_request","conclusion":"failure","head_branch":"b","head_sha":"abcdef0123456789abcdef0123456789abcdef01","run_started_at":"2026-11-29T01:00:00Z","html_url":"https://x/500"}' > "${A}_actions_runs_500_attempts_2"
echo '{"jobs":[{"id":71,"name":"unit","conclusion":"failure","started_at":"a","completed_at":"b"},{"id":72,"name":"lint","conclusion":"success","started_at":"a","completed_at":"b"}]}' > "${A}_actions_runs_500_attempts_2_jobs"
echo '[{"number":7}]' > "${A}_commits_abcdef0123456789abcdef0123456789abcdef01_pulls"
{ printf 'a\0b'; head -c 5242865 /dev/zero | tr '\0' 'x'; printf '\303\251'; head -c 700000 /dev/zero | tr '\0' 'x'; } > "${A}_actions_jobs_71_logs"
printf '#!/bin/sh\necho "no valid artifacts found to download" >&2; exit 1\n' > "$t/stub/run-download"; chmod +x "$t/stub/run-download"
ok "$(stub "$here/archive-ci-run.sh" 500 2)" 0 "archive-ci-run.sh archives a run through the stub"
d="qa-logs:ci/2026-11-29/ci-500-2-abcdef0"
git -C "$t/remote.git" cat-file -e "$d/meta.json" 2>/dev/null; ok $? 0 "N11 the folder is the attempt asked for (ci-500-2-abcdef0)"
ok "$(git -C "$t/remote.git" show "$d/meta.json" | jq -c '[.attempt, .pull_requests, [.jobs[].conclusion]]')" '[2,[7],["failure","success"]]' "meta.json holds the attempt, the PR and the job conclusions"
ok "$(git -C "$t/remote.git" cat-file -s "$d/failed-jobs.log")" 5242878 "N7 failed-jobs.log is cut at 5 MB, less the half character the cut split and a NUL byte (it stays text)"
git -C "$t/remote.git" cat-file -e "$d/not-kept.txt" 2>/dev/null; ok $? 128 "Q9 a job log with a NUL byte is kept as text, not left out"
git -C "$t/remote.git" cat-file -e "$d/artifacts-none.txt" 2>/dev/null; ok $? 0 "a run with no artifacts says so"
printf '#!/bin/sh\necho "HTTP 502: Bad Gateway" >&2; exit 1\n' > "$t/stub/run-download"
echo '{"id":501,"run_attempt":1,"name":"CI","event":"push","conclusion":"success","head_branch":"main","head_sha":"abcdef0123456789abcdef0123456789abcdef01","run_started_at":"2026-11-29T02:00:00Z","html_url":"https://x/501"}' > "${A}_actions_runs_501_attempts_1"
echo '{"jobs":[]}' > "${A}_actions_runs_501_attempts_1_jobs"
ok "$(stub "$here/archive-ci-run.sh" 501 1)" 1 "N6 a download error exits 1 instead of recording no artifacts"
git -C "$t/remote.git" cat-file -e "qa-logs:ci/2026-11-29/ci-501-1-abcdef0" 2>/dev/null; ok $? 128 "N6 and nothing is saved, so a later run can archive it"
psha=68e68f1c6a59a4c281a4ac4ad74b5220f3c7313c
for r in 502 503; do
  echo "{\"id\":$r,\"run_attempt\":1,\"name\":\"planted-defects\",\"event\":\"pull_request\",\"conclusion\":\"success\",\"head_branch\":\"b\",\"head_sha\":\"$psha\",\"run_started_at\":\"2026-12-03T10:15:00Z\",\"html_url\":\"https://x/$r\"}" > "${A}_actions_runs_${r}_attempts_1"
  echo '{"jobs":[]}' > "${A}_actions_runs_${r}_attempts_1_jobs"
done
echo '[{"number":47}]' > "${A}_commits_${psha}_pulls"
printf '#!/bin/sh\nwhile [ $# -gt 0 ]; do [ "$1" = --dir ] && d="$2"; shift; done\nmkdir -p "$d/planted-defects" && cp "$STUB/planted.json" "$d/planted-defects/results.json"\n' > "$t/stub/run-download"
jq -n '{tier:"pr", commit:"e9a50c5e9a50c5e9a50c5e9a50c5e9a50c5e9a50", total:1, notes:[], redefined:[], results:[
  {id:"p14-jwt-secret-default", result:"CAUGHT", evidence:"FAIL  |unit| src/modules/config/config.test.ts > parseEnv > names every missing variable"},
  {id:"p2-price-floor", result:"STALE", detail:"the defect no longer applies"}]}' > "$t/stub/planted.json"
ok "$(stub "$here/archive-ci-run.sh" 502 1)" 0 "eval a planted pull_request run is archived through the stub"
e="qa-logs:evals/planted-pr/20261203T101500Z-502-1-68e68f1"
ok "$(git -C "$t/remote.git" show "$e/results.json" 2>/dev/null | jq -c '[.suite, .commit, .event, .cases, .passed, .failed]')" "[\"planted-pr\",\"$psha\",\"pull_request\",2,1,1]" "eval evals/planted-pr/<stamp>/results.json is saved, its commit is meta.json's sha"
ok "$(git -C "$t/remote.git" show "qa-logs:ci/2026-12-03/planted-defects-502-1-68e68f1/reports/planted-defects/results.json" | jq -r .commit)" e9a50c5e9a50c5e9a50c5e9a50c5e9a50c5e9a50 "eval while the artifact's commit, kept under ci/, differs"
ok "$(git -C "$t/remote.git" show "$e/results.json" | jq -r '.outcomes[0].detail')" "CAUGHT FAIL  |unit| src/modules/config/config.test.ts > parseEnv > names every missing variable" "eval evidence holding | is saved"
ok "$(git -C "$t/remote.git" show "$e/results.json" | jq -r .source)" "ci/2026-12-03/planted-defects-502-1-68e68f1/reports/planted-defects/results.json" "eval source is the ci/ path of the raw file"
git -C "$t/remote.git" cat-file -e "qa-logs:evals/planted-v1" 2>/dev/null; ok $? 128 "eval a tier with no file gives no folder"
jq '.results[1].id = "p2|forged"' "$t/stub/planted.json" > "$t/stub/p" && mv "$t/stub/p" "$t/stub/planted.json"
ok "$(stub "$here/archive-ci-run.sh" 503 1)" 1 "eval an id holding | makes the archive exit 1"
grep -q 'eval-results: refused, no eval folder is written for this run: .*"p2|forged"' "$t/out"; ok $? 0 "eval and says which id was refused"
git -C "$t/remote.git" cat-file -e "qa-logs:ci/2026-12-03/planted-defects-503-1-68e68f1/meta.json" 2>/dev/null; ok $? 0 "eval the ci/ folder of the refused run is saved"
git -C "$t/remote.git" cat-file -e "qa-logs:evals/planted-pr/20261203T101500Z-503-1-68e68f1" 2>/dev/null; ok $? 128 "eval and its evals/ folder is not"
for r in 504 505 506; do
  echo "{\"id\":$r,\"run_attempt\":1,\"name\":\"CI\",\"event\":\"push\",\"conclusion\":\"success\",\"head_branch\":\"main\",\"head_sha\":\"abcdef0123456789abcdef0123456789abcdef01\",\"run_started_at\":\"2026-11-29T03:00:00Z\",\"html_url\":\"https://x/$r\"}" > "${A}_actions_runs_${r}_attempts_1"
  echo '{"jobs":[]}' > "${A}_actions_runs_${r}_attempts_1_jobs"
done
junit_in() { printf '#!/bin/sh\nwhile [ $# -gt 0 ]; do [ "$1" = --dir ] && d="$2"; shift; done\nmkdir -p "$d/unit/%s" && echo "<testsuites tests=\\"1\\">" > "$d/unit/%s/junit.xml"\n' "$1" "$1" > "$t/stub/run-download"; chmod +x "$t/stub/run-download"; }
junit_in clean
ok "$(stub "$here/archive-ci-run.sh" 505 1)" 0 "N4 a clean run is saved"
grep -q '^# CI run 505$' "$t/out"; ok $? 0 "N4 and its summary is printed once the save has accepted it"
tok="$(fake_token)"
junit_in "$tok"
[ "$(stub "$here/archive-ci-run.sh" 504 1)" != 0 ]; ok $? 0 "N4 the save refuses a run whose summary names a token-named artifact"
grep -qF "$tok" "$t/out"; ok $? 1 "N4 and the summary is not printed before the save has read it"
printf '{"total":{"lines":{"pct":"\\u0000"},"branches":{"pct":1},"functions":{"pct":1},"statements":{"pct":1}}}\n' > "$t/stub/cov.json"
printf '#!/bin/sh\nwhile [ $# -gt 0 ]; do [ "$1" = --dir ] && d="$2"; shift; done\nmkdir -p "$d/unit" && cp "$STUB/cov.json" "$d/unit/coverage-summary.json"\n' > "$t/stub/run-download"
ok "$(stub "$here/archive-ci-run.sh" 506 1)" 0 "N4 a run whose summary is not text is saved without it"
grep -q '^# CI run 506$' "$t/out"; ok $? 1 "N4 and the summary the save left out is not printed"

# archive-pr.sh and qa-log.mjs on PR 7: review 1 is kept already; 2 is new; 3 is a stranger's;
# 4 does not open with the QA line; 5 quotes a token; 6 cannot be fetched (a transient error);
# 8, the last, is a stranger's.
QA="Independent QA review by a Claude Opus 5.5 agent."
sha=1234567890abcdef1234567890abcdef12345678
rev() { jq -n --arg id "$1" --arg u "$2" --arg b "$3" --arg at "$4" --arg sha "$sha" '{id:($id|tonumber), user:{login:$u}, body:$b, commit_id:$sha, submitted_at:$at, html_url:"https://x/r"}'; }
{ rev 1 o "$QA kept. Verdict: pass" 2026-11-29T01:00:00Z; rev 2 o "$QA
new

Verdict: pass" 2026-11-29T02:00:00Z; rev 3 stranger "$QA

Verdict: fail" 2026-11-29T03:00:00Z; rev 4 o "drive-by review

Verdict: fail" 2026-11-29T04:00:00Z; rev 5 o "$QA quoting token $(fake_token)

Verdict: fail" 2026-11-29T05:00:00Z; rev 6 o "$QA

Verdict: pass" 2026-11-29T06:00:00Z; rev 8 stranger "$QA

Verdict: fail" 2026-11-29T08:00:00Z; } | jq -s . > "${A}_pulls_7_reviews"
for i in 1 2 3 4 5; do jq ".[$((i - 1))]" "${A}_pulls_7_reviews" > "${A}_pulls_7_reviews_$i"; done
echo '[]' > "${A}_issues_7_comments"
printf '#!/bin/sh\nexit 0\n' > "$t/stub/run-list"; chmod +x "$t/stub/run-list"
echo '{"tree":[{"path":"pr/7/1234567/review-20261129T010000Z"}]}' > "${A}_git_trees_qa-logs"
ok "$(stub "$here/archive-pr.sh" 7)" 0 "SF2 archive-pr.sh exits 0 although one review is refused and one fails"
grep -q 'archive-pr: 1 saved, 1 kept already, 1 withheld, 1 skipped' "$t/out"; ok $? 0 "SF2 N9 one saved, one kept already, one withheld, one skipped"
git -C "$t/remote.git" cat-file -e "qa-logs:pr/7/1234567/review-20261129T020000Z/review.md" 2>/dev/null; ok $? 0 "N9 the new review is archived"
git -C "$t/remote.git" show "qa-logs:pr/7/1234567/review-20261129T050000Z/withheld.txt" 2>/dev/null | grep -qE '^RuleID: +github-pat$'; ok $? 0 "SF2 the refused review is recorded as withheld, naming the rule"
git -C "$t/remote.git" show "qa-logs:pr/7/1234567/review-20261129T050000Z/withheld.txt" | grep -q 'ghp_'; ok $? 1 "SF2 and the record holds no token"
w="$(git -C "$t/remote.git" show "qa-logs:pr/7/1234567/review-20261129T050000Z/withheld.txt" | sed '1,/^What was refused/d')"
ok "$(grep -cvE '^(RuleID|File|Line|Fingerprint|save-log):' <<<"$w")" 0 "P9 below its header the record holds only RuleID, File, Line, Fingerprint and save-log lines"
ok "$(grep -oE '^(RuleID|File|Line|Fingerprint):' <<<"$w" | LC_ALL=C sort -u | tr '\n' ' ')" "File: Fingerprint: Line: RuleID: " "P9 and all four fields"
grep -qE '^File: +review.md$' <<<"$w"; ok $? 0 "the record names review.md, not the scan copy"
ok "$(git -C "$t/remote.git" ls-tree --name-only qa-logs:pr/7/1234567 | tr '\n' ' ')" "review-20261129T020000Z review-20261129T050000Z " "SF3 the stranger's review and the one without the QA line are not archived"
grep -q 'review 6 on #7 skipped' "$t/out"; ok $? 0 "SF2 the review that failed to fetch is reported as skipped"
scopeval="ghh_$(head -c 90 /dev/urandom | base64 | tr -dc A-Za-z0-9 | head -c 43)"
link="https://app.example/review/o/r/pull/11?scope=$scopeval&tab=1"
jq -n --arg b "$QA see [the review]($link). Verdict: pass" --arg sha "$sha" '{id:21, user:{login:"o"}, body:$b, commit_id:$sha, submitted_at:"2026-11-29T02:00:00Z", html_url:"https://x/r"}' > "${A}_pulls_11_reviews_21"
jq -s . "${A}_pulls_11_reviews_21" > "${A}_pulls_11_reviews"
jq -n --arg b "Walkthrough [open]($link) &amp;scope=$scopeval" '[{id:31, created_at:"2026-11-29T01:00:00Z", html_url:"https://x/c", body:$b}]' > "${A}_issues_11_comments"
printf '#!/bin/sh\necho 41\n' > "$t/stub/run-list"; chmod +x "$t/stub/run-list"
printf '#!/bin/sh\ncase "$*" in *--log*) echo "fetched %s" ;; *) echo "CI run 41: success %s" ;; esac\n' "$link" "$link" > "$t/stub/run-view"; chmod +x "$t/stub/run-view"
printf 'fetched %s\n' "$link" > "$t/stub/log41.txt" && logzip "${A}_actions_runs_41_logs" 0_ci.txt "$t/stub/log41.txt"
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
git -C "$t/remote.git" show "qa-logs:$d11/review.md" > "${A}_contents_${d11//\//_}_review.md@$tip11"
ok "$(stub "$here/archive-review.sh" 11 21) $(cat "$t/out") $(git -C "$t/remote.git" rev-parse qa-logs)" "0 url: https://github.com/o/r/tree/$tip11/$d11 (review 21 on #11 is archived already) $tip11" "a review whose folder holds its review.md already, with run logs read at another moment, is archived already: exit 0, one line with the link, nothing pushed"
ok "$(stub "$here/archive-review.sh" 11 22) $(cat "$t/out") $(git -C "$t/remote.git" rev-parse qa-logs)" "1 archive-review: $d11 in qa-logs holds another review, not review 22 on #11; nothing was saved $tip11" "a review whose folder name is taken by another review's id is an error (exit 1), and nothing is pushed"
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
      if [ "$(cat "$d/mode")" != same ]; then
        export GIT_INDEX_FILE="$d/index"
        "$real" -C "$2" read-tree HEAD
        blob="$(echo "read at another moment" | "$real" -C "$2" hash-object -w --stdin)"
        case "$(cat "$d/mode")" in
          other) "$real" -C "$2" update-index --add --cacheinfo "100644,$blob,$dest/run-1.log" ;;
          file) "$real" -C "$2" read-tree 'HEAD^' && "$real" -C "$2" update-index --add --cacheinfo "100644,$blob,$dest" ;;
          part) "$real" -C "$2" update-index --force-remove "$dest/b.txt" ;;
        esac
        tree="$("$real" -C "$2" write-tree)"
        unset GIT_INDEX_FILE
      fi
      racer="$("$real" -C "$2" commit-tree "$tree" -p 'HEAD^' -m 'qa-logs: another archive of this review')"
      "$real" -C "$2" push -q origin "$racer:refs/heads/qa-logs"
      printf '{"sha":"%s"}\n' "$racer" > "$(cat "$d/fix")_commits_qa-logs"
      "$real" -C "$2" show "$racer:$dest/review.md" > "$(cat "$d/fix")_contents_$(printf '%s' "$dest" | tr / _)_review.md@$racer"
    fi ;;
  *" diff --cached --quiet "*)
    if [ "$(cat "$d/mode")" = quiet ] && [ ! -e "$d/done" ]; then : > "$d/done"; exit 0; fi ;;
esac
exec "$real" "$@"
W
racer() { mkdir -p "$t/race-$1" && cp "$t/racegit" "$t/race-$1/git" && chmod 700 "$t/race-$1/git" && command -v git > "$t/race-$1/real" && echo "$1" > "$t/race-$1/mode" && echo "$2" > "$t/race-$1/dest" && echo "$B" > "$t/race-$1/fix"; }
apr 12 41@2026-12-01T01:00:00Z 42@2026-12-01T02:00:00Z
racer same pr/12/1234567/review-20261201T010000Z
ok "$(PATH="$t/race-same:$PATH" stub2 "$here/archive-pr.sh" 12) $(grep -c '^archive-pr: 2 saved, 0 kept already, 0 withheld, 0 skipped$' "$t/out") $(git -C "$t/arch.git" log --format=%s qa-logs -- pr/12/1234567/review-20261201T010000Z | paste -sd '|') $(grep -c '^saved: pr/12/1234567/review-20261201T010000Z$' "$t/out") $(git -C "$t/arch.git" ls-tree --name-only qa-logs:pr/12/1234567 | wc -l)" "0 1 qa-logs: another archive of this review 1 2" "a save that loses a race to another archive of the same review, byte for byte, counts as saved, and the run goes on to the next review"
apr 13 51@2026-12-02T01:00:00Z 52@2026-12-02T02:00:00Z
racer other pr/13/1234567/review-20261202T010000Z
ok "$(PATH="$t/race-other:$PATH" stub2 "$here/archive-pr.sh" 13) $(grep -c '^archive-pr: 2 saved, 0 kept already, 0 withheld, 0 skipped$' "$t/out") $(git -C "$t/arch.git" log --format=%s qa-logs -- pr/13/1234567/review-20261202T010000Z | paste -sd '|') $(grep -c '^url: .*(review 51 on #13 is archived already)$' "$t/out") $(git -C "$t/arch.git" show qa-logs:pr/13/1234567/review-20261202T010000Z/run-1.log)" "0 1 qa-logs: another archive of this review 1 read at another moment" "a save whose folder another archive of the same review landed first, with other bytes, counts as saved, keeps that archive's bytes, and the run goes on"
apr 14 61@2026-12-03T01:00:00Z 62@2026-12-03T02:00:00Z
racer quiet pr/14/1234567/review-20261203T010000Z
ok "$(PATH="$t/race-quiet:$PATH" stub2 "$here/archive-pr.sh" 14) $(grep -c '^archive-pr: 1 saved, 0 kept already, 0 withheld, 1 skipped$' "$t/out") $(grep -c 'review 61 on #14 skipped (exit 1)' "$t/out") $(git -C "$t/arch.git" ls-tree --name-only qa-logs:pr/14/1234567 | tr '\n' ' ')" "0 1 1 review-20261203T020000Z " "a save that ends with exit 0 and no folder on qa-logs is reported as skipped, not saved, and the run goes on"
raced() { local mode="$1" B="$t/raced"; racer "$mode" "$2"; shift 2; rm -f "$t/race-$mode/done"; date +%s%3N > "$t/clock.now" && : > "$t/clock.log"; PATH="$t/race-$mode:$t/clock:$PATH" QA_LOGS_REMOTE="$t/arch.git" save "$@"; }
mkdir -p "$t/two" && echo one > "$t/two/a.txt" && echo two > "$t/two/b.txt" && echo mine > "$t/page.md"
part=evals/part/20261229T000000Z
ok "$(raced part "$part" "$t/two" "$part") $(grep -c '^save-log: push rejected (attempt 1): ' "$t/out") $(grep -c "^save-log: $part already exists in qa-logs with other content; logs are never overwritten$" "$t/out") $(git -C "$t/arch.git" ls-tree -r --name-only qa-logs "$part" | paste -sd ' ') $(git -C "$t/arch.git" log --format=%s qa-logs -- "$part")" "1 1 1 $part/a.txt qa-logs: another archive of this review" "a save that loses a race to one that saved part of the same files is refused as for a folder there before, and adds nothing to it"
ok "$(QA_LOGS_REPLACE=qa-log.md raced file qa-log.md "$t/page.md" qa-log.md) $(grep -c '^save-log: push rejected (attempt 1): ' "$t/out") $(git -C "$t/arch.git" show qa-logs:qa-log.md) $(git -C "$t/arch.git" rev-list --count qa-logs -- qa-log.md)" "0 1 mine 2" "a replace of the QA log that loses a race to another page still replaces it"
gap=pr/17/1234567/review-20261206T010000Z
mkdir -p "$t/gap" "$t/gapfill/${gap##*/}" && echo review > "$t/gap/review.md" && : > "$t/gap/run-1.log" && echo filled > "$t/gapfill/${gap##*/}/run-1.log"
ok "$(QA_LOGS_REMOTE="$t/arch.git" save "$t/gap" "$gap") $(QA_LOGS_FILL=pr/17/1234567 raced file "$gap/run-2.log" "$t/gapfill" pr/17/1234567) $(grep -c '^save-log: push rejected (attempt 1): ' "$t/out") $(git -C "$t/arch.git" show "qa-logs:$gap/run-1.log" "qa-logs:$gap/run-2.log" "qa-logs:$gap/review.md" | paste -sd '|')" "0 0 1 filled|read at another moment|review" "a fill that loses a race to a save in the same folder still fills its empty run log, and keeps the other save's file"
mkdir -p "$t/apr" && cp "$here/archive-pr.sh" "$t/apr/" && printf '#!/bin/sh\necho "save-log: nothing changed in a folder"\nexit 0\n' > "$t/apr/archive-review.sh" && chmod 700 "$t/apr/archive-review.sh"
ok "$(stub2 "$t/apr/archive-pr.sh" 12) $(grep -c '^archive-pr: 0 saved, 0 kept already, 0 withheld, 2 skipped$' "$t/out")" "0 1" "archive-pr.sh counts an exit 0 without a saved: or url: line as skipped and goes on"
apr 15 71@2026-12-04T01:00:00Z 72@2026-12-04T02:00:00Z 73@2026-12-04T03:00:00Z 74@2026-12-04T04:00:00Z 75@2026-12-04T05:00:00Z 76@2026-12-04T06:00:00Z
held15() { git -C "$t/arch.git" cat-file -e "qa-logs:pr/15/1234567/review-20261204T0$1" 2>/dev/null && echo held || echo none; }
printf '#!/bin/sh\necho "HTTP 403: API rate limit exceeded (https://api.github.com/repos/o/r/actions/runs)" >&2\nexit 1\n' > "$t/stub2/run-list"
ok "$(stub2 "$here/archive-review.sh" 15 71) $(tail -n 1 "$t/out") $(held15 10000Z)" "1 archive-review: the runs on 1234567 could not be listed; nothing was saved none" "a run list that cannot be read stops the archive: exit 1, nothing saved"
printf '#!/bin/sh\nn=20\nwhile [ $# -gt 0 ]; do [ "$1" = --limit ] && n="$2"; shift; done\nseq 101 125 | head -n "$n"\n' > "$t/stub2/run-list"
printf '#!/bin/sh\ncase "$*" in *--log*) echo "log of run $1" ;; *) echo "CI run $1: success" ;; esac\n' > "$t/stub2/run-view"; chmod +x "$t/stub2/run-view"
for r in $(seq 101 125); do echo "log of run $r" > "$t/stub2/l$r.txt" && logzip "${B}_actions_runs_${r}_logs" 0_job.txt "$t/stub2/l$r.txt"; done
ok "$(stub2 "$here/archive-review.sh" 15 72) $(git -C "$t/arch.git" ls-tree --name-only qa-logs:pr/15/1234567/review-20261204T020000Z | grep -c '^run-[0-9]*\.log$') $(git -C "$t/arch.git" show qa-logs:pr/15/1234567/review-20261204T020000Z/ci-runs.txt | grep -c '^CI run')" "0 25 25" "a commit with 25 runs, more than gh run list gives by default, is saved with all 25 run logs"
printf '#!/bin/sh\nn=20\nwhile [ $# -gt 0 ]; do [ "$1" = --limit ] && n="$2"; shift; done\nseq 1 1500 | head -n "$n"\n' > "$t/stub2/run-list"
ok "$(stub2 "$here/archive-review.sh" 15 73) $(tail -n 1 "$t/out") $(held15 30000Z)" "1 archive-review: 1234567 has 1000 runs or more, more than one list holds; nothing was saved none" "a list that may not hold every run (1000 or more) stops the archive: exit 1, nothing saved"
printf '#!/bin/sh\necho 201; echo 202\n' > "$t/stub2/run-list"
echo "gh: Server Error (HTTP 410)" > "${B}_actions_runs_201_logs.fail" && echo "gh: HTTP 410" > "${B}_actions_runs_202_logs.fail"
printf '#!/bin/sh\ncase "$*" in *--log*) echo "failed to get run log: HTTP 410: Server Error (https://api.github.com/repos/o/r/actions/runs/$1/logs)" >&2; exit 1 ;; *) echo "CI run $1: success" ;; esac\n' > "$t/stub2/run-view"
ok "$(stub2 "$here/archive-review.sh" 15 74) $(git -C "$t/arch.git" show qa-logs:pr/15/1234567/review-20261204T040000Z/run-201.log) $(git -C "$t/arch.git" show qa-logs:pr/15/1234567/review-20261204T040000Z/run-202.log)" "0 log expired log expired" "a log GitHub no longer has (HTTP 410, with or without a message) is saved as log expired"
echo "gh: API rate limit exceeded for user ID 1. (HTTP 403)" > "${B}_actions_runs_201_logs.fail"
printf '#!/bin/sh\ncase "$*" in *--log*) echo "failed to get run log: HTTP 403: API rate limit exceeded (https://api.github.com/repos/o/r/actions/runs/$1/logs)" >&2; exit 1 ;; *) echo "CI run $1: success" ;; esac\n' > "$t/stub2/run-view"
ok "$(stub2 "$here/archive-review.sh" 15 75) $(tail -n 1 "$t/out") $(held15 50000Z)" "1 archive-review: the log of run 201 could not be read (gh: API rate limit exceeded for user ID 1. (HTTP 403)); nothing was saved none" "a log that cannot be read for another reason (a rate limit) stops the archive: exit 1, nothing saved"
printf '#!/bin/sh\ncase "$*" in *--log*) echo "run $1 is still in progress; logs will be available when it is complete" >&2; exit 1 ;; *) echo "CI run $1: in_progress" ;; esac\n' > "$t/stub2/run-view"
echo "gh: Not Found (HTTP 404)" > "${B}_actions_runs_201_logs.fail"
ok "$(stub2 "$here/archive-review.sh" 15 76) $(tail -n 1 "$t/out") $(held15 60000Z)" "1 archive-review: the log of run 201 could not be read (gh: Not Found (HTTP 404)); nothing was saved none" "a run still in progress stops the archive: exit 1, nothing saved"
apr 15 77@2026-12-04T07:00:00Z 78@2026-12-04T08:00:00Z 79@2026-12-04T09:00:00Z 80@2026-12-04T09:30:00Z
flat15() { git -C "$t/arch.git" show "qa-logs:pr/15/1234567/review-20261204T0$1/run-$2.log" | paste -sd '|'; }
mkdir -p "$t/z" && echo "qa-scripts output" > "$t/z/job" && echo "system" > "$t/z/sys" && echo "set up" > "$t/z/s1" && echo "tests ran" > "$t/z/s2"
printf '#!/bin/sh\necho 301\n' > "$t/stub2/run-list"
printf '#!/bin/sh\ncase "$*" in *--log*) exit 0 ;; *) echo "CI run $1: success" ;; esac\n' > "$t/stub2/run-view"
echo "api output" > "$t/z/api" && logzip "${B}_actions_runs_301_logs" 0_qa-scripts.txt "$t/z/job" qa-scripts/system.txt "$t/z/sys" 1_api.txt "$t/z/api"
ok "$(stub2 "$here/archive-review.sh" 15 77) $(flat15 70000Z 301)" "0 ==> 0_qa-scripts.txt <==|qa-scripts output|==> qa-scripts/system.txt <==|system|==> 1_api.txt <==|api output" "B1 a run whose log zip holds job files, which gh 2.45's run view --log prints as nothing with exit 0, is saved with their text, in the zip's order, not the names' order"
printf '#!/bin/sh\necho 302; echo 303\n' > "$t/stub2/run-list"
logzip "${B}_actions_runs_302_logs" "build/1_Set up job.txt" "$t/z/s1" "build/2_Run tests.txt" "$t/z/s2" && logzip "${B}_actions_runs_303_logs"
ok "$(stub2 "$here/archive-review.sh" 15 78) $(flat15 80000Z 302) $(git -C "$t/arch.git" cat-file -s qa-logs:pr/15/1234567/review-20261204T080000Z/run-303.log)" "0 ==> build/1_Set up job.txt <==|set up|==> build/2_Run tests.txt <==|tests ran 0" "a zip of step files is saved file by file in the zip's order, and an empty zip (a run with no job that has steps) is saved as an empty log"
printf '#!/bin/sh\necho 304\n' > "$t/stub2/run-list"
printf 'a\000b see https://x/?scope=%s end \377\376 tail\n' "$scopeval" > "$t/z/raw" && logzip "${B}_actions_runs_304_logs" 0_job.txt "$t/z/raw"
ok "$(stub2 "$here/archive-review.sh" 15 79) $(git -C "$t/arch.git" show qa-logs:pr/15/1234567/review-20261204T090000Z/run-304.log > "$t/z/got"; tr -cd '\000' < "$t/z/got" | wc -c) $(grep -c 'scope=masked' "$t/z/got") $(grep -cF "${scopeval:4}" "$t/z/got") $(iconv -f UTF-8 -t UTF-8 "$t/z/got" > /dev/null 2>&1 && echo utf8)" "0 0 1 0 utf8" "a log read from the zip still has its NUL bytes stripped, its scope= value masked and its text made valid UTF-8"
printf '#!/bin/sh\necho 305\n' > "$t/stub2/run-list"
printf '#!/bin/sh\ncase "$*" in *--log*) echo "failed to get run log: HTTP 502: Bad Gateway, upstream said HTTP 410 (https://api.github.com/repos/o/r/actions/runs/$1/logs)" >&2; exit 1 ;; *) echo "CI run $1: success" ;; esac\n' > "$t/stub2/run-view"
echo "gh: Bad Gateway, upstream said HTTP 410 (HTTP 502)" > "${B}_actions_runs_305_logs.fail"
ok "$(stub2 "$here/archive-review.sh" 15 80) $(tail -n 1 "$t/out") $(held15 93000Z)" "1 archive-review: the log of run 305 could not be read (gh: Bad Gateway, upstream said HTTP 410 (HTTP 502)); nothing was saved none" "N4 an answer that is not a 410 is a failure though its message says HTTP 410: only a last line ending (HTTP 410) is an expired log"
printf 'gh: Bad Gateway, upstream answered (HTTP 410) (HTTP 502)\nupstream gh: Gone (HTTP 410)\n' > "${B}_actions_runs_305_logs.fail"
ok "$(stub2 "$here/archive-review.sh" 15 80) $(tail -n 1 "$t/out") $(held15 93000Z)" "1 archive-review: the log of run 305 could not be read (gh: Bad Gateway, upstream answered (HTTP 410) (HTTP 502)); nothing was saved none" "a line with text after (HTTP 410), or before gh:, is not an expired log: only a whole line gh: ... (HTTP 410) is"
apr 15 82@2026-12-04T09:45:00Z
printf '#!/bin/sh\necho 306\n' > "$t/stub2/run-list"
logzip "$t/z/whole.zip" 0_job.txt "$t/z/job" && head -c 60 "$t/z/whole.zip" > "${B}_actions_runs_306_logs"
ok "$(stub2 "$here/archive-review.sh" 15 82) $(tail -n 1 "$t/out") $(held15 94500Z)" "1 archive-review: the log zip of run 306 could not be read; nothing was saved none" "a log zip that gh api returns with exit 0 but cut short cannot be read: exit 1, nothing saved"
apr 16 81@2026-12-05T01:00:00Z
printf '#!/bin/sh\necho 401\n' > "$t/stub2/run-list"
printf '#!/bin/sh\ncase "$*" in *--log*) echo "log not found: 159692814938" >&2; exit 1 ;; *) printf "pr-guards run %%s: cancelled\\n  harness-change: cancelled\\n  pr-title: cancelled\\n" "$1" ;; esac\n' > "$t/stub2/run-view"
logzip "${B}_actions_runs_401_logs" 2_pr-title.txt "$t/z/job" pr-title/system.txt "$t/z/sys"
ok "$(stub2 "$here/archive-pr.sh" 16) $(grep -c '^archive-pr: 1 saved, 0 kept already, 0 withheld, 0 skipped$' "$t/out") $(git -C "$t/arch.git" show qa-logs:pr/16/1234567/review-20261205T010000Z/run-401.log | paste -sd '|')" "0 1 ==> 2_pr-title.txt <==|qa-scripts output|==> pr-title/system.txt <==|system" "S1 a cancelled run with a job that never started (gh 2.107: log not found) is saved with the files its zip holds, and nothing is skipped"
apr 18 91@2026-12-07T01:00:00Z
jq --arg b "$QA quotes $(fake_token). Verdict: fail" '.body = $b' "${B}_pulls_18_reviews_91" > "$t/z/r91" && mv "$t/z/r91" "${B}_pulls_18_reviews_91"
mkdir -p "$t/notee" "$t/ar" && printf '#!/bin/sh\nexit 1\n' > "$t/notee/tee" && chmod 700 "$t/notee/tee"
ok "$(PATH="$t/notee:$PATH" stub2 "$here/archive-review.sh" 18 91) $(grep -c '^RuleID: *github-pat$' "$t/out") $(git -C "$t/arch.git" ls-tree --name-only qa-logs:pr | grep -cx 18)" "3 1 0" "a review the secret scan refuses ends with exit 3, its findings printed and nothing saved, also where every tee fails"
cp "$here/archive-review.sh" "$here/run-log.sh" "$t/ar/" && printf '#!/bin/sh -e\necho "save-log: a note" >&2\necho "saved: $2"\nexit "$ENDS"\n' > "$t/ar/save-log.sh" && chmod 700 "$t/ar/save-log.sh"
lost() { (cd "$repo" && ulimit -f 1024 && PATH="$t/bin:$PATH" STUB="$t/stub2" GITHUB_REPOSITORY=o/r ENDS="$1" "$t/ar/archive-review.sh" 18 91 >&8 2> "$t/lost"); echo "$?:$(grep -c "^archive-review: what save-log.sh printed could not be written; it ended with exit $1$" "$t/lost")"; }
got="" && truncate -s 1M "$t/cap"
for way in gone full cap; do
  case "$way" in gone) exec 8> >(:); wait $! ;; full) exec 8> /dev/full ;; cap) exec 8>> "$t/cap" ;; esac
  got+=" $(lost 3)"
done
for c in 0 1 2; do got+=" $(lost "$c")"; done
got+=" $(cd "$repo" && ulimit -f 1024 && PATH="$t/bin:$PATH" STUB="$t/stub2" GITHUB_REPOSITORY=o/r ENDS=3 "$t/ar/archive-review.sh" 18 91 >&8 2>&8; echo $?)"
exec 8>&-
ok "$got" " 3:1 3:1 3:1 0:1 1:1 2:1 3" "with its own output lost (reader gone, disk full, file at its size limit) archive-review.sh still ends with save-log.sh's exit code, and says the output was lost"
apr 19 94@2026-12-08T01:00:00Z
bigzip() { truncate -s "$3" "$t/z/big" && { printf "$2"; tr '\000' x < "$t/z/big"; echo; } | python3 -I -c 'import shutil, sys, zipfile
with zipfile.ZipFile(sys.argv[1], "w", zipfile.ZIP_DEFLATED, compresslevel=1) as z, z.open("0_job.txt", "w", force_zip64=True) as f:
    shutil.copyfileobj(sys.stdin.buffer, f)' "${B}_actions_runs_$1_logs"; rm -f "$t/z/big"; }
printf '#!/bin/sh\necho 501; echo 502; echo 401\n' > "$t/stub2/run-list"
bigzip 501 '?scope=a ' 104857568 && bigzip 502 'a\000b ' 104857578
printf '#!/bin/sh\n(cd "$1" && stat -c "%%n %%s" run-*.log) > "%s"\nrm -f "$1/run-502.log"\nexec "%s/save-log.sh" "$@"\n' "$t/sizes" "$here" > "$t/ar/save-log.sh"
left="log left out: the log of run 501 is 104857601 bytes, over GitHub's limit of 104857600 bytes for one file"
ok "$(stub2 "$t/ar/archive-review.sh" 19 94) $(paste -sd ' ' "$t/sizes") $(git -C "$t/arch.git" show qa-logs:pr/19/1234567/review-20261208T010000Z/run-501.log) $(git -C "$t/arch.git" ls-tree --name-only qa-logs:pr/19/1234567/review-20261208T010000Z | paste -sd ' ')" "0 run-401.log 76 run-501.log $((${#left} + 1)) run-502.log 104857600 $left ci-runs.txt review.md run-401.log run-501.log" "of three run logs, the one that would be saved one byte over GitHub's 100 MiB for one file is left out, a line with its run, size and the limit in its place; the one of exactly 100 MiB is handed whole to save-log.sh, and the review is saved"
rm -f "${B}_actions_runs_501_logs" "${B}_actions_runs_502_logs"
R="$t/rb"; mkdir -p "$R/bin" "$R/api" "$t/rbtmp"
cat > "$R/bin/gh" <<'GH'
#!/usr/bin/env bash
echo "$*" >> "$RB/calls"
[ "$1" = api ] || { echo "stand-in gh: only api" >&2; exit 1; }
shift; inc=; filter=; path=
while [ $# -gt 0 ]; do case "$1" in -i) inc=1; shift ;; --jq) filter="$2"; shift 2 ;; -*) shift ;; *) path="$1"; shift ;; esac; done
f="$RB/api/$(printf '%s' "$path" | tr '/?&=' '____')"
n=$(($(cat "$f.n" 2>/dev/null || echo 0) + 1)); echo "$n" > "$f.n"
pick() { if [ -e "$f.$n.$1" ]; then cat "$f.$n.$1"; elif [ -e "$f.$1" ]; then cat "$f.$1"; fi; }
[ -z "$(pick kill)" ] || kill -KILL "$PPID"
status="$(pick status)"; status="${status:-200}"
if [ -n "$inc" ]; then printf 'HTTP/2.0 %s Stand-in\n' "$status"; pick head | sed 's/$/\r/'; printf 'Server: stand-in\r\n\r\n'; fi
if [ "$status" = 200 ]; then
  body="$f"; [ ! -e "$f.$n" ] || body="$f.$n"
  [ -e "$body" ] || { echo "stand-in gh: no answer for $path" >&2; exit 1; }
  if [ -n "$filter" ]; then jq -r "$filter" "$body"; else cat "$body"; fi
  exit 0
fi
printf '{"message":"%s"}' "$(pick msg)"
echo "gh: $(pick msg) (HTTP $status)" >&2
exit 1
GH
printf '#!/bin/sh\necho "$1" >> "$RB/sleeps"\n' > "$R/bin/sleep"
chmod 700 "$R/bin/gh" "$R/bin/sleep"
rb() { local remote="$1"; shift; : > "$R/calls"; : > "$R/sleeps"; rm -f "$R"/api/*.n; (cd "$repo" && PATH="$R/bin:$PATH" RB="$R" TMPDIR="$t/rbtmp" GITHUB_REPOSITORY=o/r QA_LOGS_REMOTE="$remote" "$here/rebuild-run-logs.sh" "$@" >"$t/out" 2>&1); echo $?; }
rl() { printf '{"resources":{"core":{"limit":5000,"remaining":%s,"reset":%s}}}\n' "$1" "$(($(date +%s) + ${2:-3600}))" > "$R/api/rate_limit${3:+.$3}"; }
runs() { local s="$1"; shift; printf '%s\n' "$@" | jq -R --arg s "$s" 'split(" ") | {id: (.[0] | tonumber), run_attempt: (.[1] | tonumber), run_started_at: .[2], status: "completed", conclusion: .[3], head_sha: $s}' | jq -s '{total_count: length, workflow_runs: .}' > "$R/api/repos_o_r_actions_runs_head_sha_${s}_per_page_100"; }
zipof() { printf '%b' "$2" > "$R/z$1" && logzip "$R/api/repos_o_r_actions_runs_$1_logs" 0_job.txt "$R/z$1"; }
seed() {
  local remote="$1" w="$t/rbw"; shift
  rm -rf "$w" && git init -q -b qa-logs "$w" && git init -q --bare "$remote"
  while [ $# -gt 0 ]; do mkdir -p "$w/$(dirname "$1")" && printf '%b' "$2" > "$w/$1"; shift 2; done
  git -C "$w" add -A && git -C "$w" -c user.name=qa -c user.email=qa@invalid commit -qm seed && git -C "$w" push -q "$remote" qa-logs
}
review() { printf '%s/review.md\n# Review on #%s\\n\\n- Reviewed commit: `%s`\\n\n%s/comments.md\n## Comment 1\\n\\nkept\\n\n%s/ci-runs.txt\nCI run 1: success\\n\n' "$1" "$2" "$3" "$1" "$1"; }
sa="$(printf 'a%.0s' {1..40})" sb="$(printf 'b%.0s' {1..40})" sc="$(printf 'c%.0s' {1..40})"
F1=pr/1/aaaaaaa/review-20261201T000000Z F2=pr/2/bbbbbbb/review-20261202T000000Z F3=pr/3/ccccccc/review-20261203T000000Z
mapfile -t seedargs < <(review "$F1" 1 "$sa"; review "$F2" 2 "$sb"; review "$F3" 3 "$sc")
seed "$t/rb.git" "${seedargs[@]}" "$F1/run-11.log" "" "$F1/run-12.log" "" "$F1/run-13.log" "" "$F1/run-14.log" "kept 14\n" "$F1/run-15.log" "" "$F1/run-16.log" "" "$F1/run-17.log" "" "$F1/run-18.log" "" \
  "$F2/run-21.log" "" "$F2/run-22.log" "kept 22\n" "$F3/run-31.log" "" "$F3/run-32.log" "" "pr/1/aaaaaaa/build-20261201T000000Z/run-99.log" ""
before="$(git -C "$t/rb.git" rev-parse qa-logs)"
rl 4000
runs "$sa" "11 1 2026-12-01T00:00:00Z success" "12 1 2026-12-01T00:00:00Z success" "13 1 2026-12-01T00:00:00Z skipped" "14 1 2026-12-01T00:00:00Z success" "15 1 2026-12-01T00:00:00Z success" "16 2 2099-01-01T00:00:00Z success" "18 2 2020-01-01T00:00:00Z failure"
runs "$sb" "21 1 2026-12-02T00:00:00Z success" "22 1 2026-12-02T00:00:00Z success"
runs "$sc" "31 1 2026-12-03T00:00:00Z success" "32 1 2026-12-03T00:00:00Z success"
zipof 11 "log of run 11\n" && zipof 21 "log of run 21\n" && zipof 31 "log of run 31\n"
echo 410 > "$R/api/repos_o_r_actions_runs_12_logs.status" && echo "Server Error" > "$R/api/repos_o_r_actions_runs_12_logs.msg"
echo 410 > "$R/api/repos_o_r_actions_runs_32_logs.status" && echo "Server Error" > "$R/api/repos_o_r_actions_runs_32_logs.msg"
logzip "$R/api/repos_o_r_actions_runs_13_logs"
logzip "$R/whole.zip" 0_job.txt "$R/z11" && head -c 60 "$R/whole.zip" > "$R/api/repos_o_r_actions_runs_15_logs"
zipof 18 "a\000b see https://x/?scope=$scopeval end \377\376 tail\n"
ok "$(rb "$t/rb.git" --dry-run --all) $(git -C "$t/rb.git" rev-parse qa-logs) $(grep -c '^  - run 11: filled, 32 bytes$' "$t/out") $(grep -c 'dry run: nothing saved' "$t/out")" "1 $before 1 3" "rebuild: --dry-run asks GitHub and reports each folder, and writes nothing to qa-logs"
ok "$(rb "$t/rb.git" --all) $(git -C "$t/rb.git" merge-base --is-ancestor "$before" qa-logs && echo grew)" "1 grew" "rebuild E1: a run with failures in it exits 1, and qa-logs only grows"
stamp="$(git -C "$t/rb.git" ls-tree --name-only qa-logs pr/1/aaaaaaa/ | sed -n 's#.*review-20261201T000000Z\.rebuild-\(.*\)\.md$#\1#p')"
ok "$(git -C "$t/rb.git" diff --name-status "$before" qa-logs | tr '\t' ' ' | paste -sd '|')" "A $F1.rebuild-$stamp.md|M $F1/run-11.log|M $F1/run-18.log|A $F2.rebuild-$stamp.md|M $F2/run-21.log|A $F3.rebuild-$stamp.md|M $F3/run-31.log" "rebuild E1: only the empty run logs that GitHub still has change, and one record is added beside each folder; nothing else is changed, removed or renamed"
ok "$(git -C "$t/rb.git" show "qa-logs:$F1/run-11.log" | paste -sd '|') $(git -C "$t/rb.git" show "qa-logs:$F2/run-21.log" | paste -sd '|')" "==> 0_job.txt <==|log of run 11 ==> 0_job.txt <==|log of run 21" "rebuild E2: each empty log is filled with its own run's log, read from the zip as archive-review.sh reads it"
git -C "$t/rb.git" show "qa-logs:$F1/run-18.log" > "$R/got18"
ok "$(tr -cd '\000' < "$R/got18" | wc -c) $(grep -c 'scope=masked' "$R/got18") $(grep -cF "${scopeval:4}" "$R/got18") $(iconv -f UTF-8 -t UTF-8 "$R/got18" > /dev/null 2>&1 && echo utf8)" "0 1 0 utf8" "rebuild E3: a filled log has its NUL bytes stripped, its scope= value masked and its text made valid UTF-8, as a log saved today"
rec1="$(git -C "$t/rb.git" show "qa-logs:$F1.rebuild-$stamp.md")"
ok "$(grep -oE '^- run [0-9]+: [a-z ]+' <<<"$rec1" | paste -sd '|')" "- run 11: filled|- run 12: expired|- run 13: never had a log|- run 15: failed|- run 16: failed|- run 17: failed|- run 18: filled" "rebuild kinds: the record names each run asked: filled, expired (HTTP 410), never had a log (an empty zip), failed"
ok "$(grep -c '^- run 11: filled, 32 bytes$' <<<"$rec1") $(grep -c "^- Reviewed commit: \`$sa\`$" <<<"$rec1") $(grep -c 'GET repos/o/r/actions/runs/<id>/logs' <<<"$rec1")" "1 1 1" "rebuild: the record says the size filled, the reviewed commit, and where the bytes came from"
ok "$(for r in 12 13 15 16 17; do git -C "$t/rb.git" cat-file -s "qa-logs:$F1/run-$r.log"; done | paste -sd ' ')" "0 0 0 0 0" "rebuild E2: an expired log, a log never had, a zip cut short, a re-run and a run GitHub does not list each stay empty"
ok "$(grep -c '^- run 15: failed: its log zip could not be read' <<<"$rec1") $(grep -c '^- run 16: failed: its attempt 2 started at 2099-01-01T00:00:00Z, after the folder was saved' <<<"$rec1") $(grep -c '^- run 17: failed: GitHub lists no such run on aaaaaaa' <<<"$rec1")" "1 1 1" "rebuild E2: a zip cut short, a run re-run after the folder was saved, and a run not on the reviewed commit are failures, with why"
ok "$(grep -cE 'actions/runs/(16|17)/logs' "$R/calls")" 0 "rebuild E2 E6: no log is asked for a run re-run after the folder was saved or not on the reviewed commit"
ok "$(grep -c 'build-20261201T000000Z' "$t/out") $(git -C "$t/rb.git" cat-file -s qa-logs:pr/1/aaaaaaa/build-20261201T000000Z/run-99.log)" "0 0" "rebuild: --all takes review folders only"
ok "$(grep -c . "$R/calls") $(grep -cx 1 "$R/sleeps") $(grep -c '^api rate_limit' "$R/calls")" "13 12 2" "rebuild E6: requests go one at a time with a 1 s pause before each but the first, and the allowance is read before the first and at the end"
grep -q '^rebuild-run-logs: run logs: 4 filled (.* bytes), 2 expired, 1 never had a log, 0 withheld, 3 failed, 0 recorded already$' "$t/out"; ok $? 0 "rebuild: the summary counts each kind"
grep -qE '^rebuild-run-logs: 13 requests to GitHub in [0-9]+ s, one at a time, at least 1 s apart; allowance at the start 4000, lowest 4000, at the end 4000$' "$t/out"; ok $? 0 "rebuild E6: the summary gives the requests and the allowance at the start, lowest and end"
tip="$(git -C "$t/rb.git" rev-parse qa-logs)"
ok "$(rb "$t/rb.git" --all) $(git -C "$t/rb.git" rev-parse qa-logs) $(grep -cE 'actions/runs/(12|13|32)/logs' "$R/calls") $(grep -c "^$F3: nothing to rebuild (1 empty run log, recorded already as expired, never had a log or withheld)$" "$t/out") $(grep -c "^  not saved: every run asked failed$" "$t/out")" "1 $tip 0 1 1" "rebuild E5: a second run changes nothing: it never asks again a log recorded as expired or never had, says so, and saves no folder whose runs all failed again"
ok "$(rb "$t/rb.git" "$F2") $(grep -c "^$F2: nothing to rebuild (no run log is empty)$" "$t/out") $(grep -c . "$R/calls")" "0 1 0" "rebuild E5: a folder rebuilt already is left as it is and said so, without a request"
logzip "$R/api/repos_o_r_actions_runs_15_logs" 0_job.txt "$R/z11"
ok "$(rb "$t/rb.git" "$F1") $(git -C "$t/rb.git" diff --name-status "$tip" qa-logs | tr '\t' ' ' | grep -c '^M ') $(git -C "$t/rb.git" diff --name-only "$tip" qa-logs | grep -c "^$F1/run-15.log$") $(grep -cE 'actions/runs/(11|12|13|18)/logs' "$R/calls")" "1 1 1 0" "rebuild E2: a failed run is asked again by the next rebuild and filled once; a log filled already is never asked or filled again"

tip="$(git -C "$t/rb.git" rev-parse qa-logs)"
fillsave() { local src="$t/fs"; rm -rf "$src"; mkdir -p "$src/review-20261201T000000Z"; while [ $# -gt 1 ]; do mkdir -p "$src/$(dirname "$1")" && printf '%b' "$2" > "$src/$1"; shift 2; done; (cd "$repo" && QA_LOGS_FILL="${FILLAS:-pr/1/aaaaaaa}" QA_LOGS_REMOTE="$t/rb.git" "$here/save-log.sh" "$src" "pr/1/aaaaaaa" "qa-logs: fill" >"$t/out" 2>&1); echo "$? $(git -C "$t/rb.git" rev-parse qa-logs)"; }
ok "$(fillsave review-20261201T000000Z/run-14.log "other bytes\n")" "1 $tip" "fill E1: a run log that is not empty is never overwritten: exit 1, nothing pushed"
grep -q 'is not an empty run log; logs are never overwritten' "$t/out"; ok $? 0 "fill E1: and it says why"
ok "$(fillsave review-20261201T000000Z/run-11.log "other bytes\n")" "1 $tip" "fill E2: a log filled already is never filled again with other bytes"
ok "$(fillsave review-20261201T000000Z/run-11.log "==> 0_job.txt <==\nlog of run 11\n")" "0 $tip" "fill E2: a run log that qa-logs holds already, byte for byte, is no error: exit 0, nothing pushed"
ok "$(fillsave review-20261201T000000Z/review.md "x\n")" "2 $tip" "fill E1: a file other than a run log or a record is refused (exit 2)"
ok "$(fillsave review-20261201T000000Z/run-19.log "x\n")" "1 $tip" "fill E1: a run log the folder does not hold is not added"
ok "$(fillsave "review-20261201T000000Z.rebuild-$stamp.md" "other record\n")" "1 $tip" "fill E1: a record that exists is never overwritten"
ok "$(fillsave review-20261209T000000Z.rebuild-20261228T000000Z.md "x\n")" "1 $tip" "fill E1: a record goes only beside a review folder that exists"
ok "$(fillsave review-20261201T000000Z/run-12.log "a\000b\n")" "3 $tip" "fill E3: a fill that is not text is refused (exit 3) and nothing, not even not-kept.txt, is written"
ok "$(FILLAS=pr/1/aaaaaaa/review-20261201T000000Z fillsave review-20261201T000000Z/run-12.log "x\n")" "2 $tip" "fill: QA_LOGS_FILL names the path given, a pr/<n>/<sha7> folder, or nothing is saved (exit 2)"
tok="$(fake_token)"
G=pr/6/ddddddd/review-20261206T000000Z sd="$(printf 'd%.0s' {1..40})"
mapfile -t seedargs < <(review "$G" 6 "$sd")
seed "$t/rb3.git" "${seedargs[@]}" "$G/run-61.log" "" "$G/run-62.log" ""
runs "$sd" "61 1 2026-12-06T00:00:00Z success" "62 1 2026-12-06T00:00:00Z success"
zipof 61 "deploy with $tok\n" && zipof 62 "log of run 62\n"
ok "$(rb "$t/rb3.git" "$G") $(git -C "$t/rb3.git" log -p qa-logs | grep -cF "$tok") $(git -C "$t/rb3.git" cat-file -s "qa-logs:$G/run-61.log") $(git -C "$t/rb3.git" show "qa-logs:$G/run-62.log" | tail -n 1)" "0 0 0 log of run 62" "rebuild E3: a log the secret scan flags is never kept: it stays empty, and the folder's other logs are saved"
ok "$(git -C "$t/rb3.git" show "qa-logs:$G.rebuild-$(git -C "$t/rb3.git" ls-tree --name-only qa-logs pr/6/ddddddd/ | sed -n 's#.*\.rebuild-\(.*\)\.md$#\1#p').md" | grep -c '^- run 61: withheld: the secret scan flagged it (rule github-pat); left empty, not asked again$') $(grep -c '^  RuleID: *github-pat$' "$t/out")" "1 1" "rebuild E3: the record names the rule, and the refusal prints the rule, not the line"
ok "$(rb "$t/rb3.git" "$G") $(grep -c 'actions/runs/61/logs' "$R/calls") $(grep -c "^$G: nothing to rebuild (1 empty run log, recorded already" "$t/out")" "0 0 1" "rebuild E3: a withheld log is never asked again"
H1=pr/7/eeeeeee/review-20261207T000000Z H2=pr/8/fffffff/review-20261208T000000Z se="$(printf 'e%.0s' {1..40})" sf="$(printf 'f%.0s' {1..40})"
mapfile -t seedargs < <(review "$H1" 7 "$se"; review "$H2" 8 "$sf")
seed "$t/rb4.git" "${seedargs[@]}" "$H1/run-71.log" "" "$H2/run-81.log" "" "$H2/run-82.log" ""
runs "$se" "71 1 2026-12-07T00:00:00Z success" && runs "$sf" "81 1 2026-12-08T00:00:00Z success" "82 1 2026-12-08T00:00:00Z success"
zipof 71 "log of run 71\n" && zipof 81 "log of run 81\n" && zipof 82 "log of run 82\n"
echo kill > "$R/api/repos_o_r_actions_runs_82_logs.1.kill"
before4="$(git -C "$t/rb4.git" rev-parse qa-logs)"
ok "$(rb "$t/rb4.git" --all) $(git -C "$t/rb4.git" diff --name-only "$before4" qa-logs | sed 's#\.rebuild-.*#.rebuild#' | paste -sd '|')" "137 $H1.rebuild|$H1/run-71.log" "rebuild E5: a run killed half-way leaves the folders saved before it whole and the folder it was reading untouched"
h1tree="$(git -C "$t/rb4.git" rev-parse "qa-logs:$H1")"
rm "$R/api/repos_o_r_actions_runs_82_logs.1.kill"
ok "$(rb "$t/rb4.git" --all) $(git -C "$t/rb4.git" rev-parse "qa-logs:$H1") $(grep -c 'actions/runs/71/logs' "$R/calls") $(git -C "$t/rb4.git" show "qa-logs:$H2/run-81.log" | tail -n 1)|$(git -C "$t/rb4.git" show "qa-logs:$H2/run-82.log" | tail -n 1)" "0 $h1tree 0 log of run 81|log of run 82" "rebuild E5: run again, it finishes the folder it was killed in and neither asks nor changes the folder done before"
J=pr/9/9999999/review-20261209T000000Z s9="$(printf '9%.0s' {1..40})"
mapfile -t seedargs < <(review "$J" 9 "$s9")
seed "$t/rb5.git" "${seedargs[@]}" "$J/run-91.log" "" "$J/run-92.log" "" "$J/run-93.log" "" "$J/run-94.log" ""
runs "$s9" "91 1 2026-12-09T00:00:00Z success" "92 1 2026-12-09T00:00:00Z success" "93 1 2026-12-09T00:00:00Z success" "94 1 2026-12-09T00:00:00Z success"
for r in 91 92 93 94; do zipof "$r" "log of run $r\n"; done
L="$R/api/repos_o_r_actions_runs_91_logs"
echo 403 > "$L.1.status" && echo "You have exceeded a secondary rate limit" > "$L.1.msg" && echo "Retry-After: 7" > "$L.1.head"
ok "$(rb "$t/rb5.git" --dry-run "$J") $(grep -c 'actions/runs/91/logs' "$R/calls") $(grep -vx 1 "$R/sleeps" | paste -sd ' ') $(grep -c '^  - run 91: filled' "$t/out")" "0 2 7 1" "rebuild E6: a refusal with retry-after waits that many seconds once and asks that request once more"
rm -f "$L".1.*; echo 403 > "$L.1.status" && echo "API rate limit exceeded for user ID 1." > "$L.1.msg" && printf 'X-Ratelimit-Remaining: 0\nX-Ratelimit-Reset: %s\n' "$(($(date +%s) + 100))" > "$L.1.head"
ok "$(rb "$t/rb5.git" --dry-run "$J") $(grep -c 'actions/runs/91/logs' "$R/calls") $(w="$(grep -vx 1 "$R/sleeps")"; [ "$w" -ge 95 ] && [ "$w" -le 102 ] && echo until-reset || echo "$w") $(grep -c '^  - run 91: filled' "$t/out")" "0 2 until-reset 1" "rebuild E6: a refusal with x-ratelimit-remaining 0 waits until x-ratelimit-reset once and asks once more"
rm -f "$L".1.*; echo 429 > "$L.1.status" && echo "Too Many Requests" > "$L.1.msg"
ok "$(rb "$t/rb5.git" --dry-run "$J") $(grep -c 'actions/runs/91/logs' "$R/calls") $(grep -vx 1 "$R/sleeps" | paste -sd ' ') $(grep -c '^  - run 91: filled' "$t/out")" "0 2 60 1" "rebuild E6: a 429 with neither header waits one minute once and asks once more"
rm -f "$L".1.*; for c in 1 2; do echo 403 > "$L.$c.status" && echo "You have exceeded a secondary rate limit" > "$L.$c.msg" && echo "Retry-After: 7" > "$L.$c.head"; done
tip5="$(git -C "$t/rb5.git" rev-parse qa-logs)"
ok "$(rb "$t/rb5.git" "$J") $(grep -c 'actions/runs/91/logs' "$R/calls") $(grep -cE 'actions/runs/9[234]/logs' "$R/calls") $(grep -vx 1 "$R/sleeps" | paste -sd ' ') $(grep -c '^rebuild-run-logs: GitHub refused again after the wait it asked for (gh: You have exceeded a secondary rate limit (HTTP 403)); stopping$' "$t/out") $(grep -c ', stopped$' "$t/out") $(git -C "$t/rb5.git" rev-parse qa-logs)" "1 2 0 7 1 1 $tip5" "rebuild E5 E6: a second refusal stops the run: one wait, one more try, no other request, and the folder it was reading is not saved"
rm -f "$L".1.* "$L".2.*; for r in 91 92 93; do echo 502 > "$R/api/repos_o_r_actions_runs_${r}_logs.status" && echo "Bad Gateway" > "$R/api/repos_o_r_actions_runs_${r}_logs.msg"; done
ok "$(rb "$t/rb5.git" --dry-run "$J") $(grep -c 'actions/runs/94/logs' "$R/calls") $(grep -c '^rebuild-run-logs: three requests in a row failed; stopping$' "$t/out") $(grep -c "^$J: not saved, the run stopped$" "$t/out") $(grep -vxc 1 "$R/sleeps")" "1 0 1 1 0" "rebuild E6: three failed requests in a row stop the run, with no wait and no retry"
rm -f "$R"/api/repos_o_r_actions_runs_9[123]_logs.*
rl 2000 300 1
printf 'X-Ratelimit-Remaining: 2000\nX-Ratelimit-Reset: %s\n' "$(($(date +%s) + 200))" > "$R/api/repos_o_r_actions_runs_head_sha_${s9}_per_page_100.head"
ok "$(rb "$t/rb5.git" --dry-run "$J") $(grep -vx 1 "$R/sleeps" | while read -r w; do if [ "$w" -ge 295 ] && [ "$w" -le 302 ]; then echo reset300; elif [ "$w" -ge 195 ] && [ "$w" -le 202 ]; then echo reset200; else echo "$w"; fi; done | paste -sd ' ') $(sed -n 2p "$R/calls" | cut -c1-14) $(grep -c '^  - run 9[1-4]: filled' "$t/out")" "0 reset300 reset200 api rate_limit 4" "rebuild E6: with 2000 or fewer requests left, by the rate-limit endpoint or by a response's headers, the run pauses until the reset before it asks"
rm -f "$R/api/rate_limit.1" "$R/api/repos_o_r_actions_runs_head_sha_${s9}_per_page_100.head"
ok "$(rb "$t/rb5.git" "pr/9/9999999/review-x") $(rb "$t/rb5.git") $(rb "$t/rb5.git" --all "$J")" "2 2 2" "rebuild: a folder that is not a review folder, no folder, or --all with folders is a wrong call (exit 2)"
K1=pr/11/1111111/review-20261211T000000Z K2=pr/12/1212121/review-20261212T000000Z K3=pr/13/1313131/review-20261213T000000Z
s1="$(printf '1%.0s' {1..40})" s2="$(printf '2%.0s' {1..40})" s12="$(printf '12%.0s' {1..20})" s13="$(printf '13%.0s' {1..20})"
mapfile -t seedargs < <(review "$K1" 11 "$s1"; review "$K2" 12 "$s12"; review "$K3" 13 "$s13")
seed "$t/rb6.git" "${seedargs[@]}" "$K1/run-111.log" "" "$K1/run-112.log" "" "$K1/run-113.log" "" "$K1/run-114.log" "" "$K2/run-121.log" "" "$K3/run-132.log" ""
ln -s run-132.log "$t/rbw/$K3/run-131.log" && git -C "$t/rbw" add -A && git -C "$t/rbw" -c user.name=qa -c user.email=qa@invalid commit -qm link && git -C "$t/rbw" push -q "$t/rb6.git" qa-logs
L1="$R/api/repos_o_r_actions_runs_head_sha_${s1}_per_page_100" L2="$R/api/repos_o_r_actions_runs_head_sha_${s12}_per_page_100"
runs "$s1" "111 1 2026-12-11T00:00:00Z success" "112 1 2026-12-11T00:00:00Z success" "113 1 2026-12-11T00:00:00Z success" "114 1 2026-12-11T00:00:00Z success"
jq --arg b "$s2" '.workflow_runs |= map(if .id == 112 then .head_sha = $b elif .id == 113 then .status = "in_progress" | .conclusion = null else . end)' "$L1" > "$L1.new" && mv "$L1.new" "$L1"
runs "$s12" "121 1 2026-12-12T00:00:00Z success" && jq '.total_count = 101' "$L2" > "$L2.new" && mv "$L2.new" "$L2"
for r in 111 112 113 114 121; do zipof "$r" "log of run $r\n"; done
echo 403 > "$R/api/repos_o_r_actions_runs_114_logs.status" && echo "Resource not accessible by integration" > "$R/api/repos_o_r_actions_runs_114_logs.msg"
rc6="$(rb "$t/rb6.git" "$K1" "$K2")" && cp "$t/out" "$R/out6" && cp "$R/calls" "$R/calls6" && cp "$R/sleeps" "$R/sleeps6"
rec6="$(git -C "$t/rb6.git" show "qa-logs:$(git -C "$t/rb6.git" ls-tree --name-only qa-logs pr/11/1111111/ | grep -m1 '\.rebuild-')" 2>/dev/null)"
ok "$rc6 $(grep -c 'actions/runs/112/logs' "$R/calls6") $(git -C "$t/rb6.git" cat-file -s "qa-logs:$K1/run-112.log") $(grep -c '^- run 112: failed: the run is completed on 2222222; left empty, asked again by the next rebuild$' <<<"$rec6") $(git -C "$t/rb6.git" show "qa-logs:$K1/run-111.log" | tail -n 1)" "1 0 0 1 log of run 111" "rebuild S1: a run GitHub lists on another commit is never asked for its log: it stays empty, the record says failed with that commit, and the folder's other runs are saved"
ok "$(grep -c 'actions/runs/113/logs' "$R/calls6") $(git -C "$t/rb6.git" cat-file -s "qa-logs:$K1/run-113.log") $(grep -c '^- run 113: failed: the run is in_progress on 1111111; left empty, asked again by the next rebuild$' <<<"$rec6")" "0 0 1" "rebuild S1: a run that is not completed is never asked for its log: it stays empty, and the record says failed with its status"
ok "$(grep -c 'actions/runs/121/logs' "$R/calls6") $(git -C "$t/rb6.git" cat-file -s "qa-logs:$K2/run-121.log") $(git -C "$t/rb6.git" ls-tree --name-only qa-logs pr/12/1212121/ | grep -c '\.rebuild-') $(grep -c "^$K2: failed, GitHub's list of runs on 1212121 is not one page of at most 100 runs$" "$R/out6")" "0 0 0 1" "rebuild S1: a commit with more than 100 runs (total_count 101) fails its folder after one list: no log is asked, the folder stays as it was, and no record is added"
ok "$(grep -c 'actions/runs/114/logs' "$R/calls6") $(grep -vxc 1 "$R/sleeps6") $(git -C "$t/rb6.git" cat-file -s "qa-logs:$K1/run-114.log") $(grep -c '^- run 114: failed: gh: Resource not accessible by integration (HTTP 403); left empty, asked again by the next rebuild$' <<<"$rec6")" "1 0 0 1" "rebuild N1: a 403 that names no rate limit fails its run at once: one request, no wait, no retry, and the record says why"
tip6="$(git -C "$t/rb6.git" rev-parse qa-logs)"
mkdir -p "$t/fs7/review-20261213T000000Z" && echo "x" > "$t/fs7/review-20261213T000000Z/run-131.log"
ok "$(cd "$repo" && QA_LOGS_FILL=pr/13/1313131 QA_LOGS_REMOTE="$t/rb6.git" "$here/save-log.sh" "$t/fs7" pr/13/1313131 "qa-logs: fill" >"$t/out" 2>&1; echo $?) $(git -C "$t/rb6.git" rev-parse qa-logs) $(grep -c 'run-131.log in qa-logs is not an empty run log' "$t/out")" "1 $tip6 1" "fill N1: a run log that is a link, even to an empty file, is never filled: exit 1, nothing pushed"
M1=pr/14/1414141/review-20261214T000000Z M2=pr/15/1515151/review-20261215T000000Z s14="$(printf '14%.0s' {1..20})" s15="$(printf '15%.0s' {1..20})"
mapfile -t seedargs < <(review "$M1" 14 "$s14"; review "$M2" 15 "$s15")
seed "$t/rb7.git" "${seedargs[@]}" "$M1/run-141.log" "" "$M1/run-142.log" "" "$M2/run-151.log" "" "$M2/run-152.log" "" "$M2/run-153.log" ""
runs "$s14" "141 1 2026-12-14T00:00:00Z success" "142 1 2026-12-14T00:00:00Z success"
runs "$s15" "151 1 2026-12-15T00:00:00Z success" "152 1 2026-12-15T00:00:00Z success" "153 1 2026-12-15T00:00:00Z success"
for r in 141 142 151 152; do echo 502 > "$R/api/repos_o_r_actions_runs_${r}_logs.status" && echo "Bad Gateway" > "$R/api/repos_o_r_actions_runs_${r}_logs.msg"; done
zipof 153 "log of run 153\n"
ok "$(rb "$t/rb7.git" --dry-run --all) $(grep -c '^  - run 153: filled' "$t/out") $(grep -c 'three requests in a row failed' "$t/out")" "1 1 0" "rebuild E6: a list of runs that GitHub answers ends a row of failures: two failed logs, a list, then two failed logs do not stop the run"
tok="$(fake_token)" tip7="$(git -C "$t/rb7.git" rev-parse qa-logs)"
rm "$R/api/repos_o_r_actions_runs_151_logs.status" && zipof 151 "deploy with $tok\n" && echo "quoting $tok" > "$R/api/repos_o_r_actions_runs_152_logs.msg"
ok "$(rb "$t/rb7.git" "$M2") $(git -C "$t/rb7.git" rev-parse qa-logs) $(grep -c 'saving again without the logs the scan flagged' "$t/out") $(grep -c '^  not saved (save-log.sh exit 3); every run of this folder is asked again by the next rebuild$' "$t/out")" "1 $tip7 0 1" "rebuild E3: when the scan flags the record beside a run log, no log is withheld and no second save is tried: nothing is saved, and every run is asked again"
# qa-log.mjs: the last QA review is 6; text from GitHub is hostile.
evil='evil | name ](https://evil.example) [l](https://evil.example)'
jq -n --arg t "$evil" --arg sha "$sha" '[{number:7, title:$t, state:"open", merged_at:null, head:{sha:$sha}}]' > "${A}_pulls"
jq -n --arg d "$evil" '[{context:"qa-review", state:"success", description:$d, creator:{login:"o"}, updated_at:"2026-11-29T07:00:00Z"}]' > "${A}_commits_${sha}_statuses"
jq -n --arg n "$evil" '{workflow_runs:[{id:9, name:$n, conclusion:"success"}]}' > "${A}_actions_runs"
echo '{"commit":{"sha":"feedbeef"}}' > "${A}_branches_qa-logs"
ok "$(stub node "$here/qa-log.mjs" --from 1)" 0 "qa-log.mjs builds the table through the stub"
r7="$(grep '^| \[#7\]' "$t/out")"
ok "$(awk -F'(^|[^\\\\])[|]' '{print NF}' <<<"$r7")" 10 "SF3 N8 the row has 8 cells, whatever the title, run name and status say"
sed 's/`[^`]*`//g' <<<"$r7" | grep -q 'evil'; ok $? 1 "SF3 no text from GitHub is outside a code span (no forged link)"
ok "$(awk -F' [|] ' '{print $3}' <<<"$r7")" '`pass`' "SF3 SF4 the verdict is the exact last line of QA review 6, not the stranger's later fail"
# SF5 (and N10): every workflow that runs on pull requests or on a schedule is archived.
names="$(awk '/^ *workflows:/ {on = 1} on {print} on && /]/ {exit}' "$repo/.github/workflows/test-logs.yml" | sed 's/^ *workflows://' | tr -d ' []' | tr ',' '\n' | grep -v '^$')"
missing=""
for w in "$repo"/.github/workflows/*.yml; do
  grep -qE '^  (pull_request|pull_request_review|schedule):' "$w" || continue
  n="$(sed -n 's/^name: *//p' "$w" | head -1)"
  grep -qx -- "$n" <<<"$names" || missing="$missing $n"
done
ok "${missing:-none}" none "N10 every workflow run on pull requests or a schedule is in test-logs.yml"
# The unit tests of qa-log.mjs.
node "$here/qa-log.test.mjs" > "$t/unit" 2>&1; ran $? "qa-log.mjs unit tests ($(tail -1 "$t/unit"))" "$t/unit"
node "$here/review-verdict.test.mjs" > "$t/rvunit" 2>&1; ran $? "review-verdict.mjs unit tests ($(tail -1 "$t/rvunit"))" "$t/rvunit"
grep -qx '    if: github.event.review.user.login == github.repository_owner' "$repo/.github/workflows/review-verdict.yml"; ok $? 0 "review-verdict runs only on a review from the owner's account (anyone can review a public repository)"
grep -qx '  pull_request_review:' "$repo/.github/workflows/review-verdict.yml"; ok $? 0 "review-verdict runs on pull_request_review, never pull_request_target"
ok "$(awk '/^permissions:$/ {on = 1} on && !NF {exit} on {print}' "$repo/.github/workflows/review-verdict.yml" | tr '\n' ' ')" "permissions:   contents: read   pull-requests: read " "review-verdict reads contents and pull requests, and writes nothing"
grep -qF -- '--review "$REVIEW_ID"' "$repo/.github/workflows/review-verdict.yml"; ok $? 0 "review-verdict passes the review that started the run"
rv="$t/rv"; rvhead=2fa81ea8779fc03f4fcf0c2308631d7063dddacb
mkdir -p "$rv/repo/scripts"
awk '/^        run: \|$/ {on = 1; next} on && /^          / {print substr($0, 11); next} on {exit}' "$repo/.github/workflows/review-verdict.yml" > "$rv/run.sh"
git -C "$rv/repo" init -q && echo old > "$rv/repo/README" && git -C "$rv/repo" add -A && git -C "$rv/repo" commit -qm old
rvold="$(git -C "$rv/repo" rev-parse HEAD)"
cp -r "$here" "$rv/repo/scripts/qa" && git -C "$rv/repo" add -A && git -C "$rv/repo" commit -qm validator
rvbase="$(git -C "$rv/repo" rev-parse HEAD)"
printf 'console.log("review-verdict: ok, the head copy judged");\n' > "$rv/repo/scripts/qa/review-verdict.mjs"
git -C "$rv/repo" commit -qam "head: a validator that passes everything"
rvreviews() {
  node -e '
const [file, head, ...ids] = process.argv.slice(1);
const item = (result) => ({ result, reason: "shown in the log" });
const bodies = (sha) => {
  const qa = `Independent QA review by a Claude agent working for Kane, of commit ${sha}, run in a stub.`;
  const record = { verdict: "pass", commit: sha, findings: [], checklist: { scope: item("pass"), tests_added: item("pass"), failing_first: item("pass"), no_comments: item("pass"), no_secrets: item("pass"), live_scenario: item("n/a") } };
  return {
    bad: `${qa}\n\nVerdict: pass\n`,
    good: `${qa}\n\n\`\`\`json\n${JSON.stringify(record)}\n\`\`\`\n\nVerdict: pass\n`,
    reply: "thanks, fixed in the next commit",
    rereview: `${qa.replace("QA review", "QA re-review")}\n\n\`\`\`json\n${JSON.stringify(record)}\n\`\`\`\n\nVerdict: pass\n`,
  };
};
require("node:fs").writeFileSync(file, JSON.stringify(ids.map((spec, i) => {
  const [id, kind, sha = head] = spec.split(":");
  return { id: Number(id), user: { login: "o" }, commit_id: sha, submitted_at: `2026-12-05T08:00:0${i}Z`, body: bodies(sha)[kind] };
})));
' "${A}_pulls_9_reviews" "$rvhead" "$@"
}
rvrun() { (cd "$rv/repo" && PATH="$t/bin:$PATH" STUB="$t/stub" GITHUB_REPOSITORY=o/r RUNNER_TEMP="$rv/runner-$1" PR=9 HEAD_SHA="$rvhead" BASE_SHA="$2" REVIEW_ID="$3" bash --noprofile --norc -e "$rv/run.sh" >"$t/out" 2>&1); echo $?; }
rvreviews 91:bad
ok "$(rvrun new "$rvbase" 91)" 1 "review-verdict's own command, with the base commit's validator, fails a QA review with no record"
grep -q 'has no validator' "$t/out"; ok $? 1 "review-verdict finds the validator in the base commit (it does not say the base has none)"
grep -q 'the head copy judged' "$t/out"; ok $? 1 "review-verdict judges with the base commit's validator, not the head's"
grep -qx 'review-verdict: review 91: no verdict record: a QA review carries one fenced json block just before its verdict line' "$t/out"; ok $? 0 "review-verdict names the review and the missing record"
rvreviews 91:bad 92:reply
ok "$(rvrun b1a "$rvbase" 92)" 1 "B1 a reply after a QA review with a bad record still fails the run"
grep -qx 'review-verdict: review 91: no verdict record: a QA review carries one fenced json block just before its verdict line' "$t/out"; ok $? 0 "B1 and prints the QA review's problem"
rvreviews 91:good 92:reply
ok "$(rvrun b1b "$rvbase" 92)" 0 "B1 a reply after a valid QA review passes"
grep -qx 'review-verdict: review 91: ok, `pass` at `2fa81ea` with 0 findings' "$t/out"; ok $? 0 "B1 and prints the QA review's ok line"
rvreviews 92:reply
ok "$(rvrun b1c "$rvbase" 92)" 0 "B1 a reply on a head with no QA review passes"
grep -qx 'review-verdict: review 92 is not a QA review, and head 2fa81ea of #9 has no QA review, so there is nothing to judge' "$t/out"; ok $? 0 "B1 and says there is nothing to judge"
rvreviews 91:good 93:rereview
ok "$(rvrun b1d "$rvbase" 93)" 1 "B1 an owner review opening Independent QA re-review fails"
grep -qx 'review-verdict: review 93: the first line does not open with "Independent QA review", so the QA log does not count this review' "$t/out"; ok $? 0 "B1 and names the words it must open with"
rvstale=1111111111111111111111111111111111111111
rvreviews "94:good:$rvstale"
ok "$(rvrun stalegood "$rvbase" 94)" 0 "a QA review on a commit that is no longer the head is judged on its own commit and passes"
grep -qx "review-verdict: review 94, on 1111111, not head ${rvhead:0:7}: ok, \`pass\` at \`1111111\` with 0 findings" "$t/out"; ok $? 0 "and its ok line names both commits"
rvreviews "95:bad:$rvstale"
ok "$(rvrun stalebad "$rvbase" 95)" 1 "a QA review on an older commit with a bad record fails"
grep -qx 'review-verdict: review 95, on 1111111, not head '"${rvhead:0:7}"': no verdict record: a QA review carries one fenced json block just before its verdict line' "$t/out"; ok $? 0 "and prints its problem"
ok "$(rvrun gone 0123456789abcdef0123456789abcdef01234567 91)" 1 "N1 a base commit missing from the clone fails the run"
grep -qx 'review-verdict: the base commit 0123456789abcdef0123456789abcdef01234567 is not in this clone, so no review can be judged' "$t/out"; ok $? 0 "N1 and says the base commit is missing, not that it has no validator"
rvreviews 91:bad
ok "$(rvrun old "$rvold" 91)" 0 "review-verdict passes, judging no review, when the base commit has no validator"
grep -q "the base commit $rvold has no validator" "$t/out"; ok $? 0 "review-verdict says the base commit has no validator"
node "$here/eval-results.test.mjs" > "$t/evalunit" 2>&1; ran $? "eval-results.mjs unit tests ($(tail -1 "$t/evalunit"))" "$t/evalunit"
node "$here/eval-trend.test.mjs" > "$t/trendunit" 2>&1; ran $? "eval-trend.mjs unit tests ($(tail -1 "$t/trendunit"))" "$t/trendunit"
node "$repo/evals/review/run-case.test.mjs" > "$t/runcaseunit" 2>&1; ran $? "run-case.sh tests with a stub session ($(tail -1 "$t/runcaseunit"))" "$t/runcaseunit"
NT="$(cat "$here/not-text-exit")"
ok "$NT" 65 "the not-text exit is 65 (EX_DATAERR), which Node never uses for its own exits"
valid_case() {
  name="$1"; hex="$2"; expected="$3"; file="$t/utf8-$name"
  printf '%s' "$hex" | xxd -r -p > "$file"
  "$here/is-text.sh" "$file" >/dev/null 2>&1; rc=$?
  ok "$rc" "$expected" "UTF-8 $name"
}
valid_case f4-out-of-range f4908080 "$NT"
valid_case f5-lead f5808080 "$NT"
valid_case overlong c080 "$NT"
valid_case three-byte-overlong e08080 "$NT"
valid_case lone-surrogate eda080 "$NT"
valid_case cesu8-pair eda0bdedb880 "$NT"
valid_case truncated e282 "$NT"
valid_case stray-continuation 80 "$NT"
valid_case empty '' 0
valid_case bom-only efbbbf 0
valid_case v10-f0-overlong f08fbfbf "$NT"
valid_case v11-fourth-byte f09f9840 "$NT"
utf8_mutant() {
  name="$1"; old="$2"; new="$3"; fixture="$4"; expected="$5"
  mkdir -p "$t/mut-$name" && cp "$here/not-text-exit" "$t/mut-$name/"
  mutant="$t/mut-$name/valid-utf8.mjs"
  python3 - "$here/valid-utf8.mjs" "$mutant" "$old" "$new" <<'PY'
import sys
src, dst, old, new = sys.argv[1:]
s = open(src).read()
if s.count(old) != 1:
    raise SystemExit(2)
open(dst, 'w').write(s.replace(old, new))
PY
  [ -f "$mutant" ] || { ok missing present "UTF-8 mutant $name applies to valid-utf8.mjs"; return; }
  node "$mutant" "$fixture" >/dev/null 2>&1; rc=$?
  ok "$rc" "$expected" "UTF-8 mutant $name is caught by its fixture"
}
utf8_mutant not-fatal "fatal: true" "fatal: false" "$t/utf8-f4-out-of-range" 0
utf8_mutant no-final-flush "  decoder.decode();" "" "$t/utf8-truncated" 0
cp /dev/null "$t/utf8-unreadable" && chmod 000 "$t/utf8-unreadable"
node "$here/valid-utf8.mjs" "$t/utf8-unreadable" >/dev/null 2>&1; ok $? 2 "an unreadable file cannot be checked (exit 2), not 'not text'"
utf8_mutant open-error-as-not-text "} catch {
  process.exit(2);
}" "} catch {
  process.exit(NOT_TEXT);
}" "$t/utf8-unreadable" "$NT"
mkdir -p "$t/nonode"
for f in /usr/bin/*; do [ "$(basename "$f")" = node ] || ln -s "$f" "$t/nonode/$(basename "$f")"; done
ln -sf "$(command -v gitleaks)" "$t/nonode/gitleaks"
NONODE="$t/nonode"
PATH="$NONODE" "$here/is-text.sh" "$t/utf8-bom-only" >/dev/null 2>&1; ok $? 2 "SF-1 without node, is-text.sh cannot check (exit 2), never 'not text'"
mkdir -p "$t/nn" && echo "hello" > "$t/nn/a.txt"
ok "$(cd "$repo" && PATH="$NONODE" "$here/save-log.sh" "$t/nn" "pr/1/abcdef0/review-20261129T000020Z" >"$t/nonode.out" 2>&1; echo $?)" 1 "SF-1 without node, save-log.sh exits 1"
grep -q 'node is not installed' "$t/nonode.out"; ok $? 0 "SF-1 and says node is not installed"
git -C "$t/remote.git" cat-file -e "qa-logs:pr/1/abcdef0/review-20261129T000020Z" 2>/dev/null; ok $? 128 "SF-1 and nothing is saved"
mkdir -p "$t/kn/in" "$t/kn/out" && echo '<testsuites/>' > "$t/kn/in/junit.xml"
PATH="$NONODE" "$here/keep-reports.sh" "$t/kn/in" "$t/kn/out" >"$t/kn.out" 2>&1; ok $? 1 "SF-1 without node, keep-reports.sh exits 1"
grep -q 'node is not installed' "$t/kn.out"; ok $? 0 "SF-1 and says node is not installed"
ok "$(find "$t/kn/out" -type f -newer "$t/kn/in/junit.xml" ! -name dropped.txt | wc -l | tr -d ' ')" 0 "SF-1 and keeps nothing"
mkdir -p "$t/badnode" && printf '#!/bin/sh\nexit 3\n' > "$t/badnode/node" && chmod +x "$t/badnode/node"
"$here/is-text.sh" "$t/utf8-bom-only" >/dev/null 2>&1; ok $? 0 "with a working node, BOM-only text is text"
PATH="$t/badnode:$PATH" "$here/is-text.sh" "$t/utf8-bom-only" >/dev/null 2>&1; ok $? 2 "SF-1 a failing validator is 'cannot check' (exit 2)"
ok "$(cd "$repo" && PATH="$t/badnode:$PATH" "$here/save-log.sh" "$t/nn" "pr/1/abcdef0/review-20261129T000021Z" >"$t/badnode.out" 2>&1; echo $?)" 1 "SF-1 a failing validator stops save-log.sh (exit 1)"
git -C "$t/remote.git" cat-file -e "qa-logs:pr/1/abcdef0/review-20261129T000021Z" 2>/dev/null; ok $? 128 "SF-1 and nothing is saved"
PATH="$t/badnode:$PATH" "$here/keep-reports.sh" "$t/kn/in" "$t/kn/out" >/dev/null 2>&1; ok $? 1 "SF-1 a failing validator stops keep-reports.sh (exit 1)"
broken_qa() {
  rm -rf "$t/qa-$1" && cp -R "$here" "$t/qa-$1"
  case "$1" in
    nomodule) rm -f "$t/qa-$1/valid-utf8.mjs" ;;
    exit1) printf 'process.exit(1);\n' > "$t/qa-$1/valid-utf8.mjs" ;;
    exit2) printf 'process.exit(2);\n' > "$t/qa-$1/valid-utf8.mjs" ;;
    exit10) printf 'process.exit(10);\n' > "$t/qa-$1/valid-utf8.mjs" ;;
  esac
  echo "$t/qa-$1"
}
mkdir -p "$t/inv" && echo "a text file" > "$t/inv/ok.txt" && printf 'caf\351\n' > "$t/inv/latin1.txt"
mkdir -p "$t/kv/in" && echo '<testsuites/>' > "$t/kv/in/junit.xml" && printf 'caf\351\n' > "$t/kv/in/bad.xml"
n=30
for mode in nomodule exit1 exit2 exit10; do
  q="$(broken_qa "$mode")"
  "$q/is-text.sh" "$t/inv/ok.txt" >/dev/null 2>&1; ok $? 2 "SF $mode: is-text.sh cannot check (exit 2), never 'not text'"
  n=$((n + 1)); d="pr/1/abcdef0/review-20261202T0000${n}Z"
  ok "$(cd "$repo" && "$q/save-log.sh" "$t/inv" "$d" >"$t/$mode.out" 2>&1; echo $?)" 1 "SF $mode: save-log.sh stops (exit 1)"
  git -C "$t/remote.git" cat-file -e "qa-logs:$d" 2>/dev/null; ok $? 128 "SF $mode: and saves nothing, not even not-kept.txt"
  rm -rf "$t/kv/out" && mkdir -p "$t/kv/out"
  "$q/keep-reports.sh" "$t/kv/in" "$t/kv/out" >/dev/null 2>&1; ok $? 1 "SF $mode: keep-reports.sh stops (exit 1)"
  ok "$(find "$t/kv/out/reports" -type f 2>/dev/null | wc -l | tr -d ' ')" 0 "SF $mode: and keeps no report"
done
d="pr/1/abcdef0/review-20261202T000040Z"
ok "$(save "$t/inv" "$d")" 0 "SF a real invalid file is left out and the run exits 0"
ok "$(git -C "$t/remote.git" show "qa-logs:$d/not-kept.txt" | grep -c 'not text (not valid UTF-8): latin1.txt')" 1 "SF and it is recorded in not-kept.txt"
ok "$(git -C "$t/remote.git" show "qa-logs:$d/ok.txt")" "a text file" "SF and the text beside it is kept"
rm -rf "$t/kv/out" && mkdir -p "$t/kv/out" && "$here/keep-reports.sh" "$t/kv/in" "$t/kv/out" >/dev/null 2>&1; ok $? 0 "SF keep-reports.sh with a real invalid report exits 0"
grep -q '^not text (not valid UTF-8), kept as a CI artifact only: bad.xml ' "$t/kv/out/dropped.txt"; ok $? 0 "SF and records it in dropped.txt"
bad=0; found=0
while read -r obj; do
  git -C "$t/remote.git" cat-file blob "$obj" > "$t/blob"
  "$here/is-text.sh" "$t/blob" > /dev/null || bad=$((bad + 1))
  if grep -qF -f "$t/tokens" "$t/blob"; then found=$((found + 1)); fi
done < <(git -C "$t/remote.git" rev-list --objects --all | cut -d' ' -f1 |
  git -C "$t/remote.git" cat-file --batch-check='%(objecttype) %(objectname)' | sed -n 's/^blob //p')
ok "$bad" 0 "SF-A every file ever pushed to the remote is text"
ok "$found" 0 "SF-A no fake token made by this test is in any of them"
bash "$here/scratch.test.sh" > "$t/scratch" 2>&1; ran $? "scratch.sh self-test ($(tail -1 "$t/scratch"))" "$t/scratch"
ip="100.$((60 + 10)).$((7 * 3)).$((2 * 5))"
first="100.$((60 + 4)).0.0"
last="100.$((120 + 7)).$((250 + 5)).$((250 + 5))"
padded="100.0$((60 + 10)).00$((7 * 3 / 3)).0$((2 * 5))"
below="100.$((60 + 3)).$((250 + 5)).$((250 + 5))"
above="100.$((120 + 8)).0.0"
port="$((4000 + 50))"
host="box-$((6 * 7)).example-tail.$(printf 'ts')$(printf '.net')"
svc="$(printf 'allure-%s-%s' docker service)"
i=0
for sample in "reached at $ip:$port today" "report: http://$host:$port/$svc/projects/x/reports/3/index.html" "see https://example.invalid/$svc/projects" "ssh $host" \
  "first $first here" "last $last here" "padded $padded here" "base http://box:$port/$svc" "ui http://box:$port/$svc-ui/" "no scheme box:$port/$svc/projects/x"; do
  i=$((i + 1)); mkdir -p "$t/tail$i"; printf '%s\n' "$sample" > "$t/tail$i/out.txt"
  gitleaks dir "$t/tail$i" --no-banner --redact -c "$repo/.gitleaks.toml" > "$t/gl" 2>&1; ok $? 1 "Allure B1 .gitleaks.toml refuses tailnet sample $i"
  ok "$(save "$t/tail$i" "pr/43/abcdef0/live-2026120${i:0:1}T0000$(printf %02d "$i")Z")" 3 "Allure B2 save-log.sh refuses tailnet sample $i (gitleaks-logs.toml)"
done
mkdir -p "$t/tailok"; printf 'versions %s, %s, 100.63.1.2, 100.128.0.1, 10.100.64.1 and 2100.64.1.1; allure docs; my.ts.network; upstream https://github.com/owner/%s and github.com/owner/%s\n' "$below" "$above" "$svc" "$svc" > "$t/tailok/out.txt"
gitleaks dir "$t/tailok" --no-banner --redact -c "$repo/.gitleaks.toml" > "$t/gl" 2>&1; ok $? 0 "Allure B1 the addresses just outside the tailnet range, near misses and the upstream project's public path pass .gitleaks.toml"
ok "$(save "$t/tailok" "pr/43/abcdef0/live-20261204T000099Z")" 0 "Allure B2 and save-log.sh keeps them"
printf "import { test } from 'node:test';\ntest('stub case that fails', () => {\n  throw new Error('stub failure line');\n});\ntest('stub case that passes', () => {});\n" > "$t/stub-fail.test.mjs"
node --test "$t/stub-fail.test.mjs" > "$t/stubrun" 2>&1; (ran $? "stub test file" "$t/stubrun") > "$t/stubshown"
ok "$(head -1 "$t/stubshown")" "FAIL stub test file (got 1, want 0)" "a failing test file run through a temp file gets its FAIL line"
grep -q "^     | .*stub case that fails" "$t/stubshown"; ok $? 0 "and its output, which names the failing case"
grep -q "^     | .*stub failure line" "$t/stubshown"; ok $? 0 "and the failing line"
printf "import { test } from 'node:test';\ntest('stub case that passes', () => {});\n" > "$t/stub-pass.test.mjs"
node --test "$t/stub-pass.test.mjs" > "$t/stubrun" 2>&1; (ran $? "stub test file" "$t/stubrun") > "$t/stubshown"
ok "$(cat "$t/stubshown")" "ok   stub test file" "a passing test file prints its one ok line, and nothing else"
{ cat "$t"/tail{1,2,3,4,5,6,7,8,9,10}/out.txt; printf 'sent files\\n%s\n' "http://$ip:$port/$svc/projects/x/reports/3/index.html" "box:$port/$svc/projects/x/reports/4/index.html"; } > "$t/links.txt"
printf "import assert from 'node:assert/strict';\nimport { readFileSync } from 'node:fs';\nimport { test } from 'node:test';\nfor (const [i, line] of readFileSync(process.env.LINKS, 'utf8').trim().split('\\\\n').entries())\n  test('stub link check ' + (i + 1), () => assert.equal(line, line + ' changed'));\n" > "$t/stub-link.test.mjs"
mkdir -p "$t/links-shown"
LINKS="$t/links.txt" node --test "$t/stub-link.test.mjs" > "$t/stubrun" 2>&1; (ran $? "stub link checks" "$t/stubrun") > "$t/links-shown/out.txt"
ok "$(grep -oE 'stub link check [0-9]+ ' "$t/links-shown/out.txt" | sort -u | wc -l | tr -d ' ')" 12 "a failing link check's printed output names each of its 12 failing cases"
ok "$(grep -E "^     \|     expected: '.* changed',$" "$t/links-shown/out.txt" | sort -u | wc -l | tr -d ' ')" 12 "and shows each case's mismatch"
ok "$(grep -c 'held back' "$t/links-shown/out.txt")" 0 "and masks every raw address, host and link in place, so no line is held back"
gitleaks dir "$t/links-shown" --no-banner --redact -c "$repo/scripts/qa/gitleaks-logs.toml" > "$t/gl" 2>&1; ok $? 0 "and holds no tailnet address, tailnet host or report-server link"
ok "$(save "$t/links-shown" "pr/51/abcdef0/review-20261207T000001Z")" 0 "and save-log.sh keeps it"
grep -qE "'report: <report server [0-9]+>/projects/x/reports/3/index.html changed'" "$t/links-shown/out.txt"; ok $? 0 "and a placeholder replaces only the server, so the rest of the line stays"
grep -qE 'sent files\\\\n<report server [0-9]+>/projects/x/reports/3/' "$t/links-shown/out.txt"; ok $? 0 "and an escaped newline before a link is kept"
grep -qE 'sent files\\\\n<report server [0-9]+>/projects/x/reports/4/' "$t/links-shown/out.txt"; ok $? 0 "and before a link with no scheme"
ok "$(grep -oE 'sent files\\\\n<report server [0-9]+>/projects/x/reports/[34]/' "$t/links-shown/out.txt" | sort -u | sed -E 's/.*server ([0-9]+).*/\1/' | sort -u | wc -l | tr -d ' ')" 2 "and two different servers get two different placeholders"
ok "$(tail -n 1 "$t/links-shown/out.txt" | grep -c '^     | $')" 0 "and ends with a whole line, so the next line of the log starts on its own"
ok "$(tail -c 1 "$t/links-shown/out.txt" | wc -l | tr -d ' ')" 1 "and ends with a newline"
node -e '
const [ip, port, svc] = process.argv.slice(1);
const link = `http://box.example:${port}/${svc}/projects/x/reports/5/index.html`;
const fold = (from, to) => link.replace(from, to);
process.stdout.write([
  [...link].map((c) => "%" + c.charCodeAt(0).toString(16).padStart(2, "0")).join(""),
  Buffer.from(link).toString("base64"),
  Buffer.from(link).toString("hex"),
  [...link].map((c) => "\\u" + c.charCodeAt(0).toString(16).padStart(4, "0")).join(""),
  `after a space%20${ip} here`,
  fold("-service", "-ſervice"),
  fold("docker", "docKer"),
].join("\n") + "\n");
' "$ip" "$port" "$svc" > "$t/encoded.txt"
mkdir -p "$t/encoded-shown"
LINKS="$t/encoded.txt" node --test "$t/stub-link.test.mjs" > "$t/stubrun" 2>&1; (ran $? "stub encoded link checks" "$t/stubrun") > "$t/encoded-shown/out.txt"
ok "$(grep -oE 'stub link check [0-9]+ ' "$t/encoded-shown/out.txt" | sort -u | wc -l | tr -d ' ')" 7 "a failing check on encoded and case-folded links still names each of its 7 cases"
ok "$(grep -oE 'held back by the log guard: [a-z, -]+' "$t/encoded-shown/out.txt" | sort -u | tr '\n' ' ')" "held back by the log guard: allure-report-url held back by the log guard: tailnet-address " "and holds back each line the guard refuses, naming the rule"
gitleaks dir "$t/encoded-shown" --no-banner --redact -c "$repo/scripts/qa/gitleaks-logs.toml" > "$t/gl" 2>&1; ok $? 0 "and what it prints passes the log guard"
ok "$(save "$t/encoded-shown" "pr/51/abcdef0/review-20261207T000002Z")" 0 "and save-log.sh keeps it"
printf 'before the link\n%s\n' "$(printf '%s' "http://box.example:$port/$svc/projects/x" | base64 | tr -d "\n")" > "$t/label-run"
mkdir -p "$t/label-shown"; (ran 0 "a label with the run's last line ($(tail -1 "$t/label-run"))" "$t/label-run") > "$t/label-shown/out.txt"
ok "$(cat "$t/label-shown/out.txt")" "ok <line held back by the log guard: allure-report-url>" "a label holding the run's last line goes through the guard too"
printf 'a line with a NUL \000 byte\n' > "$t/nul-run"
mkdir -p "$t/nul-shown"; (ran 1 "stub NUL" "$t/nul-run") > "$t/nul-shown/out.txt"
ok "$(tr -d '\000' < "$t/nul-shown/out.txt" | cmp -s - "$t/nul-shown/out.txt"; echo $?)" 0 "a NUL byte in the output is not printed"
grep -qF '     | a line with a NUL <NUL> byte' "$t/nul-shown/out.txt"; ok $? 0 "and shows as <NUL>"
ok "$(save "$t/nul-shown" "pr/51/abcdef0/review-20261207T000003Z")" 0 "and save-log.sh keeps the printed output as text"
mkdir -p "$t/badgl"; printf 'marker line the guard never cleared\n' > "$t/badgl-run"
for code in 2 1; do
  printf '#!/bin/sh\nexit %s\n' "$code" > "$t/badgl/gitleaks"; chmod 700 "$t/badgl/gitleaks"
  (PATH="$t/badgl:$PATH"; ran 1 "stub guard down" "$t/badgl-run") > "$t/badgl-shown"
  ok "$(cat "$t/badgl-shown")" "FAIL <held back: the log guard could not clear this output (gitleaks exit $code, round 1)>" "when gitleaks exits $code without a report, ran prints neither the label nor the output"
  (PATH="$t/badgl:$PATH"; pass=0; fail=0; ran 0 "stub guard down" "$t/badgl-run"; echo "pass=$pass fail=$fail") > "$t/badgl-shown"
  ok "$(tr '\n' '/' < "$t/badgl-shown")" "FAIL <held back: the log guard could not clear this output (gitleaks exit $code, round 1)>/pass=0 fail=1/" "and on a passing run it prints FAIL and counts a failure, when gitleaks exits $code"
done
(ran 0 "x" "$t/missing-run"; ran 1 "stub empty" /dev/null; printf 'a\r\nb\rc\n' > "$t/cr-run"; ran 1 "stub CR" "$t/cr-run") > "$t/edges-shown"
ok "$(tr '\r' '~' < "$t/edges-shown" | tr '\n' '/')" "ok   x/FAIL stub empty (got 1, want 0)/     | (no output)/FAIL stub CR (got 1, want 0)/     | a/     | b<CR>c/" "an empty output prints that it is empty, and a CR gets no second prefix"
v6="$(printf 'fd%s:%s:%s:%s:%s::%s' 7a 115c a1e0 "ab$((6 * 2))" "$((4800 + 43))" "$((2 * 5))")"
mkdir -p "$t/v6"; printf 'peer [%s]:%s up\n' "$v6" "$port" > "$t/v6/out.txt"
ok "$(save "$t/v6" "pr/51/abcdef0/review-20261207T000004Z")" 3 "save-log.sh refuses a tailnet-range IPv6 address"
mkdir -p "$t/v6ok"; printf 'doc %s, %s, near %s\n' "2001:db8::1" "64:ff9b::198" "fd7a:115c:a1e1::$((2 * 5))" > "$t/v6ok/out.txt"
ok "$(save "$t/v6ok" "pr/51/abcdef0/review-20261207T000005Z")" 0 "and keeps documentation, NAT64 and near-miss IPv6 addresses"
mkdir -p "$t/v6-shown"; (ran 1 "stub v6" "$t/v6/out.txt") > "$t/v6-shown/out.txt"
ok "$(sed -n 2p "$t/v6-shown/out.txt")" "     | peer [<tailnet address 1>]:$port up" "and ran masks it in place"
ok "$(save "$t/v6-shown" "pr/51/abcdef0/review-20261207T000006Z")" 0 "and save-log.sh keeps what ran prints"
v6z="$(printf 'fd%s:%s:%s:%s:%s:%s:%s::' 7a 115c a1e0 1 2 3 "$((2 * 2))")"
v6x="${v6z%::}:0"
n6=0
for form in "$v6z" "$v6x"; do
  n6=$((n6 + 1))
  rm -rf "$t/v6f"; mkdir -p "$t/v6f"; printf 'peer %s up\n' "$form" > "$t/v6f/out.txt"
  ok "$(save "$t/v6f" "pr/51/abcdef0/review-20261207T00002${n6}Z")" 3 "save-log.sh refuses tailnet IPv6 form $n6 of 2 (ending in ::, then its expanded twin)"
  (ran 1 "stub v6 form" "$t/v6f/out.txt") > "$t/v6f-shown"
  ok "$(sed -n 2p "$t/v6f-shown")" "     | peer <tailnet address 1> up" "and ran masks that form whole"
done
v6full="$(printf 'fd%s:%s:%s:%s:%s:%s:%s:%s' 7a 115c a1e0 ab12 4843 cd96 6200 a)"
n6=0
for form in "$v6" "$v6full" "$v6z"; do
  n6=$((n6 + 1))
  rm -rf "$t/v6n"; mkdir -p "$t/v6n"; printf 'Error: connect ECONNREFUSED %s:%s\n' "$form" "$((40000 + n6))" > "$t/v6n/out.txt"
  ok "$(save "$t/v6n" "pr/51/abcdef0/review-20261207T00003${n6}Z")" 3 "save-log.sh refuses Node's refused-connection line for tailnet IPv6 form $n6 of 3 (compressed, full, ending in ::) with a five-digit port"
  rm -rf "$t/v6n-shown"; mkdir -p "$t/v6n-shown"; (ran 1 "stub v6 node" "$t/v6n/out.txt") > "$t/v6n-shown/out.txt"
  ok "$(sed -n 2p "$t/v6n-shown/out.txt")" "     | Error: connect ECONNREFUSED <tailnet address 1>" "and ran masks the address with its port"
  ok "$(save "$t/v6n-shown" "pr/51/abcdef0/review-20261207T00004${n6}Z")" 0 "and save-log.sh keeps what ran prints"
done
rm -rf "$t/v6p"; mkdir -p "$t/v6p"; printf 'Error: connect ECONNREFUSED %s:%s\n' "$v6full" "$port" > "$t/v6p/out.txt"
ok "$(save "$t/v6p" "pr/51/abcdef0/review-20261207T000051Z")" 3 "save-log.sh refuses a full tailnet IPv6 address followed by a four-digit port"
rm -rf "$t/v6p-shown"; mkdir -p "$t/v6p-shown"; (ran 1 "stub v6 short port" "$t/v6p/out.txt") > "$t/v6p-shown/out.txt"
ok "$(sed -n 2p "$t/v6p-shown/out.txt")" "     | Error: connect ECONNREFUSED <tailnet address 1>" "and ran masks the full address with its port"
v6groups=(fd7a 115c a1e0 ab12 c4d3 e9f0 b7a6 d1e2 fa9b ce07)
rm -rf "$t/v6s"; mkdir -p "$t/v6s"; printf 'peer %s:%s:%s:%s:%s:%s:%s:%s\nretry %s:%s:%s:%s::%s\n' "${v6groups[@]:0:8}" "${v6groups[@]:0:3}" "${v6groups[@]:8:2}" > "$t/v6s/out.txt"
ok "$(save "$t/v6s" "pr/51/abcdef0/review-20261207T000052Z") $(grep -ciE "$(IFS='|'; echo "${v6groups[*]}")" "$t/out")" "3 0" "save-log.sh refuses a full and a compressed tailnet IPv6 address, and its printout holds no group of either"
node -e '
const [a, b, c] = ["7a", "115c", "a1e0"];
const pre = `fd${a}:${b}:${c}`;
const addr = { full: `${pre}:ab12:4843:cd96:6200:a`, compressed: `${pre}:ab12:4843::10`, "ending in ::": `${pre}:1:2:3:4::`, "seven-group": `${pre}:ab12:4843:cd96:6200` };
const rows = [];
for (const [kind, x] of Object.entries(addr))
  for (const [how, f] of [
    ["alone", x],
    ["then : and text", `${x}: timed out`],
    ["then : at the end of the line", `${x}:`],
    ["then a five-digit port", `${x}:40001`],
    ["then a four-digit port", `${x}:4050`],
    ["then a two-digit port", `${x}:42`],
    ["then a one-digit port", `${x}:7`],
    ["then a /64 length", `${x}/64`],
    ["then a port, then : and text", `${x}:40001: refused`],
    ["then six digits", `${x}:123456`],
    ["then a hex word", `${x}:beef`],
    ["in brackets with a port", `[${x}]:4050`],
    ["in upper case", x.toUpperCase()],
    ["with a zone id", `${x}%eth0`],
  ])
    rows.push(["refuse", `${kind} address ${how}`, `peer ${f}`]);
for (const [how, f] of [
  ["the prefix inside a longer hex string", `0${addr.full}`],
  ["the prefix after a colon, inside another address", `2001:db8:${addr.compressed}`],
  ["a hash holding the prefix digits", `fd${a}${b}${c}ab124843cd966200`],
  ["a MAC-like string", "fd:7a:11:5c:a1:e0"],
  ["another unique-local range", `fd${a}:${b}:a1e1::10`],
  ["the bare prefix with no group after it", `${pre} is the range`],
])
  rows.push(["keep", how, `peer ${f}`]);
process.stdout.write(rows.map((r) => r.join("\t")).join("\n") + "\n");
' > "$t/v6-forms.tsv"
rm -rf "$t/v6-scan"; mkdir -p "$t/v6-scan"
cut -f3 "$t/v6-forms.tsv" > "$t/v6-lines"
n6=0; while IFS= read -r line; do n6=$((n6 + 1)); mkdir -p "$t/v6-scan/$n6"; printf '%s\n' "$line" > "$t/v6-scan/$n6/out.txt"; done < "$t/v6-lines"
gitleaks dir "$t/v6-scan" "${guard_flags[@]}" --report-format json --report-path "$t/v6-scan.json" > /dev/null 2>&1
(ran 1 "stub v6 forms" "$t/v6-lines") > "$t/v6-forms-shown"
node -e '
const fs = require("node:fs");
const [tsv, report, shown, root] = process.argv.slice(1);
const rows = fs.readFileSync(tsv, "utf8").trim().split("\n").map((l) => l.split("\t"));
const refused = new Set(JSON.parse(fs.readFileSync(report, "utf8")).map((f) => Number(f.File.slice(root.length + 1).split("/")[0])));
const printed = fs.readFileSync(shown, "utf8").split("\n").slice(1, rows.length + 1).map((l) => l.replace(/^     \| /, ""));
const out = { rule: [], mask: [], together: [], whole: [] };
const placeholder = "<tailnet address>";
rows.forEach(([want, what, line], i) => {
  const byRule = refused.has(i + 1);
  const byMask = /<tailnet address [0-9]+>/.test(printed[i]) && !/fd7a:115c:a1e0/i.test(printed[i]);
  if (byRule !== (want === "refuse")) out.rule.push(what);
  if (byMask !== (want === "refuse")) out.mask.push(what);
  if (byRule !== byMask) out.together.push(what);
  if (want === "refuse" && printed[i].replace(/<tailnet address [0-9]+>/g, placeholder) !== line.replace(/fd7a:115c:a1e0[0-9a-f:]*/i, placeholder)) out.whole.push(what);
});
for (const k of ["rule", "mask", "together", "whole"]) fs.writeFileSync(`${shown}.${k}`, out[k].join("; ") || "none");
' "$t/v6-forms.tsv" "$t/v6-scan.json" "$t/v6-forms-shown" "$t/v6-scan"
ok "$(cat "$t/v6-forms-shown.rule")" none "the IPv6 rule refuses every tailnet form (full, compressed, ending in ::; alone, then : and text, : at the end, a port, a port then text, six digits, a hex word, brackets, upper case, a zone id) and none of the near misses"
ok "$(cat "$t/v6-forms-shown.mask")" none "and ran masks exactly the same forms, leaving no tailnet prefix in what it prints"
ok "$(cat "$t/v6-forms-shown.together")" none "and the rule and the mask agree on every form"
ok "$(cat "$t/v6-forms-shown.whole")" none "and ran prints each refused form as its line with the whole run (the prefix and every hex digit and colon after it) replaced by one placeholder"
printf 'connect to %s: timed out\nretry %s: timed out\n' "$v6full" "$v6full" > "$t/v6-e2e-run"
rm -rf "$t/v6-e2e"; mkdir -p "$t/v6-e2e"; (ran 1 "stub v6 colon text" "$t/v6-e2e-run") > "$t/v6-e2e/out.txt"
ok "$(grep -ci 'fd7a:115c:a1e0' "$t/v6-e2e/out.txt") $(save "$t/v6-e2e" "pr/51/abcdef0/review-20261207T000061Z")" "0 0" "a failing output with two full addresses followed by : and text prints no tailnet prefix, and save-log.sh keeps it"
hosts="$(for i in 1 2 3 2; do printf 'h%s.example:%s/%s\n' "$i" "$port" "$svc"; done)"
printf '%s\n' "$hosts" > "$t/num-run"
(ran 1 "stub numbering" "$t/num-run") > "$t/num-shown"
ok "$(sed -n '2,5p' "$t/num-shown" | tr '\n' '/')" "     | <report server 1>/     | <report server 2>/     | <report server 3>/     | <report server 2>/" "distinct report servers are numbered 1, 2, 3 in order, and a repeated one keeps its number"
mkdir -p "$t/nogl"; for tool in node mktemp cat rm timeout; do ln -sf "$(command -v "$tool")" "$t/nogl/$tool"; done
printf 'any output\n' > "$t/guard-run"
ok "$(PATH="$t/nogl"; ran 0 "stub" "$t/guard-run")" "FAIL <held back: gitleaks is not installed, so the log guard cannot clear this output>" "without gitleaks, ran says it is not installed, and prints nothing else"
mkdir -p "$t/slowgl"; printf '#!/bin/sh\nexec sleep 30\n' > "$t/slowgl/gitleaks"; chmod 700 "$t/slowgl/gitleaks"
ok "$(PATH="$t/slowgl:$PATH"; guard_limit=1; ran 0 "stub" "$t/guard-run")" "FAIL <held back: the log guard could not clear this output (gitleaks did not finish in 1 s)>" "a gitleaks that does not finish is stopped at the limit, and ran says so"
ok "$(base="$t"; t="$base/no-such-dir"; ran 0 "stub" "$base/guard-run"; [ -e "$base/no-such-dir" ] || echo "nothing written")" "FAIL <held back: ran could not make a folder to scan this output in>
nothing written" "when ran cannot make its scan folder, it says so and writes nothing"
ok "$(grep -cxF '    timeout "$guard_limit" gitleaks dir "$d" "${guard_flags[@]}" --report-format json --report-path "$d.json" > /dev/null 2>&1 || code=$?' "$here/qa.test.sh")" 1 "ran's gitleaks call adds only the report format and path to guard_flags"
mkdir -p "$t/stickygl"; printf '#!/bin/sh\nwhile [ $# -gt 0 ]; do [ "$1" = --report-path ] && r="$2"; shift; done\nprintf %%s "[{\\"RuleID\\":\\"stub-rule\\",\\"StartLine\\":1,\\"EndLine\\":1}]" > "$r"\nexit 1\n' > "$t/stickygl/gitleaks"; chmod 700 "$t/stickygl/gitleaks"
ok "$(PATH="$t/stickygl:$PATH"; ran 0 "stub" "$t/guard-run")" "FAIL <held back: the log guard could not clear this output (still flagged after round 4)>" "an output the guard still flags after its last round is held back, and ran says so"
flags_of() {
  node -e '
const [file, start, ...ours] = process.argv.slice(1);
const text = file === "-" ? "" : require("node:fs").readFileSync(file, "utf8").replace(/\\\n\s*/g, " ");
const line = text.split("\n").find((l) => l.includes(start));
if (file !== "-" && !line) process.exit(1);
const words = file === "-" ? ours : line.slice(line.indexOf(start) + start.length).split(/\s+(?:>|\|\|)/)[0].trim().split(/\s+/);
const out = [];
for (let i = 0; i < words.length; i++) {
  if (["--verbose"].includes(words[i])) continue;
  if (["--report-format", "--report-path"].includes(words[i])) { i++; continue; }
  out.push(words[i].replace(/^"\$here\//, "").replace(/^.*\/scripts\/qa\//, "").replace(/"$/, ""));
}
process.stdout.write(out.join(" "));
' "$@"
}
ok "$(flags_of "$here/save-log.sh" 'gitleaks dir .')" "$(flags_of - - "${guard_flags[@]}")" "ran scans with the same gitleaks flags as save-log.sh, apart from the output format"
total="$(grep -cE '(node|bash) [^;]*\.test\.(mjs|sh)"?[^;]*> ?"\$t/[^"]+" 2>&1; ' "$here/qa.test.sh")"
ok "$((total >= 6)) $(grep -E '(node|bash) [^;]*\.test\.(mjs|sh)"?[^;]*> ?"\$t/[^"]+" 2>&1; ' "$here/qa.test.sh" | grep -cvE '2>&1; \(?ran \$\? ')" "1 0" "every node --test or unit file run through a temp file goes through ran"
node --test "$here/allure.test.mjs" > "$t/allure" 2>&1; ran $? "Allure guard and video self-test" "$t/allure"
echo "qa scripts self-test: $pass/$((pass + fail)) passed"
[ "$fail" -eq 0 ]
