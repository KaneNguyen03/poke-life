#!/usr/bin/env bash
# One mutant at a time in the review clone: apply, run the web unit suite, record, revert.
set -u
cd <scratch>/clone || exit 1
out=<scratch>/logs/mutants
mkdir -p "$out"
W=apps/web/src
run() {
  local id="$1" file="$2" from="$3" to="$4"
  git diff --quiet || { echo "$id: tree not clean, stop"; exit 1; }
  FROM="$from" TO="$to" perl -0pi -e 's/\Q$ENV{FROM}\E/$ENV{TO}/' "$file"
  if git diff --quiet; then echo "$id NOT-APPLIED $file" | tee -a "$out/summary.txt"; return; fi
  git diff > "$out/$id.diff"
  npm test -w @poke-life/web > "$out/$id.log" 2>&1
  local rc=$?
  local line
  line=$(grep -E "Tests +[0-9]" "$out/$id.log" | tail -1 | sed 's/^ *//')
  local failed
  failed=$(grep -E "^ *(×|FAIL|✗) " "$out/$id.log" | head -3 | sed 's/^ *//' | tr '\n' ';' | cut -c1-300)
  echo "$id exit=$rc | $line | $failed" | tee -a "$out/summary.txt"
  git checkout -- "$file"
}
: > "$out/summary.txt"
run U1-minus-enabled-at-1 $W/shared/ui/Stepper.tsx 'disabled={count <= 1}' 'disabled={count < 1}'
run U2-plus-enabled-at-max $W/shared/ui/Stepper.tsx 'disabled={count >= max}' 'disabled={count > max}'
run U3-max-pill-one-below $W/features/bowl-builder/BowlBuilderPage.tsx '{portions >= ingredient.maxPortions ? (' '{portions >= ingredient.maxPortions - 1 ? ('
run U4-cart-own-stepper $W/features/cart/CartPage.tsx "import { Stepper } from '../../shared/ui/Stepper.js';" "function Stepper({ count, max, field, lessLabel, moreLabel, onLess, onMore }: { count: number; max: number; field: 'portions' | 'quantity'; lessLabel: string; moreLabel: string; onLess: () => void; onMore: () => void }) {
  return (
    <span className=\"flex items-center gap-2\">
      <button type=\"button\" data-action=\"decrement\" aria-label={lessLabel} disabled={count <= 1} className=\"size-8 rounded-lg border border-line\" onClick={onLess}>−</button>
      <span data-field={field} className=\"w-6 text-center font-semibold\">{count}</span>
      <button type=\"button\" data-action=\"increment\" aria-label={moreLabel} disabled={count >= max} className=\"size-8 rounded-lg border border-line\" onClick={onMore}>+</button>
    </span>
  );
}"
run U5-email-back $W/app/Header.tsx '<span aria-hidden="true">{session.user.name}</span>
      </span>' '<span aria-hidden="true">{session.user.name}</span>
        <span className="text-xs text-muted">{session.user.email}</span>
      </span>'
run U6-signed-in-as-visible $W/app/Header.tsx '<span aria-hidden="true">{session.user.name}</span>' '<span aria-hidden="true">{t('"'"'session.signedInAs'"'"', { name: session.user.name })}</span>'
run U7-hero-lazy $W/features/menu/MenuPage.tsx '<ProductPhoto product={HERO_BOWL} place="hero" />' '<ProductPhoto product={HERO_BOWL} place="bowl-card" />'
run U8-banner-solid $W/features/menu/MenuPage.tsx "className={\`\${buttonClass('brand-quiet')} \${iconClass('arrow', 'after')} mt-5 lg:mt-6.5\`}" "className={\`\${buttonClass()} \${iconClass('arrow', 'after')} mt-5 lg:mt-6.5\`}"
run U9-no-scroll-padding $W/features/bowl-builder/BowlBuilderPage.tsx ' max-lg:[html:has(&)]:scroll-pb-26' ''
run U10-data-action-renamed $W/shared/ui/Stepper.tsx 'data-action="increment"' 'data-action="more"'
run U11-held-signin-visible $W/app/Header.tsx '${buttonClass('"'"'quiet'"'"')} invisible' '${buttonClass('"'"'quiet'"'"')}'
run U12-disc-ring-removed $W/features/bowl-builder/BowlBuilderPage.tsx 'relative self-start rounded-full ring-1 ring-line' 'relative self-start rounded-full'
run U13-summary-bare-shadow $W/features/bowl-builder/BowlBuilderPage.tsx 'lg:shadow-(--shadow-lg)' 'lg:shadow-lg'
run U14-header-cap-removed $W/app/Header.tsx ' xl:max-w-[5.75rem] xl:text-right min-[77.5rem]:max-w-[8.25rem]' ' xl:text-right'
run U15-open-admin-solid $W/features/demo/DemoPanel.tsx ": buttonClass('quiet')" ': buttonClass()'
run U16-cart-remove-solid $W/features/bowl-builder/controls.tsx "className={\`\${buttonClass('text')} ml-auto gap-1.5\`}" "className={\`\${buttonClass()} ml-auto gap-1.5\`}"
run U17-diet-tag-dropped $W/features/bowl-builder/BowlBuilderPage.tsx "const DIETS = ['vegan', 'vegetarian', 'seafood', 'meat'] as const;" "const DIETS = ['vegan', 'vegetarian', 'meat'] as const;"
run U18-unavailable-dims-card $W/features/menu/ProductCard.tsx 'className={`flex w-full min-w-0 ${look.card}`}' 'className={`flex w-full min-w-0 ${look.card} ${product.isAvailable ? "" : "opacity-60"}`}'
run U19-hero-name-wrong $W/features/menu/MenuPage.tsx "nameEn: 'Classic Salmon'," "nameEn: 'Spicy Tuna',"
run U20-loading-no-min-height $W/features/menu/MenuPage.tsx 'className="min-h-svh text-muted"' 'className="text-muted"'
echo done
