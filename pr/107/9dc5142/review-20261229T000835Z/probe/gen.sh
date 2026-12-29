#!/usr/bin/env bash
# gen.sh <qa.test.sh source> <first line of block> <last line> <variant dir with save-log.sh> <clone> > block.sh
set -euo pipefail
src=$1 a=$2 b=$3 var=$4 clone=$5
sed -n '1,7p' "$src"
printf 'here=%q\nrepo=%q\n' "$var" "$clone"
sed -n '10,16p' "$src"
sed -n '101p;103p' "$src"
sed -n "${a},${b}p" "$src"
cat <<'TAIL'
if [ -n "${OUT:-}" ]; then cp "$t"/clock.log* "$t"/racing.out* "$t"/racing.tries "$OUT"/ 2>/dev/null || true; fi
echo "block: $pass/$((pass + fail)) passed"
TAIL
