
# ---- reviewer's stand-in cases (appended to the suite's preamble) ----
P=<scratch>/probe
say() { echo "---- $*"; }
dump() { sed 's/^/     | /' "$t/out" | grep -v '^     |   url:'; }
calls() { sed 's/^/     calls: /' "$R/calls"; }
listjson() { local s="$1"; shift; printf '%s\n' "$@" | jq -R 'split(" ") | {id: (.[0] | tonumber), run_attempt: (.[1] | tonumber), run_started_at: .[2], status: .[3], conclusion: .[4], head_sha: .[5]}' | jq -s '{total_count: length, workflow_runs: .}' > "$R/api/repos_o_r_actions_runs_head_sha_${s}_per_page_100"; }
rl 4000

say "A: one folder, every answer kind"
K=pr/20/2020202/review-20261210T000000Z sk="2020202$(printf '0%.0s' {1..33})" so="1111111$(printf '0%.0s' {1..33})"
mapfile -t seedargs < <(review "$K" 20 "$sk")
seed "$t/A.git" "${seedargs[@]}" $(for r in 201 202 203 204 205 206 207 208 209 210; do printf '%s %s ' "$K/run-$r.log" '""'; done) "$K/run-211.log" "kept 211\n" "$K/run-abc.log" "" "$K/run-0201.log" ""
# seed with "" literal fix: rewrite the empty ones
w="$t/rbw"; for r in 201 202 203 204 205 206 207 208 209 210 0201 abc; do : > "$w/$K/run-$r.log"; done
git -C "$w" add -A && git -C "$w" -c user.name=qa -c user.email=qa@invalid commit -qm empties && git -C "$w" push -q "$t/A.git" qa-logs
beforeA="$(git -C "$t/A.git" rev-parse qa-logs)"
listjson "$sk" "201 1 2020-01-01T00:00:00Z completed success $sk" "202 1 2020-01-01T00:00:00Z completed success $sk" "203 1 2020-01-01T00:00:00Z completed success $sk" \
  "204 1 2020-01-01T00:00:00Z completed success $sk" "205 3 2020-01-01T00:00:00Z completed failure $sk" "206 1 2020-01-01T00:00:00Z in_progress null $sk" \
  "207 1 2020-01-01T00:00:00Z completed success $so" "208 1 2020-01-01T00:00:00Z completed cancelled $sk" "209 1 2020-01-01T00:00:00Z completed success $sk"
printf 'job 201\n' > "$R/j201" && printf 'sys 201\n' > "$R/s201" && logzip "$R/api/repos_o_r_actions_runs_201_logs" 0_job.txt "$R/j201" job/1_step.txt "$R/s201"
echo 404 > "$R/api/repos_o_r_actions_runs_202_logs.status"; echo "Not Found" > "$R/api/repos_o_r_actions_runs_202_logs.msg"
echo 410 > "$R/api/repos_o_r_actions_runs_203_logs.status"; echo "Gone" > "$R/api/repos_o_r_actions_runs_203_logs.msg"
echo 502 > "$R/api/repos_o_r_actions_runs_204_logs.status"; echo "Bad Gateway" > "$R/api/repos_o_r_actions_runs_204_logs.msg"
zipof 205 "latest attempt of 205\n"
python3 -I -c 'import zipfile,sys
with zipfile.ZipFile(sys.argv[1],"w") as z: z.writestr("job/", "")' "$R/api/repos_o_r_actions_runs_208_logs"
: > "$R/e209" && logzip "$R/api/repos_o_r_actions_runs_209_logs" 0_job.txt "$R/e209"
echo "rc=$(rb "$t/A.git" "$K")"; dump; calls
echo "changed: $(git -C "$t/A.git" diff --name-status "$beforeA" qa-logs | tr '\t' ' ' | paste -sd '|')"
for r in 201 205 209 0201; do echo "run-$r.log: $(git -C "$t/A.git" show "qa-logs:$K/run-$r.log" 2>/dev/null | paste -sd '|')"; done
say "A2: run again"
tipA="$(git -C "$t/A.git" rev-parse qa-logs)"
rm -f "$R/api/repos_o_r_actions_runs_202_logs".*; zipof 202 "log of 202\n"
echo "rc=$(rb "$t/A.git" "$K")"; dump; calls
echo "changed since A: $(git -C "$t/A.git" diff --name-status "$tipA" qa-logs | tr '\t' ' ' | paste -sd '|')"

say "B: 101 runs on the commit"
KB=pr/21/2121212/review-20261211T000000Z sb2="2121212$(printf '0%.0s' {1..33})"
mapfile -t seedargs < <(review "$KB" 21 "$sb2"); seed "$t/B.git" "${seedargs[@]}" "$KB/run-1.log" "x\n"
w="$t/rbw"; : > "$w/$KB/run-1.log"; git -C "$w" add -A && git -C "$w" -c user.name=qa -c user.email=qa@invalid commit -qm e && git -C "$w" push -q "$t/B.git" qa-logs
jq -n --arg s "$sb2" '{total_count: 101, workflow_runs: [range(1;101) | {id: ., run_attempt: 1, run_started_at: "2020-01-01T00:00:00Z", status: "completed", conclusion: "success", head_sha: $s}]}' > "$R/api/repos_o_r_actions_runs_head_sha_${sb2}_per_page_100"
zipof 1 "log 1\n"
echo "rc=$(rb "$t/B.git" "$KB")"; dump; calls

