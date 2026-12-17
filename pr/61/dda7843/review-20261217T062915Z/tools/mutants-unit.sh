#!/usr/bin/env bash
# One mutant at a time in the review clone: apply, run the web unit suite, record, revert.
set -u
cd <scratch>/clone || exit 1
out=<scratch>/logs/mutants
mkdir -p "$out"
W=apps/web/src
record() {
  local id="$1"
  git diff > "$out/$id.diff"
  git status --short --untracked-files=all >> "$out/$id.diff"
  npm test -w @poke-life/web > "$out/$id.log" 2>&1
  local rc=$?
  local line failed
  line=$(grep -E "Tests +[0-9]" "$out/$id.log" | tail -1 | sed 's/^ *//')
  failed=$(grep -E "^ *(×|FAIL) " "$out/$id.log" | head -3 | sed 's/^ *//' | tr '\n' ';' | cut -c1-320)
  echo "$id exit=$rc | $line | $failed" | tee -a "$out/summary.txt"
}
run() {
  local id="$1" file="$2" from="$3" to="$4"
  git diff --quiet || { echo "$id: tree not clean, stop"; exit 1; }
  FROM="$from" TO="$to" perl -0pi -e 's/\Q$ENV{FROM}\E/$ENV{TO}/' "$file"
  if git diff --quiet; then echo "$id NOT-APPLIED $file" | tee -a "$out/summary.txt"; return; fi
  record "$id"
  git checkout -- "$file"
}
: > "$out/summary.txt"
run U4-cart-own-stepper $W/features/cart/CartPage.tsx "import { Stepper } from '../../shared/ui/Stepper.js';" "function Stepper({ count, max, field, lessLabel, moreLabel, onLess, onMore }: { count: number; max: number; field: 'portions' | 'quantity'; lessLabel: string; moreLabel: string; onLess: () => void; onMore: () => void }) {
  return (
    <span className=\"flex items-center gap-2\">
      <button type=\"button\" data-action=\"decrement\" aria-label={lessLabel} disabled={count <= 1} className=\"size-8 rounded-lg border border-line\" onClick={onLess}>−</button>
      <span data-field={field} className=\"w-6 text-center font-semibold\">{count}</span>
      <button type=\"button\" data-action=\"increment\" aria-label={moreLabel} disabled={count >= max} className=\"size-8 rounded-lg border border-line\" onClick={onMore}>+</button>
    </span>
  );
}"
run U8-banner-solid $W/features/menu/MenuPage.tsx "\${buttonClass('brand-quiet')}" "\${buttonClass()}"
run U9-no-scroll-padding $W/features/bowl-builder/BowlBuilderPage.tsx ' max-lg:[html:has(&)]:scroll-pb-26' ''
run U16-cart-remove-solid $W/features/bowl-builder/controls.tsx "className={\`\${buttonClass('text')} ml-auto gap-1.5\`}" "className={\`\${buttonClass()} ml-auto gap-1.5\`}"
run U12-disc-ring-removed $W/features/bowl-builder/BowlBuilderPage.tsx 'relative self-start rounded-full ring-1 ring-line' 'relative self-start rounded-full'
run U14-header-cap-removed $W/app/Header.tsx ' xl:max-w-[5.75rem] xl:text-right min-[77.5rem]:max-w-[8.25rem]' ' xl:text-right'
run U18-unavailable-dims-card $W/features/menu/ProductCard.tsx 'className={`flex w-full min-w-0 ${look.card}`}' 'className={`flex w-full min-w-0 ${look.card} ${product.isAvailable ? "" : "opacity-60"}`}'
run U20-loading-no-min-height $W/features/menu/MenuPage.tsx 'className="min-h-svh text-muted"' 'className="text-muted"'
run N7-banner-gone-other-build-link $W/features/menu/MenuPage.tsx '      <BuildYourOwn />' '      <Link to="/build">{t('"'"'nav.build'"'"')}</Link>'
# own mutants, one per S1 rule
git diff --quiet || exit 1
sed -e 's/disabled={count <= 1}/disabled={count < 1}/' -e "s#'./Icon.js'#'../../shared/ui/Icon.js'#" $W/shared/ui/Stepper.tsx > $W/features/cart/Stepper.tsx
perl -pi -e "s#'../../shared/ui/Stepper.js'#'./Stepper.js'#" $W/features/cart/CartPage.tsx
record A1-cart-stepper-copy-same-classes-minus-at-1
rm -- $W/features/cart/Stepper.tsx
git checkout -- $W/features/cart/CartPage.tsx
run B2-menu-card-add-solid $W/features/menu/ProductCard.tsx "\${buttonClass('quiet')} \${iconClass('bag-plus')}" "\${buttonClass()} \${iconClass('bag-plus')}"
run B3-builder-start-from-solid $W/features/bowl-builder/BowlBuilderPage.tsx "\${buttonClass('quiet')} pr-4 pl-1.75" "\${buttonClass()} pr-4 pl-1.75"
run B4-empty-cart-no-main-action $W/features/cart/CartPage.tsx "<Link className={\`\${buttonClass()} \${iconClass('arrow', 'after')}\`} to=\"/build\">" "<Link className={\`\${buttonClass('quiet')} \${iconClass('arrow', 'after')}\`} to=\"/build\">"
run C1-scroll-padding-too-small $W/features/bowl-builder/BowlBuilderPage.tsx 'max-lg:[html:has(&)]:scroll-pb-26' 'max-lg:[html:has(&)]:scroll-pb-6'
run H1-name-not-truncated $W/app/Header.tsx 'className="min-w-0 grow truncate text-sm' 'className="min-w-0 grow text-sm'
echo done
git status --short
