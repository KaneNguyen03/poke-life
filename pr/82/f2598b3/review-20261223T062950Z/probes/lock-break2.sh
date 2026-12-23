#!/usr/bin/env bash
C=<scratch>/clone; L=<scratch>/logs; R=$L/rereview-rounds.jsonl
waitload() { local s=$(date +%s); while :; do l=$(cut -d' ' -f1 /proc/loadavg); w=$(( $(date +%s)-s )); awk -v l=$l 'BEGIN{exit !(l<=6)}' && break; [ $w -ge 480 ] && awk -v l=$l 'BEGIN{exit !(l<8)}' && { echo "probe started at load $l after ${w}s" >> $L/load-notes.log; break; }; sleep 15; done; }
cp <scratch>/bin/qa-rereview.int.test.ts $C/apps/api/test/ai/qa-rereview.int.test.ts
: > $R
for label in with-lock no-lock; do
  f=$C/apps/api/src/modules/ai/ai-budget.ts
  if [ $label = no-lock ]; then
    python3 - "$f" <<'PY'
import sys
p=sys.argv[1]; s=open(p).read()
old="      await tx.$executeRaw`SELECT pg_advisory_xact_lock(${AI_BUDGET_ADVISORY_LOCK}::bigint)`;\n"
assert s.count(old)==1
open(p,'w').write(s.replace(old,''))
PY
    (cd $C && git diff -- apps/api/src/modules/ai/ai-budget.ts) > $L/rereview-no-lock.diff
  fi
  waitload
  (cd $C/apps/api && { echo "\$ QA_LABEL=$label npx vitest run --project int test/ai/qa-rereview.int.test.ts (load $(cut -d' ' -f1 /proc/loadavg))"; QA_LABEL=$label QA_OUT=$R <scratch>/bin/noai npx vitest run --project int test/ai/qa-rereview.int.test.ts; echo "exit $?"; } > $L/rereview-$label.log 2>&1)
  (cd $C && git checkout -- apps/api/src/modules/ai/ai-budget.ts)
  echo "$label $(tail -1 $L/rereview-$label.log)"
done
rm -f $C/apps/api/test/ai/qa-rereview.int.test.ts
(cd $C && git status --porcelain)
