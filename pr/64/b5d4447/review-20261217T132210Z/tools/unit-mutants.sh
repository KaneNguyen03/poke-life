#!/usr/bin/env bash
# usage: unit-mutants.sh <id> ...  places a bare shadow class (or a harmless form), runs theme.test.ts, reverts
set -u
C=<scratch>/clone
L=<scratch>/logs/mutants-unit
mkdir -p "$L"
cd "$C" || exit 1
W=apps/web/src
sub() {
  python3 -c 'import sys; p,o,n=sys.argv[1:4]; s=open(p).read(); assert o in s, ("missing", p, o); open(p,"w").write(s.replace(o,n,1))' "$1" "$2" "$3"
}
created=()
apply() {
  case "$1" in
    B3) sub $W/features/bowl-builder/BowlBuilderPage.tsx "className={\`\${buttonClass('quiet')} pr-4 pl-1.75" "className={\`\${buttonClass()} pr-4 pl-1.75" ;;
    B4) sub $W/features/cart/CartPage.tsx "<Link className={\`\${buttonClass()} \${iconClass('arrow', 'after')}\`} to=\"/build\">" "<Link className={\`\${buttonClass('quiet')} \${iconClass('arrow', 'after')}\`} to=\"/build\">" ;;
    A1) sed 's/disabled={count <= 1}/disabled={count < 1}/' $W/shared/ui/Stepper.tsx > $W/features/cart/StepperCopy.tsx; created+=($W/features/cart/StepperCopy.tsx)
        sub $W/features/cart/CartPage.tsx "import { Stepper } from '../../shared/ui/Stepper.js';" "import { Stepper } from './StepperCopy.js';"
        sub $W/features/cart/StepperCopy.tsx "from './Icon.js'" "from '../../shared/ui/Icon.js'" ;;
    G1-hover) sub $W/shared/ui/classes.ts "shadow-(--shadow-md) hover:shadow-(--shadow-lg)'," "shadow-(--shadow-md) hover:shadow-lg'," ;;
    G2-md) sub $W/features/auth/AuthForm.tsx "p-6 shadow-(--shadow-sm)" "p-6 shadow-(--shadow-sm) md:shadow-md" ;;
    G3-bang-prefix) sub $W/app/Shell.tsx "shadow-(--shadow-lg) focus:not-sr-only" "!shadow-lg focus:not-sr-only" ;;
    G3-bang-suffix) sub $W/app/Shell.tsx "shadow-(--shadow-lg) focus:not-sr-only" "shadow-lg! focus:not-sr-only" ;;
    G4-template) sub $W/features/menu/ProductCard.tsx "card: \`\${cardClass('side')} flex-wrap" "card: \`\${cardClass('side')} shadow-sm flex-wrap" ;;
    G5-helper) printf "\nexport const raisedClass = (extra: string): string => ['rounded-lg', 'shadow-lg', extra].join(' ');\n" >> $W/shared/ui/classes.ts ;;
    G6-apply) printf "\n@layer components {\n  .raised {\n    @apply shadow-md;\n  }\n}\n" >> $W/app/theme.css ;;
    G7-js) printf "export const raised = 'rounded-lg shadow-md';\n" > $W/shared/ui/raised.js; created+=($W/shared/ui/raised.js) ;;
    G7-jsx) printf "export const Raised = () => <div className=\"shadow-md\" />;\n" > $W/shared/ui/Raised.jsx; created+=($W/shared/ui/Raised.jsx) ;;
    G7-html) sub apps/web/index.html "<body" "<body class=\"shadow-md\"" ;;
    G7-md) printf "# Notes\n\nUse shadow-md here.\n" > apps/web/NOTES.md; created+=(apps/web/NOTES.md) ;;
    G7-public-svg) printf '<svg xmlns="http://www.w3.org/2000/svg" class="shadow-md"></svg>\n' > apps/web/public/probe.svg; created+=(apps/web/public/probe.svg) ;;
    G8-modifier) sub $W/features/auth/AuthForm.tsx "p-6 shadow-(--shadow-sm)" "p-6 shadow-sm/50" ;;
    G9-photo) sub $W/shared/ui/ProductPhoto.tsx "shadow-(--shadow-photo)" "shadow-photo" ;;
    G10-bar) sub $W/features/bowl-builder/BowlBuilderPage.tsx "shadow-(--shadow-bar)" "shadow-bar" ;;
    G11-hash-name) printf "export const odd = 'shadow-md';\n" > "$W/shared/ui/odd#name.ts"; created+=("$W/shared/ui/odd#name.ts") ;;
    G12-nul-file) printf "export const withNul = 'shadow-md';\n// \0\n" > $W/shared/ui/withnul.ts; created+=($W/shared/ui/withnul.ts) ;;
    G13-ignored-dist) mkdir -p apps/web/dist/probe; printf "x='shadow-md'\n" > apps/web/dist/probe/bundle.js; created+=(apps/web/dist/probe/bundle.js) ;;
    G14-untracked-build) mkdir -p apps/web/dist-local; printf "const c='rounded-xl shadow-md';\n" > apps/web/dist-local/index.js; created+=(apps/web/dist-local/index.js) ;;
    N-harmless) printf "export const harmless = [\n  'drop-shadow-md',\n  'inset-shadow-sm',\n  'text-shadow-lg',\n  'shadow-none',\n  'shadow-[0_1px_2px_rgb(92_52_24/0.1)]',\n  'shadow-brand',\n  'shadow-(--shadow-md)',\n  'hover:shadow-(--shadow-lg)',\n  'shadow-(color:--color-brand)',\n  'var(--shadow-md)',\n  '--shadow-photo',\n];\n" > $W/shared/ui/harmless.ts; created+=($W/shared/ui/harmless.ts) ;;
    *) echo "unknown $1"; return 1 ;;
  esac
}
for id in "$@"; do
  created=()
  apply "$id" || continue
  { git diff --stat; git diff; for f in "${created[@]}"; do echo "+++ created $f"; head -c 400 "$f"; done; } > "$L/$id.diff"
  case "$id" in
    B3) files="src/features/bowl-builder/BowlBuilderPage.test.tsx" ;;
    B4|A1) files="src/features/cart/CartPage.test.tsx" ;;
    *) files="src/app/theme.test.ts" ;;
  esac
  (cd apps/web && timeout 600 npx --no-install vitest run $files) > "$L/$id.log" 2>&1
  rc=$?
  fails=$(grep -E '^\s*(×|FAIL)' "$L/$id.log" | sed 's/^\s*//' | sort -u | head -4 | cut -c1-150 | tr '\n' ';')
  named=$(grep -oE '"[^"]+: shadow-[a-z]+[!/0-9]*"' "$L/$id.log" | sort -u | tr '\n' ' ')
  summary=$(grep -E '^\s+Tests ' "$L/$id.log" | tail -n 1 | sed 's/^\s*//')
  echo "$id exit $rc | $summary | $named | $fails" | tee -a "$L/summary.txt"
  git checkout -q -- apps/web
  for f in "${created[@]}"; do rm -f -- "$C/$f"; done
  [ -d apps/web/dist/probe ] && rmdir apps/web/dist/probe
  [ -d apps/web/dist-local ] && rmdir apps/web/dist-local
  [ -z "$(git status --porcelain)" ] || { echo "dirty after $id"; git status --porcelain; exit 1; }
done
