#!/usr/bin/env bash
# head-breaks.sh: each break of breaks.py alone against the head's repair.test.ts (seeded), once,
# then reverted; a clean run before and after.
set -u
O=<scratch>/out
C=<scratch>/clone
V=$C/node_modules/.bin/vitest
mkdir -p $O/hb
bash $O/gate.sh | tee $O/hb/gate.txt
run() {
  (cd $C/packages/domain && nice -n 10 $V run src/repair.test.ts > "$O/hb/$1.log" 2>&1)
  echo "$?" > "$O/hb/$1.exit"
}
run none-before
for b in $(python3 $O/breaks.py --list); do
  python3 $O/breaks.py "$b" > /dev/null || { echo "apply failed $b"; exit 1; }
  git -C $C diff -- packages/domain/src/repair.ts > "$O/hb/$b.diff"
  run "$b"
  git -C $C checkout -q -- packages/domain/src/repair.ts
  git -C $C diff --quiet || { echo "restore failed $b"; exit 1; }
done
run none-after
echo "load at end $(cut -d' ' -f1-3 /proc/loadavg)" >> $O/hb/gate.txt
git -C $C status --short
echo done
