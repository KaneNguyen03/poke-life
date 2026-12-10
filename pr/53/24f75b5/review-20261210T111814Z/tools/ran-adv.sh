#!/usr/bin/env bash
# ran-adv.sh <clone> <inputs> <results.tsv> [prefix-file]: each input through the clone's own ran, then the guard
set -uo pipefail
clone="$1"; inputs="$2"; res="$3"; prefix="${4:-}"
S=/tmp/tmp.1HiEPmFnYu
work="$(mktemp -d "$S/priv/adv.XXXXXX")"
remote="$work/remote.git"; git init -q --bare "$remote"
sed -n '/^pass=0; fail=0$/,/^ran() {$/p' "$clone/scripts/qa/qa.test.sh" > "$work/fns.sh"
sed -n '/^ran() {$/,/^}$/p' "$clone/scripts/qa/qa.test.sh" | tail -n +2 >> "$work/fns.sh"
unset GH_TOKEN GITHUB_TOKEN ANTHROPIC_AUTH_TOKEN ANTHROPIC_API_KEY
export QA_LOGS_REMOTE="$remote" GIT_AUTHOR_NAME=qa GIT_AUTHOR_EMAIL=qa@invalid GIT_COMMITTER_NAME=qa GIT_COMMITTER_EMAIL=qa@invalid
rules() { node -e 'const f=JSON.parse(require("fs").readFileSync(process.argv[1],"utf8")); process.stdout.write([...new Set(f.map(x=>x.RuleID+(x.Tags?.some(t=>t.startsWith("decoded"))?"(decoded)":"")))].sort().join(",")||"-")' "$1" 2>/dev/null || echo "?"; }
printf 'id\tkind\tran_secs\tlines\tcase_named\theld_rules\tguard_fail_line\tpass_fail\tgl_alone\tgl_alone_rules\tsave_alone\tsave_embedded\tgl_embedded_rules\n' > "$res"
n=0
for in in "$inputs"/*.txt; do
  id="$(basename "$in" .txt)"; label="$(cat "$inputs/$id.label")"; kind="$(cat "$inputs/$id.kind")"
  node "$S/tools/place.mjs" "$in" "$label"
  o="$work/o-$id"; mkdir -p "$o"
  s0=$(date +%s.%N)
  (cd "$clone" && here="$clone/scripts/qa" t="$work/t" bash -c 'mkdir -p "$t"; source "$1"; ran 1 "$2" "$3" > "$4"; echo "$pass/$fail"' _ "$work/fns.sh" "$label" "$in" "$o/out.txt") > "$o/counts" 2>"$o/err"
  s1=$(date +%s.%N)
  lines=$(wc -l < "$o/out.txt" | tr -d ' ')
  named=no; [ "$(head -1 "$o/out.txt")" = "FAIL $label (got 1, want 0)" ] && named=yes
  held="$(grep -oE 'held back by the log guard: [a-z0-9, -]+' "$o/out.txt" | sed 's/.*: //' | tr ',' '\n' | tr -d ' ' | sort -u | paste -sd, -)"
  gf=no; grep -q '^FAIL <held back: the log guard could not clear' "$o/out.txt" && gf=yes
  mkdir -p "$o/alone"; cp "$o/out.txt" "$o/alone/file.txt"
  (cd "$clone" && gitleaks dir "$o/alone" --no-banner --redact --verbose --log-level error --ignore-gitleaks-allow -c scripts/qa/gitleaks-logs.toml --report-format json --report-path "$o/gl-alone.json" >/dev/null 2>&1); gla=$?
  n=$((n + 1))
  (cd "$clone" && scripts/qa/save-log.sh "$o/alone" "pr/1/abcdef0/review-1T${n}1Z" >/dev/null 2>&1); sa=$?
  se=n/a; gle=n/a
  if [ -n "$prefix" ]; then
    mkdir -p "$o/emb"; cat "$prefix" "$o/out.txt" > "$o/emb/qa-test.txt"
    (cd "$clone" && scripts/qa/save-log.sh "$o/emb" "pr/1/abcdef0/review-1T${n}2Z" >/dev/null 2>&1); se=$?
    (cd "$clone" && gitleaks dir "$o/emb" --no-banner --redact --log-level error --ignore-gitleaks-allow -c scripts/qa/gitleaks-logs.toml --report-format json --report-path "$o/gl-emb.json" >/dev/null 2>&1); gle="$(rules "$o/gl-emb.json")"
  fi
  printf '%s\t%s\t%.1f\t%s\t%s\t%s\t%s\t%s\t%s\t%s\t%s\t%s\t%s\n' "$id" "$kind" "$(echo "$s1 - $s0" | bc)" "$lines" "$named" "${held:--}" "$gf" "$(cat "$o/counts")" "$gla" "$(rules "$o/gl-alone.json")" "$sa" "$se" "$gle" >> "$res"
  rm -rf -- "$o"
done
rm -rf -- "$work"
echo "done $n"
