eval "$EXTRACT_PLANTED"
scope=evals/planted/e2e-scope.mjs
[ -f /tmp/planted-base/evals/planted/e2e-scope.mjs ] && scope=/tmp/planted-base/evals/planted/e2e-scope.mjs
node "$scope" --root . --event "$EVENT" --base "$BASE_SHA" \
  --cases evals/planted/cases --cases /tmp/planted-base/evals/planted/cases \
  2>&1 >> "$GITHUB_OUTPUT" | tee -a "$GITHUB_STEP_SUMMARY"
base=/tmp/planted-base/evals/planted/lib.mjs
if [ -f "$base" ] && ! node --input-type=module -e "process.exit((await import('$base')).TIERS?.includes('e2e') ? 0 : 1)"; then
  echo "::warning::planted: the base commit's runner has no e2e tier; this PR's own runner runs the e2e cases"
  echo "RUNNER=evals/planted/run.mjs" >> "$GITHUB_ENV"
fi
