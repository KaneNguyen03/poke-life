#!/usr/bin/env bash
# matrix.sh <out> : every state of the path x mode, there before the save or landed meanwhile, main's script beside the head's
set -uo pipefail
S=<scratch>; out="$1"; w="$(mktemp -d "$S/mx.XXXXXX")"; real="$(command -v git)"
unset GH_TOKEN GITHUB_TOKEN ANTHROPIC_AUTH_TOKEN ANTHROPIC_API_KEY
export GIT_AUTHOR_NAME=qa GIT_AUTHOR_EMAIL=qa@invalid GIT_COMMITTER_NAME=qa GIT_COMMITTER_EMAIL=qa@invalid
D=evals/t/20261229T000000Z; P=pr/1/aaaaaaa; R=$P/review-20261201T000000Z
mkdir -p "$w/bin" "$w/src/folder" "$w/src/fill/${R##*/}" "$w/src/empty"
echo one > "$w/src/folder/a.txt"; echo two > "$w/src/folder/b.txt"; echo one > "$w/src/file"; echo page2 > "$w/src/page"; echo filled > "$w/src/fill/${R##*/}/run-1.log"
cat > "$w/bin/git" <<X
#!/bin/sh
case " \$* " in
  *" fetch -q --depth 1 "*) echo x >> "$w/nf"; grep -qx "\$(grep -c '' "$w/nf")" "$w/failfetch" && exit 128 ;;
  *" push -q --no-verify origin "*) echo x >> "$w/np"; if [ -e "$w/meanwhile" ]; then rm "$w/meanwhile"; "$real" -C "$w/r.git" update-ref refs/heads/qa-logs refs/heads/racer; fi ;;
esac
exec "$real" "\$@"
X
chmod 700 "$w/bin/git"
state() { # state name -> writes files under the seed work tree
  case "$1" in
    new) ;; parent) mkdir -p evals/t/20261228T000000Z; echo z > evals/t/20261228T000000Z/z.txt ;;
    same) mkdir -p $D; echo one > $D/a.txt; echo two > $D/b.txt ;; other) mkdir -p $D; echo OTHER > $D/a.txt; echo two > $D/b.txt ;;
    fewer) mkdir -p $D; echo one > $D/a.txt ;; more) mkdir -p $D; echo one > $D/a.txt; echo two > $D/b.txt; echo three > $D/c.txt ;;
    disjoint) mkdir -p $D; echo three > $D/c.txt ;;
    fsame) mkdir -p evals/t; echo one > $D ;; fother) mkdir -p evals/t; echo OTHER > $D ;; fdir) mkdir -p $D; echo one > $D/file ;;
    psame) echo page2 > qa-log.md ;; pother) echo page1 > qa-log.md ;;
    gap) mkdir -p $R; echo r > $R/review.md; : > $R/run-1.log ;; gsame) mkdir -p $R; echo r > $R/review.md; echo filled > $R/run-1.log ;;
    gother) mkdir -p $R; echo r > $R/review.md; echo OTHER > $R/run-1.log ;;
    gapplus) mkdir -p $R; echo r > $R/review.md; : > $R/run-1.log; echo n > $R/run-2.log ;;
  esac; }
one() { # mode when first-state racer-state failfetch
  local mode="$1" base="$2" racer="$3" ff="$4" src dest env=() v rc
  case "$mode" in folder) src=folder dest=$D ;; file) src=file dest=$D ;; plainpage) src=page dest=qa-log.md ;; replace) src=page dest=qa-log.md; env+=(QA_LOGS_REPLACE=qa-log.md) ;; fill) src=fill dest=$P; env+=(QA_LOGS_FILL=$P) ;; empty) src=empty dest=$D ;; esac
  for v in main head; do
    rm -rf "$w/r.git" "$w/seed" "$w/nf" "$w/np" "$w/meanwhile"; : > "$w/nf"; : > "$w/np"; : > "$w/failfetch"; [ "$ff" = - ] || echo "$ff" > "$w/failfetch"
    "$real" init -q --bare "$w/r.git"; "$real" init -q -b qa-logs "$w/seed"
    ( cd "$w/seed"; echo readme > README.md
      if [ "$base" != nobranch ]; then state "$base"; "$real" add -A; "$real" commit -qm base; "$real" push -q "$w/r.git" HEAD:refs/heads/qa-logs; fi
      if [ "$racer" != - ]; then state "$racer"; "$real" add -A; "$real" commit -q --allow-empty -m racer; "$real" push -q "$w/r.git" HEAD:refs/heads/racer; : > "$w/meanwhile"; fi )
    before="$("$real" -C "$w/r.git" ls-tree -r qa-logs 2>/dev/null)"; [ "$racer" = - ] || before="$("$real" -C "$w/r.git" ls-tree -r racer)"
    ( ulimit -v 8388608; cd "$S/clone" && env ${env[@]+"${env[@]}"} "PATH=$w/bin:$PATH" "QA_LOGS_REMOTE=$w/r.git" "QA_LOGS_RACE_MS=60000 100 400" nice -n 10 timeout -k 5 600 "$S/$v/scripts/qa/save-log.sh" "$w/src/$src" "$dest" msg > "$w/out" 2>&1 ); rc=$?
    after="$("$real" -C "$w/r.git" ls-tree -r qa-logs 2>/dev/null)"
    printf '%s | before=%s meanwhile=%s failed-fetch=%s | %s | exit %s | %s | pushes %s | added/changed: %s | lost: %s | saver commits %s\n' "$mode" "$base" "$racer" "$ff" "$v" "$rc" \
      "$(grep -v '^commit:\|^url:\|trying again in\|push rejected' "$w/out" | sed "s#save-log: ##" | cut -c1-110 | paste -sd ';')" "$(grep -c '' "$w/np")" \
      "$(comm -13 <(sort <<<"$before") <(sort <<<"$after") | cut -f2 | paste -sd ' ')" "$(comm -23 <(sort <<<"$before") <(sort <<<"$after") | cut -f2 | paste -sd ' ')" \
      "$("$real" -C "$w/r.git" log --format=%s qa-logs 2>/dev/null | grep -c '^msg$')" >> "$out"
  done; }
for s in nobranch new parent same other fewer more disjoint fsame; do one folder $s - -; done
for s in nobranch new parent fsame fother fdir; do one file $s - -; done
for s in nobranch new psame pother; do one plainpage $s - -; one replace $s - -; done
for s in nobranch new gap gsame gother; do one fill $s - -; done
for s in parent same other fewer more disjoint fsame; do one folder new $s -; done
for s in parent fsame fother fdir; do one file new $s -; done
for s in new psame pother; do one plainpage new $s -; one replace new $s -; done
one replace pother psame -; one fill gap gapplus -; one fill gap gsame -; one fill gap gother -
for s in new same fewer; do one folder nobranch $s -; done
one folder new - 1; one folder same - 1; one folder fewer - 1; one file fsame - 1; one replace pother - 1; one fill gap - 1
one folder new new 2; one folder new same 2; one folder new fewer 2; one replace pother psame 2; one fill gap gapplus 2
one empty new - -; one empty fewer - -; one empty new fewer -
echo done >> "$out"; rm -rf "$w"
