#!/usr/bin/env bash
set -u
python3 <scratch>/out/countline.py a12ca24e245239221906368ec1e815b07988f36d <scratch>/clone/packages/domain/src/repair.test.ts
git -C <scratch>/clone diff --stat
bash <scratch>/out/loop-file.sh <scratch>/out/loopH-head 200 <scratch>/clone/node_modules/.bin/vitest run src/repair.test.ts
git -C <scratch>/clone checkout -q -- packages/domain/src/repair.test.ts
git -C <scratch>/clone status --short
echo "loop200 finished"
