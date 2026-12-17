#!/usr/bin/env bash
# usage: e2e-mutants.sh <id>[@a094b23|@main] ...  builds the web app with the mutant, runs
# e2e/header.spec.ts with the head's probe (or a094b23's / main's), reverts. Runs in the head clone.
set -u
C=<scratch>/clone
L=<scratch>/logs/mutants-e2e
mkdir -p "$L"
cd "$C" || exit 1
H=apps/web/src/app/Header.tsx
S=e2e/header.spec.ts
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
    A1-badge-covers) sub $H 'pointer-events-none -mt-1 ml-10' '-mt-1 ml-10' ;;
    A2-overlay-div) sub $H '<div className="@container relative mx-auto flex max-w-page flex-wrap items-center gap-x-2.5 gap-y-2 px-gutter pt-2.5 pb-3 md:px-gutter-lg lg:gap-3 lg:py-3.5">' '<div className="@container relative mx-auto flex max-w-page flex-wrap items-center gap-x-2.5 gap-y-2 px-gutter pt-2.5 pb-3 md:px-gutter-lg lg:gap-3 lg:py-3.5">
        <div aria-hidden="true" className="absolute inset-x-0 top-0 z-10 h-8" />' ;;
    A3-label-cut-in-own-box) sub $H 'motion-press absolute top-5.75 right-gutter ml-2 inline-flex' 'motion-press absolute top-5.75 right-gutter ml-2 inline-flex max-w-14 overflow-hidden' ;;
    A4-narrow-right-cut) sub $H "$BUILD_OPEN" "      <span className=\"inline-flex overflow-hidden\">
      <NavLink to=\"/build\" className={\`\${navLinkClass} -mr-2\`}>
        {t('nav.build')}
      </NavLink>
      </span>" ;;
    A5a-bottom-cut) wrap 'inline-flex h-9 items-start overflow-hidden' ;;
    A5b-top-cut) wrap 'inline-flex h-9 items-end overflow-hidden' ;;
    A6-pe-none-child) sub $H 'inline-block h-6.5 min-w-6.5 rounded-full' 'pointer-events-none inline-block h-6.5 min-w-6.5 rounded-full' ;;
    A7-pe-none-self) sub $H 'motion-press min-h-11 min-w-11 cursor-pointer rounded-full px-2.5' 'motion-press min-h-11 min-w-11 cursor-pointer rounded-full px-2.5 aria-pressed:pointer-events-none' ;;
    A8-no-checkvisibility) sub $S "test.describe(" "test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    delete (Element.prototype as { checkVisibility?: unknown }).checkVisibility;
  });
});

test.describe(" ;;
    A9-scrolled) sub $S "      found[\`\${language} \${String(width)} px \${textSize}\`] = await headerProblems(page);" "      await page.evaluate(() => { window.scrollTo(0, 30); });
      found[\`\${language} \${String(width)} px \${textSize}\`] = await headerProblems(page);
      await page.evaluate(() => { window.scrollTo(0, 0); });" ;;
    A7b-pe-none-signin) sub $H "<Link className={buttonClass('quiet')} to={signInPathFor(client.slot)}>" "<Link className={\`\${buttonClass('quiet')} pointer-events-none\`} to={signInPathFor(client.slot)}>" ;;
    A10a-pill-bottom-cut-8px) sub $H 'ml-auto inline-flex rounded-full bg-surface-muted' 'ml-auto inline-flex h-9 items-start overflow-hidden rounded-full bg-surface-muted' ;;
    A10b-pill-top-cut-8px) sub $H 'ml-auto inline-flex rounded-full bg-surface-muted' 'ml-auto inline-flex h-9 items-end overflow-hidden rounded-full bg-surface-muted' ;;
    A11a-pill-right-cut-3px) sub $H 'ml-auto inline-flex rounded-full bg-surface-muted' 'ml-auto inline-flex max-w-[85px] overflow-hidden rounded-full bg-surface-muted' ;;
    A11b-pill-right-cut-6px) sub $H 'ml-auto inline-flex rounded-full bg-surface-muted' 'ml-auto inline-flex max-w-[82px] overflow-hidden rounded-full bg-surface-muted' ;;
    A12a-square-bottom-cut-8px) sub $H 'ml-auto inline-flex rounded-full bg-surface-muted' 'ml-auto inline-flex h-9 items-start overflow-hidden bg-surface-muted' ;;
    A12b-square-right-cut-3px) sub $H 'ml-auto inline-flex rounded-full bg-surface-muted' 'ml-auto inline-flex max-w-[85px] overflow-hidden bg-surface-muted' ;;
    A12c-square-top-cut-8px) sub $H 'ml-auto inline-flex rounded-full bg-surface-muted' 'ml-auto inline-flex h-9 items-end overflow-hidden bg-surface-muted' ;;
    *) echo "unknown $1"; return 1 ;;
  esac
}
for arg in "$@"; do
  id=${arg%@*}; probe=head; [ "$arg" != "$id" ] && probe=${arg#*@}
  apply "$id" || continue
  case $probe in
    a094b23) git show a094b23fb494e76f505d7c7a3454382fd89d25d0:e2e/header.spec.ts > $S ;;
    main) git show origin/main:e2e/header.spec.ts > $S ;;
    edge) python3 <scratch>/tools/edge-probe.py $S || { echo 'edge patch failed'; exit 1; } ;;
  esac
  name="$id-probe-$probe"
  git diff > "$L/$name.diff"
  npm run build -w @poke-life/web > "$L/$name-build.log" 2>&1 || { echo "$name build failed"; git checkout -q -- apps/web e2e; continue; }
  start=$(date +%s)
  timeout 900 npx --no-install playwright test e2e/header.spec.ts > "$L/$name.log" 2>&1
  rc=$?
  res=$(grep -E '^\s+[0-9]+ (passed|failed)' "$L/$name.log" | sed 's/^\s*//' | tr '\n' ' ')
  found=$(grep -oE '"[^"]*(cut off|past the edge| / [^"]*)"' "$L/$name.log" | sort | uniq -c | sort -rn | head -12 | awk '{$1=$1};1' | cut -c1-90 | tr '\n' ';')
  err=$(grep -m1 -oE '(TypeError|Error): [^\n]{0,120}' "$L/$name.log" | head -n 1)
  echo "$name exit $rc | $(( $(date +%s) - start ))s | $res | $found ${err:+| $err}" | tee -a "$L/summary.txt"
  git checkout -q -- apps/web e2e
  [ -z "$(git status --porcelain)" ] || { echo "dirty after $name"; git status --porcelain; exit 1; }
done
npm run build -w @poke-life/web > /dev/null 2>&1; echo "rebuilt head web: exit $?"
