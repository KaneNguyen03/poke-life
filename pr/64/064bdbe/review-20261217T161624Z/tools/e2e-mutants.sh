#!/usr/bin/env bash
# usage: e2e-mutants.sh <id>[@b5d4447] ...  builds the web app with the mutant, runs e2e/header.spec.ts
# (the head's probe, or b5d4447's), reverts. Runs in the head clone.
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
PILL='ml-auto inline-flex rounded-full bg-surface-muted'
INNER='<div className="@container relative mx-auto flex max-w-page flex-wrap items-center gap-x-2.5 gap-y-2 px-gutter pt-2.5 pb-3 md:px-gutter-lg lg:gap-3 lg:py-3.5">'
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
    P4-sronly-link) sub $H "$INNER" "<a href=\"#main\" className=\"sr-only\">Skip to menu</a>
      $INNER" ;;
    P5-hidden-in-clip) wrap 'inline-flex min-w-0 overflow-hidden' '
        <a href="/later" className="hidden lg:inline-flex">Later</a>' ;;
    P6-nav-scroll) sub $H 'flex flex-auto flex-wrap items-center' 'flex flex-auto flex-wrap items-center overflow-x-auto' ;;
    P7-pill-clip) sub $H "$PILL" 'ml-auto inline-flex overflow-hidden rounded-full bg-surface-muted' ;;
    A2-overlay-div) sub $H "$INNER" "$INNER
        <div aria-hidden=\"true\" className=\"absolute inset-x-0 top-0 z-10 h-8\" />" ;;
    A3-label-cut-in-own-box) sub $H 'motion-press absolute top-5.75 right-gutter ml-2 inline-flex' 'motion-press absolute top-5.75 right-gutter ml-2 inline-flex max-w-14 overflow-hidden' ;;
    A6-pe-none-child) sub $H 'inline-block h-6.5 min-w-6.5 rounded-full' 'pointer-events-none inline-block h-6.5 min-w-6.5 rounded-full' ;;
    A7b-pe-none-signin) sub $H "<Link className={buttonClass('quiet')} to={signInPathFor(client.slot)}>" "<Link className={\`\${buttonClass('quiet')} pointer-events-none\`} to={signInPathFor(client.slot)}>" ;;
    A12a-square-bottom-cut-8px) sub $H "$PILL" 'ml-auto inline-flex h-9 items-start overflow-hidden bg-surface-muted' ;;
    A12b-square-right-cut-3px) sub $H "$PILL" 'ml-auto inline-flex max-w-[85px] overflow-hidden bg-surface-muted' ;;
    A12c-square-top-cut-8px) sub $H "$PILL" 'ml-auto inline-flex h-9 items-end overflow-hidden bg-surface-muted' ;;
    N2a-icon-only-signin) sub $H "<Link className={buttonClass('quiet')} to={signInPathFor(client.slot)}>
        {t('nav.signIn')}
      </Link>" "<Link className={\`\${buttonClass('quiet')} \${iconClass('arrow')} px-3\`} to={signInPathFor(client.slot)}>
        <span className=\"sr-only\">{t('nav.signIn')}</span>
      </Link>" ;;
    N2b-icon-only-signout) sub $H "        className={buttonClass('quiet')}
        onClick={() => {
          void client.logout().catch(() => undefined);
        }}
      >
        {t('nav.signOut')}" "        className={\`\${buttonClass('quiet')} \${iconClass('arrow')} px-3\`}
        onClick={() => {
          void client.logout().catch(() => undefined);
        }}
      >
        <span className=\"sr-only\">{t('nav.signOut')}</span>" ;;
    N2c-count-sronly-items) sub $H "          {count}
        </span>" "          {count}
        </span>
        <span className=\"sr-only\"> items in your cart</span>" ;;
    N2d-name-as-link) sub $H '      <span
        className="min-w-0 grow truncate' '      <a
        href="/orders"
        className="min-w-0 grow truncate'
        sub $H '        <span aria-hidden="true">{session.user.name}</span>
      </span>' '        <span aria-hidden="true">{session.user.name}</span>
      </a>' ;;
    V1-label-cut-vertically) sub $H "$BUILD_OPEN" "      <NavLink to=\"/build\" className={\`\${navLinkClass} !min-h-0 h-3 overflow-hidden\`}>
        {t('nav.build')}
      </NavLink>" ;;
    L1-opaque-inert-cover) sub $H "$INNER" "$INNER
        <div aria-hidden=\"true\" className=\"pointer-events-none absolute top-0 right-0 z-10 h-24 w-16 bg-surface\" />" ;;
    L2-svg-offscreen) sub $H '<BowlMark className="size-8 lg:size-9" />' '<BowlMark className="size-8 translate-x-[600px] lg:size-9" />' ;;
    A13-throw-mid-sample) sub $S "      const signedOut = await problemsByCell(page);" "      await page.evaluate(() => {
        const original = document.elementFromPoint.bind(document);
        let calls = 0;
        document.elementFromPoint = (x: number, y: number) => {
          calls += 1;
          if (calls === 5) throw new Error('probe threw');
          return original(x, y);
        };
      });
      const thrown = await headerProblems(page).catch((error: Error) => error.message.slice(0, 60));
      const left = await page.locator('header a[href=\"/\"]').evaluate((element) => element.getAttribute('style'));
      expect({ thrown, left }).toEqual({ thrown: 'expected', left: 'nothing' });
      const signedOut = await problemsByCell(page);" ;;
    *) echo "unknown $1"; return 1 ;;
  esac
}
for arg in "$@"; do
  id=${arg%@*}; probe=head; [ "$arg" != "$id" ] && probe=${arg#*@}
  apply "$id" || continue
  case $probe in
    b5d4447) git show b5d44475e564638c737f26ffefaffe272f52cf97:e2e/header.spec.ts > $S ;;
  esac
  name="$id-probe-$probe"
  git diff > "$L/$name.diff"
  npm run build -w @poke-life/web > "$L/$name-build.log" 2>&1 || { echo "$name build failed"; git checkout -q -- apps/web e2e; continue; }
  start=$(date +%s)
  timeout 900 npx --no-install playwright test e2e/header.spec.ts > "$L/$name.log" 2>&1
  rc=$?
  res=$(grep -E '^\s+[0-9]+ (passed|failed)' "$L/$name.log" | sed 's/^\s*//' | tr '\n' ' ')
  found=$(grep -oE '"[^"]*(cut off|covered by [^"]*|past the edge| / [^"]*)"' "$L/$name.log" | sort | uniq -c | sort -rn | head -12 | awk '{$1=$1};1' | cut -c1-90 | tr '\n' ';')
  err=$(grep -m1 -oE '(TypeError|Error): [^\n]{0,120}' "$L/$name.log" | head -n 1)
  echo "$name exit $rc | $(( $(date +%s) - start ))s | $res | $found ${err:+| $err}" | tee -a "$L/summary.txt"
  git checkout -q -- apps/web e2e
  [ -z "$(git status --porcelain)" ] || { echo "dirty after $name"; git status --porcelain; exit 1; }
done
npm run build -w @poke-life/web > /dev/null 2>&1; echo "rebuilt head web: exit $?"
