#!/usr/bin/env bash
# Loop A: main's file 500 times; loop B: the head's file 500 times (each with one line that logs
# the count); loop C: the head's npm test -w @poke-life/domain 50 times, file unmodified.
set -u
O=<scratch>/out
C=<scratch>/clone
T=$C/packages/domain/src/repair.test.ts
V=$C/node_modules/.bin/vitest
python3 $O/countline.py 601ecc571d9515d1c3027b6d1f1b00a7a3d28532 $T
bash $O/loop-file.sh $O/loopA-main 500 $V run src/repair.test.ts
python3 $O/countline.py a3e2dbd2b3e23c02275e8841a4d6c5467a612d74 $T
bash $O/loop-file.sh $O/loopB-head 500 $V run src/repair.test.ts
git -C $C checkout -q -- packages/domain/src/repair.test.ts
git -C $C diff --quiet || { echo "clone not clean"; exit 1; }
bash $O/loop-file.sh $O/loopC-domain 50 bash -c "cd $C && npm test -w @poke-life/domain"
echo "all loops done"