say "C: a 403 that is not a rate limit"
KC=pr/22/2222222/review-20261212T000000Z sc2="2222222$(printf '0%.0s' {1..33})"
mapfile -t seedargs < <(review "$KC" 22 "$sc2"); seed "$t/C.git" "${seedargs[@]}" "$KC/run-221.log" "x\n"
w="$t/rbw"; : > "$w/$KC/run-221.log"; git -C "$w" add -A && git -C "$w" -c user.name=qa -c user.email=qa@invalid commit -qm e && git -C "$w" push -q "$t/C.git" qa-logs
listjson "$sc2" "221 1 2020-01-01T00:00:00Z completed success $sc2"
echo 403 > "$R/api/repos_o_r_actions_runs_221_logs.status"; echo "Resource not accessible by integration" > "$R/api/repos_o_r_actions_runs_221_logs.msg"
echo "rc=$(rb "$t/C.git" "$KC")"; dump; calls; echo "sleeps: $(paste -sd' ' "$R/sleeps")"

say "F: odd folders"
KF1=pr/23/2323232/review-20261213T000000Z KF2=pr/24/2424242/review-20261214T000000Z sf2="2424242$(printf '0%.0s' {1..33})"
seed "$t/F.git" "$KF1/comments.md" "c\n" "$KF2/review.md" "- Reviewed commit: \`$(printf 'f%.0s' {1..40})\`\n" "pr/25/2525252/live-20261215T000000Z/review.md" "r\n"
w="$t/rbw"; : > "$w/$KF1/run-231.log"; : > "$w/$KF2/run-241.log"; : > "$w/pr/25/2525252/live-20261215T000000Z/run-251.log"; mkdir -p "$w/$KF2/run-242.log"; : > "$w/$KF2/run-242.log/x"
git -C "$w" add -A && git -C "$w" -c user.name=qa -c user.email=qa@invalid commit -qm e && git -C "$w" push -q "$t/F.git" qa-logs
echo "rc=$(rb "$t/F.git" --all)"; dump; calls
echo "rc=$(rb "$t/F.git" "pr/25/2525252/live-20261215T000000Z") rc=$(rb "$t/F.git" "$KF1/") rc=$(rb "$t/F.git" "pr/1/../2/aaaaaaa/review-1")"

say "M: an empty run log with mode 100755"
KM=pr/26/2626262/review-20261216T000000Z sm="2626262$(printf '0%.0s' {1..33})"
mapfile -t seedargs < <(review "$KM" 26 "$sm"); seed "$t/M.git" "${seedargs[@]}" "$KM/run-261.log" "x\n"
w="$t/rbw"; : > "$w/$KM/run-261.log"; chmod +x "$w/$KM/run-261.log"; git -C "$w" add -A && git -C "$w" -c user.name=qa -c user.email=qa@invalid commit -qm e && git -C "$w" push -q "$t/M.git" qa-logs
listjson "$sm" "261 1 2020-01-01T00:00:00Z completed success $sm"; zipof 261 "log 261\n"
echo "rc=$(rb "$t/M.git" "$KM")"; git -C "$t/M.git" ls-tree qa-logs "$KM/run-261.log"

