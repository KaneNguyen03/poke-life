#!/usr/bin/env bash
set -u
C=<clone>
OUT=<review-dir>/mutants
LOG=<scratch>/logs/mutants
cd "$C" || exit 1
run() {
  local id="$1" file="$2" old="$3" new="$4" spec="$5"
  python3 -I - "$C/$file" "$old" "$new" <<'EOF'
import sys
p, old, new = sys.argv[1:4]
s = open(p, encoding='utf8').read()
assert s.count(old) == 1, s.count(old)
open(p, 'w', encoding='utf8').write(s.replace(old, new))
EOF
  npm run build -w @poke-life/web > "$LOG/$id-e2e-build.log" 2>&1
  npm run db:reset > "$LOG/$id-e2e-dbreset.log" 2>&1
  npx playwright test "$spec" --reporter=line > "$LOG/$id-e2e.log" 2>&1
  local code=$?
  git checkout HEAD -- "$file"
  echo "$id e2e $spec exit=$code $(grep -E '[0-9]+ (passed|failed)' "$LOG/$id-e2e.log" | tr '\n' ' ') restored=$(git status --porcelain -- apps/web/src | wc -l)" | tee -a "$OUT/e2e-mutants.log"
}
run M11 apps/web/src/features/checkout/CheckoutPage.tsx 'data-testid="cart-stale"' 'data-testid="cart-stale-panel"' e2e/ordering.spec.ts
run M13 apps/web/src/features/orders/OrderPage.tsx 'data-action="confirm-cancel"' 'data-action="confirm"' e2e/orders.spec.ts
npm run build -w @poke-life/web > "$LOG/after-e2e-mutants-build.log" 2>&1
echo "rebuilt head web: exit $?" | tee -a "$OUT/e2e-mutants.log"
