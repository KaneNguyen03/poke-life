#!/usr/bin/env bash
# usage: e2e-mutants.sh <id>[@main] ...   builds the web app with the mutant, runs e2e/header.spec.ts
# (the head's probe, or main's probe with @main), reverts. Runs in the head clone.
set -u
C=<scratch>/clone
L=<scratch>/logs/mutants-e2e
mkdir -p "$L"
cd "$C" || exit 1
H=apps/web/src/app/Header.tsx
sub() {
  python3 -c 'import sys; p,o,n=sys.argv[1:4]; s=open(p).read(); assert o in s, ("missing", p, o); open(p,"w").write(s.replace(o,n,1))' "$1" "$2" "$3"
}
BUILD_OPEN='      <NavLink to="/build" className={navLinkClass}>
        {t('"'"'nav.build'"'"')}
      </NavLink>'
wrap() { sub $H "$BUILD_OPEN" "      <span className=\"$1\">
$BUILD_OPEN${2:-}
      </span>"; }
apply() {
  case "$1" in
    head) ;;
    M43) sub $H 'flex flex-auto flex-wrap items-center' 'flex flex-auto overflow-hidden items-center' ;;
    M40) sub $H 'flex flex-auto flex-wrap items-center' 'flex flex-auto items-center' ;;
    M38) sub $H '@max-[17.75rem]:static' '@max-[10rem]:static' ;;
    M39) sub $H ' [:root:lang(vi)_&]:@max-[22.25rem]:static' '' ;;
    M41) sub $H 'pointer-events-none -mt-1 ml-10' 'pointer-events-none -mt-8 ml-10' ;;
    M44) sub $H '"flex min-w-0 basis-full flex-wrap' '"flex basis-full flex-wrap' ;;
    P1-gone) wrap 'inline-flex w-0 overflow-hidden' ;;
    P2a-vertical-hidden) wrap 'inline-flex h-4 overflow-y-hidden' ;;
    P2b-vertical-clip) wrap 'inline-flex h-4 overflow-y-clip' ;;
    P4-sronly-link) sub $H '<div className="@container relative mx-auto' '<a href="#main" className="sr-only">Skip to menu</a>
      <div className="@container relative mx-auto' ;;
    P5-hidden-in-clip) wrap 'inline-flex min-w-0 overflow-hidden' '
        <a href="/later" className="hidden lg:inline-flex">Later</a>' ;;
    P6-nav-scroll) sub $H 'flex flex-auto flex-wrap items-center' 'flex flex-auto flex-wrap items-center overflow-x-auto' ;;
    P7-pill-clip) sub $H 'ml-auto inline-flex rounded-full bg-surface-muted' 'ml-auto inline-flex overflow-hidden rounded-full bg-surface-muted' ;;
    *) echo "unknown $1"; return 1 ;;
  esac
}
for arg in "$@"; do
  id=${arg%@main}; probe=head; [ "$arg" != "$id" ] && probe=main
  apply "$id" || continue
  [ $probe = main ] && git show origin/main:e2e/header.spec.ts > e2e/header.spec.ts
  name="$id-probe-$probe"
  git diff > "$L/$name.diff"
  npm run build -w @poke-life/web > "$L/$name-build.log" 2>&1 || { echo "$name build failed"; git checkout -q -- apps/web e2e; continue; }
  timeout 900 npx --no-install playwright test e2e/header.spec.ts > "$L/$name.log" 2>&1
  rc=$?
  res=$(grep -E '^\s+[0-9]+ (passed|failed)' "$L/$name.log" | sed 's/^\s*//' | tr '\n' ' ')
  found=$(grep -oE '"[^"]*(cut off|past the edge| / [^"]*)"' "$L/$name.log" | sort | uniq -c | sort -rn | head -12 | awk '{$1=$1};1' | tr '\n' ';')
  echo "$name exit $rc | $res | $found" | tee -a "$L/summary.txt"
  git checkout -q -- apps/web e2e
  [ -z "$(git status --porcelain)" ] || { echo "dirty after $name"; git status --porcelain; exit 1; }
done
npm run build -w @poke-life/web > /dev/null 2>&1; echo "rebuilt head web: exit $?"
