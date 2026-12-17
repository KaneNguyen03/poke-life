#!/usr/bin/env bash
# Items 4 and 5: the confirmation, honest saves, HTTPS. Throwaway remotes only.
set -uo pipefail
. <scratch>/work/lib.sh
OUT="$P/confirm.txt"; : > "$OUT"
log() { printf '%s\n' "$*" | tee -a "$OUT"; }
n=500
next() { n=$((n + 1)); printf 'pr/9/abcdef0/fix-20261217T%06dZ' "$n"; }
idhook() { printf 'export GIT_AUTHOR_NAME=x GIT_AUTHOR_EMAIL=x@invalid GIT_COMMITTER_NAME=x GIT_COMMITTER_EMAIL=x@invalid\n'; }

log "## item 4: the confirmation"
for which in main head; do
  r="$(newremote k1-$which)"; seedremote "$r"
  { printf '#!/bin/sh\nread old new ref\n'; idhook; printf 'blob=$(printf "token %s\\n" | git hash-object -w --stdin)\ntree=$( (git ls-tree "$old"; printf "100644 blob %%s\\tleak.txt\\n" "$blob") | git mktree)\ngit update-ref "$ref" "$(git commit-tree "$tree" -p "$old" -m other)"\n' "$(fake_token)"; } > "$r/hooks/post-receive"; chmod 700 "$r/hooks/post-receive"
  d="$(next)"; rc="$(run_save $which "$r" "$P/logs" "$d")"
  log "K1 [$which] remote accepts the push, then its qa-logs holds another commit (not ours, a token in it): exit $rc; saved: lines $(grep -c '^saved:' "$P/out"); says: $(grep -v '^saved\|^commit\|^url' "$P/out" | mask | tr '\n' ' ')"
done
for k in 1 2 10; do
  for which in main head; do
    r="$(newremote k2-$k-$which)"; seedremote "$r"
    { printf '#!/bin/sh\nread old new ref\n'; idhook; printf 'c=$new\nfor i in $(seq %s); do c=$(git commit-tree "$c^{tree}" -p "$c" -m "qa-logs: another save $i"); done\ngit update-ref "$ref" "$c"\n' "$k"; } > "$r/hooks/post-receive"; chmod 700 "$r/hooks/post-receive"
    d="$(next)"; rc="$(run_save $which "$r" "$P/logs" "$d")"
    log "K2 [$which] $k other save(s) land on top right after ours: exit $rc; tip is $(git -C "$r" rev-list --count qa-logs) commits deep; ours in history: $(git -C "$r" merge-base --is-ancestor "$(sed -n 's/^commit: //p' "$P/out")" qa-logs 2>/dev/null && echo yes || echo no)"
  done
done
for which in main head; do
  r="$(newremote k3-$which)"; seedremote "$r"
  printf '#!/bin/sh\nread old new ref\ngit update-ref "$ref" "$old"\n' > "$r/hooks/post-receive"; chmod 700 "$r/hooks/post-receive"
  d="$(next)"; rc="$(run_save $which "$r" "$P/logs" "$d")"
  log "K3 [$which] remote moves back to its old tip: exit $rc; saved: lines $(grep -c '^saved:' "$P/out"); says: $(grep -v '^saved\|^commit\|^url' "$P/out" | mask | tr '\n' ' ')"
done
for which in main head; do
  real="$(newremote k4-$which)"; seedremote "$real"; link="$P/k4-$which-link.git"; rm -f "$link"; ln -s "$real" "$link"
  printf '#!/bin/sh\nrm -f "%s"\n' "$link" > "$real/hooks/post-receive"; chmod 700 "$real/hooks/post-receive"
  d="$(next)"; rc="$(run_save $which "$link" "$P/logs" "$d")"
  log "K4 [$which] the push lands, then the remote cannot be read (fetch fails): exit $rc; folder on the remote: $(git -C "$real" cat-file -e "qa-logs:$d" 2>/dev/null && echo yes || echo no); says: $(grep -v '^saved\|^commit\|^url' "$P/out" | mask | tr '\n' ' ')"
  rm -f "$real/hooks/post-receive"; ln -s "$real" "$link"
  rc="$(run_save $which "$link" "$P/logs" "$d")"
  log "K4 [$which] the caller retries the same save: exit $rc; commits on the remote: $(git -C "$real" rev-list --count qa-logs); says: $(mask < "$P/out" | tr '\n' ' ')"
  rm -f "$link"
done
for which in main head; do
  r="$(newremote k5-$which)"; seedremote "$r"; okc=0; land=0
  for round in 1 2 3; do
    d1="$(next)"; d2="$(next)"
    ( cd "$caller" && env QA_LOGS_REMOTE="$r" GIT_AUTHOR_NAME=qa GIT_AUTHOR_EMAIL=qa@invalid bash "$W/$which/scripts/qa/save-log.sh" "$P/logs" "$d1" > "$P/k5a" 2>&1; echo $? > "$P/k5a.rc" ) &
    pa=$!
    ( cd "$caller" && env QA_LOGS_REMOTE="$r" GIT_AUTHOR_NAME=qa GIT_AUTHOR_EMAIL=qa@invalid bash "$W/$which/scripts/qa/save-log.sh" "$P/logs" "$d2" > "$P/k5b" 2>&1; echo $? > "$P/k5b.rc" ) &
    pb=$!
    wait "$pa" "$pb"
    [ "$(cat "$P/k5a.rc")$(cat "$P/k5b.rc")" = 00 ] && okc=$((okc + 1))
    for d in "$d1" "$d2"; do git -C "$r" cat-file -e "qa-logs:$d" 2>/dev/null && land=$((land + 1)); done
    retried=$(cat "$P/k5a" "$P/k5b" | grep -c 'push rejected (attempt')
    log "K5 [$which] round $round: two saves at once: exits $(cat "$P/k5a.rc") $(cat "$P/k5b.rc"), retried lines $retried"
  done
  log "K5 [$which] rounds with both exit 0: $okc/3; folders landed: $land/6"
