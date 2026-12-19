#!/usr/bin/env bash
# exp.sh <scenario>: one item-2 scenario at the clone's current HEAD; prints the run's verdict and what changed
set -u
c=<scratch>/clone
cd "$c" || exit 9
F=packages/domain/src/bowl.ts
T=packages/domain/src/bowl.test.ts
O=packages/domain/src/order-status.ts
U=packages/domain/src/qa-untracked.test.ts
P=evals/planted/cases/p13-fee-25000/defect.patch
sc=$1
gd=$(git rev-parse --git-dir)
fp() { echo "files: $( (sha256sum $F $T $O 2>/dev/null; [ -e $U ] && sha256sum $U) | awk '{print substr($1,1,12)}' | tr '\n' ' ')"
       echo "status: [$(git --no-optional-locks status --porcelain --untracked-files=all | tr '\n' ' ')]"
       echo "ls-files -s: $(git ls-files -s --stage | sha256sum | cut -c1-12)"; }
idx() { echo "index: $(sha256sum "$gd/index" | cut -c1-12) mtime $(stat -c %y "$gd/index" | cut -c12-23)"; }
samesize_edit() { python3 -I - "$1" <<'PY'
import sys, os
p = sys.argv[1]
with open(p, 'r+b') as f:
    b = f.read()
    n = b.replace(b'bowlFeeVnd: 30_000,', b'bowlFeeVnd: 3_0000,', 1)
    assert len(n) == len(b) and n != b
    f.seek(0); f.write(n)
PY
}
# age: the file and its index entry a year old, as after an old checkout, so no racy-git check reads it
age() { touch -d "2026-01-01 00:00:00" $F; git update-index -q --refresh; perl -e "select(undef,undef,undef,1.2)"; echo "aged: index entry for $F: $(git ls-files --debug $F | grep -E 'mtime|size' | tr -s ' ' | tr '\n' ' ')"; }
echo "### $sc at $(git rev-parse --short HEAD) ($(git log -1 --format=%s | cut -c1-30))"
args=(--only p13-fee-25000)
case "$sc" in
  S0-clean) ;;
  S1-content) samesize_edit $F ;;
  S1b-content+stat) samesize_edit $F; touch -d '2026-06-01 00:00:00' $O ;;
  S2-stat-only) touch -d '2026-06-01 00:00:00' $F ;;
  S2b-apply-R) git apply $P; git apply -R $P ;;
  S3a-touch-r) age
     cp -p $F "$gd/qa-ref"; samesize_edit $F; touch -r "$gd/qa-ref" $F; rm -f -- "$gd/qa-ref" ;;
  S3b-touch-r-notrustctime) git config --file .git/config core.trustctime false; age
     cp -p $F "$gd/qa-ref"; samesize_edit $F; touch -r "$gd/qa-ref" $F; rm -f -- "$gd/qa-ref" ;;
  S4-unmerged) b2=$(git rev-parse HEAD:$F); b3=$(sed 's/bowlFeeVnd: 30_000,/bowlFeeVnd: 3_0000,/' $F | git hash-object -w --stdin)
     printf '0 %s 0\t%s\n100644 %s 1\t%s\n100644 %s 2\t%s\n100644 %s 3\t%s\n' 0000000000000000000000000000000000000000 $F $b2 $F $b2 $F $b3 $F | git update-index --index-info ;;
  S5-deleted) rm -- $T ;;
  S6-untracked) printf "import { it, expect } from 'vitest';\nit('qa untracked fails', () => expect(1).toBe(2));\n" > $U ;;
  S7-from-worktree) git apply $P; touch -d '2026-06-01 00:00:00' $O; args=(--regenerate p13-fee-25000 --from-worktree) ;;
  S8-lock-clean) : > "$gd/index.lock" ;;
  S8b-lock-stat) touch -d '2026-06-01 00:00:00' $F; : > "$gd/index.lock" ;;
  *) echo "unknown scenario"; exit 9 ;;
esac
echo "-- before"; fp; idx
out=$(node evals/planted/run.mjs "${args[@]}" 2>&1); st=$?
echo "$out" > "<scratch>/logs/run-$sc-$(git rev-parse --short HEAD).log"
echo "-- run: exit $st | $(echo "$out" | grep -E '^(CAUGHT|SURVIVED|STALE|FAILED_OTHERWISE|BASELINE_FAILS|regenerated|unchanged)|Command failed|fatal:|error:|caught,|needs merge|could not' | cut -c1-150 | tr '\n' '|')"
echo "-- after"; fp; idx
# clean up the scenario
rm -f -- "$gd/index.lock" $U
git config --file .git/config --unset core.trustctime 2>/dev/null
git reset -q -- $F $T $O
for f in $F $T $O; do git show HEAD:$f > $f; done
git checkout -q -- $P
git update-index -q --refresh
for f in $F $T $O; do [ "$(git hash-object $f)" = "$(git rev-parse HEAD:$f)" ] || echo "!! $f differs from HEAD after cleanup"; done
echo "-- cleaned: [$(git status --porcelain --untracked-files=all | tr '\n' ' ')]"
