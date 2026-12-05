#!/usr/bin/env bash
# Scores every archived planted run on qa-logs with the reviewed scorer, and recounts each tier
# independently with jq from the raw rows. usage: real-input.sh <clone> <workdir> <node>
set -uo pipefail
c="$1"; w="$2"; NODE="${3:-node}"
S="$c/scripts/qa/eval-results.mjs"
mkdir -p "$w/runs" "$w/evals"
printf 'qa-logs at %s; scorer at %s\n' "$(git -C "$c" rev-parse origin/qa-logs)" "$(git -C "$c" rev-parse HEAD)"
printf '%-58s %-7s %-14s %-14s %-14s %-9s %-9s\n' run exit planted-pr planted-v1 planted-db commit=sha jq-recount
total=0; refused=0; mism=0; badcommit=0
while read -r m; do
  ci="${m%/meta.json}"; name="${ci##*/}"; total=$((total + 1))
  mkdir -p "$w/runs/$name"
  git -C "$c" archive origin/qa-logs "$ci" | tar -x -C "$w/runs/$name" --strip-components=3
  rd="$w/runs/$name"; ed="$w/evals/$name"
  out="$("$NODE" "$S" "$rd" "$ci" "$ed" 2>"$w/runs/$name.err")"; rc=$?
  [ "$rc" = 0 ] || refused=$((refused + 1))
  sha="$(jq -r .sha "$rd/meta.json")"
  cells=(); ok_commit=yes; ok_jq=yes
  for t in pr:planted-defects v1:planted-defects-v1 db:planted-defects-db; do
    tier="${t%%:*}"; art="${t##*:}"
    raw="$rd/reports/$art/results.json"
    f="$(ls "$ed"/evals/planted-$tier/*/results.json 2>/dev/null | head -1)"
    if [ -n "$f" ]; then
      got="$(jq -r '"\(.passed)/\(.cases)"' "$f")"
      cells+=("$got")
      [ "$(jq -r .commit "$f")" = "$sha" ] || ok_commit=no
      want="$(jq -r '[.results | group_by(.id)[] | all(.result == "CAUGHT")] | "\(map(select(.)) | length)/\(length)"' "$raw")"
      [ "$got" = "$want" ] || { ok_jq="no($want)"; }
    elif [ -f "$raw" ]; then
      cells+=("RAW-NOT-SCORED"); ok_jq=no
    else
      cells+=("-")
    fi
  done
  [ "$ok_commit" = yes ] || badcommit=$((badcommit + 1))
  [ "$ok_jq" = yes ] || mism=$((mism + 1))
  printf '%-58s %-7s %-14s %-14s %-14s %-9s %-9s\n' "$ci" "$rc" "${cells[0]}" "${cells[1]}" "${cells[2]}" "$ok_commit" "$ok_jq"
  [ "$rc" = 0 ] || sed 's/^/    stderr: /' "$w/runs/$name.err"
done < "$w/../logs/planted-runs.txt"
printf 'runs %s, refused %s, commit differs from meta.json sha %s, counts differ from the jq recount %s\n' "$total" "$refused" "$badcommit" "$mism"