done

log ""
log "## item 5: honest saves, byte for byte"
H5="$P/h5"; rm -rf "$H5"; mkdir -p "$H5/one" "$H5/thirty"
printf 'a text log\nline 2\n' > "$H5/one/text.txt"
printf 'a CRLF log\r\nline 2\r\n' > "$H5/one/crlf.txt"
printf 'a .log file\n' > "$H5/one/server.log"
printf '2026-12-17T00:00:00Z ##[group]Run npm test\n' > "$H5/one/run-123.log"
printf 'job unit failed\n' > "$H5/one/failed-jobs.log"
printf '{"log":{"version":"1.2","entries":[{"request":{"url":"http://example.invalid/"}}]}}\n' > "$H5/one/capture.har"
printf '<?xml version="1.0"?><testsuite name="x" tests="1"/>\n' > "$H5/one/junit.xml"
png1() { base64 -d <<<'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg=='; }
png1 > "$H5/one/shot.png"
for i in $(seq -w 1 30); do printf 'file %s\r\nline\n' "$i" > "$H5/thirty/f$i.log"; done
mkdir -p "$H5/g"; printf '*.log\n' > "$H5/g/ign"; printf '* text eol=lf\n' > "$H5/g/attr"
printf '[core]\n\tautocrlf = true\n\texcludesFile = %s\n\tattributesFile = %s\n\thooksPath = %s\n' "$H5/g/ign" "$H5/g/attr" "$H5/g/nohooks" > "$H5/g/gitconfig"
mkdir -p "$H5/home/.config/git"; cp "$H5/g/gitconfig" "$H5/home/.gitconfig"; cp "$H5/g/attr" "$H5/home/.config/git/attributes"; cp "$H5/g/ign" "$H5/home/.config/git/ignore"
cmpsave() {
  local r="$1" src="$2" d="$3" f bad=0 cnt=0
  while IFS= read -r -d '' f; do
    case "$f" in *.png) git -C "$r" cat-file -e "qa-logs:$d/$f" 2>/dev/null && bad=$((bad + 1)); continue ;; esac
    cnt=$((cnt + 1)); git -C "$r" cat-file blob "qa-logs:$d/$f" 2>/dev/null | cmp -s - "$src/$f" || bad=$((bad + 1))
  done < <(cd "$src" && find . -type f -printf '%P\0')
  printf '%s of %s text files differ' "$bad" "$cnt"
}
for which in main head; do
  for cond in none global home env; do
    case "$cond" in
      none) envs=() ;;
      global) envs=("GIT_CONFIG_GLOBAL=$H5/g/gitconfig") ;;
      home) envs=("HOME=$H5/home") ;;
      env) envs=(GIT_CONFIG_COUNT=3 GIT_CONFIG_KEY_0=core.autocrlf GIT_CONFIG_VALUE_0=true GIT_CONFIG_KEY_1=core.excludesFile "GIT_CONFIG_VALUE_1=$H5/g/ign" GIT_CONFIG_KEY_2=core.attributesFile "GIT_CONFIG_VALUE_2=$H5/g/attr") ;;
    esac
    for src in one thirty; do
      r="$(newremote h5-$which-$cond-$src)"; seedremote "$r"; d="$(next)"
      rc="$(run_save $which "$r" "$H5/$src" "$d" "${envs[@]}")"
      extra=""; [ "$src" = one ] && extra="; not-kept.txt records shot.png: $(git -C "$r" cat-file blob "qa-logs:$d/not-kept.txt" 2>/dev/null | grep -c 'shot.png')"
      log "H5 [$which] $src, config: $cond: exit $rc; $(cmpsave "$r" "$H5/$src" "$d")$extra"
    done
    r="$(newremote h5-$which-$cond-single)"; seedremote "$r"
    rc="$(run_save $which "$r" "$H5/one/crlf.txt" "qa-log.md" "${envs[@]}" QA_LOGS_REPLACE=qa-log.md)"
    log "H5 [$which] single-file CRLF save as qa-log.md, config: $cond: exit $rc; differs: $(git -C "$r" cat-file blob qa-logs:qa-log.md 2>/dev/null | cmp -s - "$H5/one/crlf.txt" && echo no || echo yes)"
  done
done
for nm in "Zoë Ångström" $'Jos\xe9 Latin1'; do
  for which in main head; do
    r="$(newremote h5n-$which)"; d="$(next)"
    rc="$( (cd "$caller" && env QA_LOGS_REMOTE="$r" LANG=C.UTF-8 LC_ALL=C.UTF-8 "GIT_AUTHOR_NAME=$nm" GIT_AUTHOR_EMAIL=qa@invalid bash "$W/$which/scripts/qa/save-log.sh" "$P/logs" "$d") > "$P/out" 2>&1; echo $?)"
    log "H5 [$which] author name $(printf '%s' "$nm" | LC_ALL=C grep -q $'\xe9' && echo 'with a Latin-1 byte (not UTF-8)' || echo 'with accented UTF-8') under LC_ALL=C.UTF-8: exit $rc; $(grep -v '^saved\|^commit\|^url' "$P/out" | mask | tr '\n' ' ')"
  done
done
echo done
