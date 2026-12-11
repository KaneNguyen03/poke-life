import json, subprocess, sys, pathlib, re

clone = pathlib.Path(sys.argv[1])
out = pathlib.Path(sys.argv[2])
only = sys.argv[3].split(',') if len(sys.argv) > 3 else None
T = 'apps/web/src/app/theme.css'
H = 'apps/web/src/app/Header.tsx'
F = 'apps/web/src/shared/ui/Field.tsx'

M = [
  ('M05', 'non-colour token renamed: --radius-xl -> --radius-xxl', T, '  --radius-xl: 32px;', '  --radius-xxl: 32px;'),
  ('M06', 'non-colour token value changed: --text-sm 0.875rem -> 0.75rem', T, '  --text-sm: 0.875rem;', '  --text-sm: 0.75rem;'),
  ('M14', 'font weight swapped: Be Vietnam Pro latin 500 <-> 600 files', T, None, ('swap', "src: url('/fonts/be-vietnam-pro-latin-500.woff2')", "src: url('/fonts/be-vietnam-pro-latin-600.woff2')")),
  ('M15', 'focus ring removed', T, ':focus-visible {\n  outline: 3px solid var(--color-focus);\n  outline-offset: 3px;\n}\n', ''),
  ('M16', 'colour overridden outside @theme: :root { --color-muted: #8c7b6f } in @layer base', T, '  :root {\n    color-scheme: light dark;\n  }', '  :root {\n    color-scheme: light dark;\n    --color-muted: #8c7b6f;\n  }'),
  ('M17', 'press scale moved outside the reduced-motion guard', T, '    &:active:not(:disabled, [aria-disabled=\'true\']) {\n      transform: scale(0.98);\n    }\n  }\n}', '  }\n  &:active:not(:disabled, [aria-disabled=\'true\']) {\n    transform: scale(0.98);\n  }\n}'),
  ('M18', "cart link's aria-live/aria-atomic moved to its count (before data-testid)", H, None, ('cart-live', '', '')),
  ('M24', 'language buttons lose lang', H, None, ('re', r"\n\s*lang=\{option\}", '')),
  ('M28', 'default token deleted: --spacing', T, '  --spacing: 0.25rem;\n', ''),
  ('M29', 'default token changed: --font-weight-semibold 600 -> 650', T, '  --font-weight-semibold: 600;', '  --font-weight-semibold: 650;'),
  ('M30', 'token in theme.css only: --radius-2xl added', T, '  --radius-full: 9999px;', '  --radius-full: 9999px;\n  --radius-2xl: 40px;'),
  ('M31', 'token in tokens.css only: --radius-2xl added to the reference', 'docs/design/market-table/tokens.css', '  --radius-full: 9999px;', '  --radius-full: 9999px;\n  --radius-2xl: 40px;'),
  ('M32', 'one-row header width --breakpoint-xl 75rem -> 80rem', T, '  --breakpoint-xl: 75rem;', '  --breakpoint-xl: 80rem;'),
  ('M33', 'food token value changed: --color-food-salmon -> #000000', T, '  --color-food-salmon: #f07f4f;', '  --color-food-salmon: #000000;'),
  ('M34', 'unicode-range swapped between Be Vietnam Pro 400 latin and vietnamese', T, None, ('ur-swap', 'be-vietnam-pro-vietnamese-400.woff2', 'be-vietnam-pro-latin-400.woff2')),
  ('M35', 'font-display swap -> block on the first face', T, None, ('re1', r'font-display: swap;', 'font-display: block;')),
  ('M36', 'a second top-level rule removes the ring on buttons', T, ':focus-visible {\n  outline: 3px solid var(--color-focus);\n  outline-offset: 3px;\n}\n', ':focus-visible {\n  outline: 3px solid var(--color-focus);\n  outline-offset: 3px;\n}\nbutton:focus-visible {\n  outline: none;\n}\n'),
  ('M37', 'unguarded transition-colors class on the nav links (Header.tsx)', H, "'relative inline-flex min-h-11 items-center", "'relative inline-flex min-h-11 items-center transition-colors"),
  ('M38', 'English cart breakpoint @max-[17.75rem] -> @max-[10rem]', H, '@max-[17.75rem]:static', '@max-[10rem]:static'),
  ('M39', 'Vietnamese cart breakpoint removed', H, ' [:root:lang(vi)_&]:@max-[22.25rem]:static', ''),
  ('M40', 'nav flex-wrap removed', H, '<nav className="flex flex-auto flex-wrap items-center', '<nav className="flex flex-auto items-center'),
  ('M41', 'xl:flex-nowrap restored on the header row', H, 'lg:gap-3 lg:py-3.5">', 'lg:gap-3 lg:py-3.5 xl:flex-nowrap">'),
  ('M42', 'a second @theme block sets --color-muted #8c7b6f', T, '@custom-variant can-hover', '@theme {\n  --color-muted: #8c7b6f;\n}\n\n@custom-variant can-hover'),
]