hook_kill() { mkdir -p "$1/hooks"; printf '#!/bin/sh\nkill -KILL 0\n' > "$1/hooks/$2"; chmod +x "$1/hooks/$2"; }
rbg() { local remote="$1"; shift; : > "$R/calls"; : > "$R/sleeps"; rm -f "$R"/api/*.n; (cd "$repo" && PATH="$R/bin:$PATH" RB="$R" TMPDIR="$t/rbtmp" GITHUB_REPOSITORY=o/r QA_LOGS_REMOTE="$remote" setsid -w "$here/rebuild-run-logs.sh" "$@" >"$t/out" 2>&1); echo $?; }
KK=pr/27/2727272/review-20261217T000000Z sk7="2727272$(printf '0%.0s' {1..33})"
newK() { mapfile -t seedargs < <(review "$KK" 27 "$sk7"); seed "$1" "${seedargs[@]}" "$KK/run-271.log" "x\n"; w="$t/rbw"; : > "$w/$KK/run-271.log"; : > "$w/$KK/run-272.log"; git -C "$w" add -A && git -C "$w" -c user.name=qa -c user.email=qa@invalid commit -qm e && git -C "$w" push -q "$1" qa-logs; }
listjson "$sk7" "271 1 2020-01-01T00:00:00Z completed success $sk7" "272 1 2020-01-01T00:00:00Z completed success $sk7"; zipof 271 "log 271\n"; zipof 272 "log 272\n"

say "K1: killed between the fetch and the save (in keep_log)"
newK "$t/K1.git"; b="$(git -C "$t/K1.git" rev-parse qa-logs)"
printf '#!/bin/sh\nkill -KILL 0\n' > "$R/bin/iconv"; chmod +x "$R/bin/iconv"
echo "rc=$(rbg "$t/K1.git" "$KK") tip unchanged: $([ "$(git -C "$t/K1.git" rev-parse qa-logs)" = "$b" ] && echo yes || echo NO) leftover tmp: $(ls "$t/rbtmp" | wc -l)"
rm "$R/bin/iconv"; rm -rf "$t/rbtmp"/*
echo "rerun rc=$(rb "$t/K1.git" "$KK")"; grep -E '^rebuild-run-logs: [0-9]+ requests' "$t/out"; git -C "$t/K1.git" diff --name-status "$b" qa-logs | tr '\t' ' ' | paste -sd '|'

say "K2: killed during the push, before the ref moves (pre-receive)"
newK "$t/K2.git"; b="$(git -C "$t/K2.git" rev-parse qa-logs)"; hook_kill "$t/K2.git" pre-receive
echo "rc=$(rbg "$t/K2.git" "$KK") tip unchanged: $([ "$(git -C "$t/K2.git" rev-parse qa-logs)" = "$b" ] && echo yes || echo NO)"
rm "$t/K2.git/hooks/pre-receive"; rm -rf "$t/rbtmp"/*
echo "rerun rc=$(rb "$t/K2.git" "$KK")"; grep -E '^rebuild-run-logs: [0-9]+ requests' "$t/out"; git -C "$t/K2.git" diff --name-status "$b" qa-logs | tr '\t' ' ' | paste -sd '|'

say "K3: killed during the push, after the ref moved (post-receive)"
newK "$t/K3.git"; b="$(git -C "$t/K3.git" rev-parse qa-logs)"; hook_kill "$t/K3.git" post-receive
echo "rc=$(rbg "$t/K3.git" "$KK") tip moved: $([ "$(git -C "$t/K3.git" rev-parse qa-logs)" != "$b" ] && echo yes || echo no) changed: $(git -C "$t/K3.git" diff --name-status "$b" qa-logs | tr '\t' ' ' | paste -sd '|')"
rm "$t/K3.git/hooks/post-receive"; rm -rf "$t/rbtmp"/*
t3="$(git -C "$t/K3.git" rev-parse qa-logs)"
echo "rerun rc=$(rb "$t/K3.git" "$KK")"; dump; echo "unchanged by rerun: $([ "$(git -C "$t/K3.git" rev-parse qa-logs)" = "$t3" ] && echo yes || echo NO)"

race_hook() { # first push: another save lands first ($2 = file to write, $3 = bytes), then this push is told to fetch first
  mkdir -p "$1/hooks"; cat > "$1/hooks/pre-receive" <<HOOK
#!/bin/sh
[ -e "$1/raced" ] && exit 0
touch "$1/raced"
unset GIT_DIR GIT_QUARANTINE_PATH GIT_OBJECT_DIRECTORY GIT_ALTERNATE_OBJECT_DIRECTORIES GIT_PUSH_OPTION_COUNT
w=\$(mktemp -d); git clone -q -b qa-logs "$1" "\$w/c" && mkdir -p "\$(dirname "\$w/c/$2")" && printf '$3' > "\$w/c/$2" && git -C "\$w/c" add -A && git -C "\$w/c" -c user.name=o -c user.email=o@invalid commit -qm other && git -C "\$w/c" push -q origin qa-logs >/dev/null 2>&1 &
wait
rm -rf "\$w"
echo "! [rejected] qa-logs -> qa-logs (fetch first)" >&2
exit 1
HOOK
  chmod +x "$1/hooks/pre-receive"; }

say "R1: the push loses a race to a save of another folder"
newK "$t/R1.git"; b="$(git -C "$t/R1.git" rev-parse qa-logs)"; race_hook "$t/R1.git" "pr/99/9999999/fix-1.md" "other save\\\\n"
echo "rc=$(rb "$t/R1.git" "$KK")"; dump | grep -E 'save-log|saved:|run 27'; git -C "$t/R1.git" log --format='%s' "$b..qa-logs" | paste -sd '|'; git -C "$t/R1.git" diff --name-status "$b" qa-logs | tr '\t' ' ' | paste -sd '|'

say "R2: the push loses a race to a save that filled the same run log with other bytes"
newK "$t/R2.git"; b="$(git -C "$t/R2.git" rev-parse qa-logs)"; race_hook "$t/R2.git" "$KK/run-271.log" "other bytes\\\\n"
echo "rc=$(rb "$t/R2.git" "$KK")"; dump | grep -E 'save-log|saved|run 27'; echo "run-271.log now: $(git -C "$t/R2.git" show "qa-logs:$KK/run-271.log")"; git -C "$t/R2.git" log --format='%s' "$b..qa-logs" | paste -sd '|'
echo "probe done"
