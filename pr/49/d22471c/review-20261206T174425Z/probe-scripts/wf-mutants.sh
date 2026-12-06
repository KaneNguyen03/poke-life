C=/tmp/tmp.nerPtrw654/clone
W="$C/.github/workflows/review-verdict.yml"
L=/tmp/tmp.nerPtrw654/logs
GL="$(bash -lc 'command -v gitleaks')"
export PATH="$(dirname "$GL"):$PATH"
one() {
  name="$1"; script="$2"
  cp "$W" "$L/wf-orig.yml"
  node -e "$script" "$W"
  if cmp -s "$W" "$L/wf-orig.yml"; then echo "SKIP $name: no change"; return; fi
  (cd "$C" && GIT_COMMITTER_NAME=qa GIT_COMMITTER_EMAIL=qa@invalid bash scripts/qa/qa.test.sh > "$L/wf-mutant-$3.log" 2>&1); e=$?
  echo "$( [ $e = 0 ] && echo SURVIVED || echo 'KILLED  ') $name | qa.test.sh exit $e | $(tail -1 "$L/wf-mutant-$3.log") | $(grep '^FAIL' "$L/wf-mutant-$3.log" | tr '\n' ';')"
  cp "$L/wf-orig.yml" "$W"
  git -C "$C" diff --quiet -- .github/workflows/review-verdict.yml && echo "  restored" || echo "  NOT RESTORED"
}
sub='const f=process.argv[1],fs=require("fs");let s=fs.readFileSync(f,"utf8");'
case "$1" in
  1) one "WM1 the owner-only if removed" "$sub s=s.replace(/^    if: github\.event\.review\.user\.login == github\.repository_owner\n/m,'');fs.writeFileSync(f,s)" if ;;
  2) one "WM2 judged with the PR's own scripts/qa, not the base's" "$sub s=s.replace('node \"\$RUNNER_TEMP/qa-base/scripts/qa/review-verdict.mjs\"','node scripts/qa/review-verdict.mjs');fs.writeFileSync(f,s)" own ;;
  3) one "WM3 the base cut-off dropped" "$sub s=s.replace(/          if ! git cat-file[^\n]*\n[^\n]*\n[^\n]*\n[^\n]*fi\n/,'');fs.writeFileSync(f,s)" cutoff ;;
  4) one "WM4 permissions widened to pull-requests: write and statuses: write" "$sub s=s.replace('  pull-requests: read\n','  pull-requests: write\n  statuses: write\n');fs.writeFileSync(f,s)" perms ;;
  5) one "WM5 --review dropped from the command" "$sub s=s.replace(' --review \"\$REVIEW_ID\"','');fs.writeFileSync(f,s)" review ;;
  6) one "WM6 trigger widened to every pull_request_target" "$sub s=s.replace('  pull_request_review:\n    types: [submitted]\n','  pull_request_target:\n');fs.writeFileSync(f,s)" trigger ;;
esac