def apply(path, old, new):
  p = clone / path
  s = p.read_text()
  if old is not None:
    assert s.count(old) == 1, f'{path}: expected one match of {old!r}, found {s.count(old)}'
    s = s.replace(old, new)
  else:
    kind, a, b = new
    if kind == 're':
      s2, n = re.subn(a, b, s)
      assert n >= 1, f'no match {a}'
      s = s2
    elif kind == 're1':
      s2, n = re.subn(a, b, s, count=1)
      assert n == 1
      s = s2
    elif kind == 'ur-swap':
      faces = list(re.finditer(r'@font-face \{[^}]*\}', s))
      fa = [f for f in faces if a in f.group(0)][0]
      fb = [f for f in faces if b in f.group(0)][0]
      ura = re.search(r'unicode-range:[^;]*;', fa.group(0)).group(0)
      urb = re.search(r'unicode-range:[^;]*;', fb.group(0)).group(0)
      s = s.replace(fa.group(0), '@@FA@@').replace(fb.group(0), '@@FB@@')
      s = s.replace('@@FA@@', fa.group(0).replace(ura, urb)).replace('@@FB@@', fb.group(0).replace(urb, ura))
    elif kind == 'swap':
      assert s.count(a) == 1 and s.count(b) == 1
      s = s.replace(a, '@@A@@').replace(b, a).replace('@@A@@', b)
    elif kind == 'cart-live':
      old_link = '        aria-live="polite"\n        aria-atomic="true"\n        className={`${iconClass'
      assert s.count(old_link) == 1
      s = s.replace(old_link, '        className={`${iconClass')
      old_span = '        <span\n          className={`inline-block h-6.5'
      assert s.count(old_span) == 1
      s = s.replace(old_span, '        <span\n          aria-live="polite"\n          aria-atomic="true"\n          className={`inline-block h-6.5')
    elif kind == 'cart-live-after':
      old_link = '        aria-live="polite"\n        aria-atomic="true"\n        className={`${iconClass'
      assert s.count(old_link) == 1
      s = s.replace(old_link, '        className={`${iconClass')
      old = '          data-testid="cart-count"\n        >'
      assert s.count(old) == 1
      s = s.replace(old, '          data-testid="cart-count"\n          aria-live="polite"\n          aria-atomic="true"\n        >')
    elif kind == 'mark-in-link':
      a1 = '            <BowlMark className="size-8 lg:size-9" />\n            <Link'
      assert s.count(a1) == 1
      s = s.replace(a1, '            <Link')
      a2 = '            >\n              {t(\'app.name\')}'
      assert s.count(a2) == 1
      s = s.replace(a2, '            >\n              <BowlMark className="size-8 lg:size-9" />\n              {t(\'app.name\')}')
  p.write_text(s)

results = []
for mid, what, path, old, new in M:
  if only and mid not in only:
    continue
  log = out / f'{mid}.txt'
  try:
    apply(path, old, new)
  except AssertionError as e:
    results.append({'id': mid, 'what': what, 'result': f'NOT APPLIED: {e}'})
    subprocess.run(['git', '-C', str(clone), 'checkout', '--', path])
    continue
  diff = subprocess.run(['git', '-C', str(clone), 'diff', '--', path], capture_output=True, text=True).stdout
  cmd = ['npx', 'vitest', 'run']
  r = subprocess.run(cmd, cwd=clone / 'apps/web', capture_output=True, text=True)
  text = re.sub(r'\x1b\[[0-9;]*m', '', r.stdout + r.stderr)
  failed = sorted(set(re.findall(r'^\s*(?:×|FAIL)\s+(.+?)(?:\s+\d+ms)?$', text, re.M)))
  summary = [l.strip() for l in text.splitlines() if re.match(r'\s*(Test Files|Tests)\s', l)]
  extra = ''
  if False:
    if mid in ('M22', 'M27'):
      tc = subprocess.run(['npx', 'tsc', '--noEmit', '-p', 'tsconfig.json'], cwd=clone / 'apps/web', capture_output=True, text=True)
      extra = f'\n$ (apps/web) npx tsc --noEmit -p tsconfig.json\n{tc.stdout[-1500:]}{tc.stderr[-500:]}exit={tc.returncode}\n'
    else:
      b = subprocess.run(['npx', 'vite', 'build', '--outDir', str(out / 'm13-dist')], cwd=clone / 'apps/web', capture_output=True, text=True)
      css = ''
      for f in (out / 'm13-dist' / 'assets').glob('*.css'):
        css = f.read_text()
      hit = [m for m in re.findall(r'@import[^;]*;', css)]
      extra = f'\n$ (apps/web) npx vite build --outDir <out>/m13-dist\nexit={b.returncode}\n@import rules in the built CSS: {hit}\n'
  log.write_text(f'{mid}: {what}\n{diff}\n$ (apps/web) npx vitest run\nexit={r.returncode}\n' + '\n'.join(summary) + '\nfailing:\n' + '\n'.join(failed[:40]) + extra + '\n\n--- tail ---\n' + text[-3000:])
  subprocess.run(['git', '-C', str(clone), 'checkout', '--', path])
  results.append({'id': mid, 'what': what, 'exit': r.returncode, 'result': 'killed' if r.returncode else 'SURVIVED', 'summary': summary, 'failing': failed[:6], 'extra': extra.strip()[:400]})
  print(mid, results[-1]['result'], summary, flush=True)

prev = []
jp = out / 'mutations.json'
if jp.exists():
  prev = [x for x in json.loads(jp.read_text()) if x['id'] not in {r['id'] for r in results}]
jp.write_text(json.dumps(sorted(prev + results, key=lambda x: x['id']), indent=1, ensure_ascii=False))
st = subprocess.run(['git', '-C', str(clone), 'status', '--short'], capture_output=True, text=True).stdout
print('git status after:', st or 'clean')
