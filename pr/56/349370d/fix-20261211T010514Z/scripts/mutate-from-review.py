import json, subprocess, sys, pathlib, re

clone = pathlib.Path(sys.argv[1])
out = pathlib.Path(sys.argv[2])
only = sys.argv[3].split(',') if len(sys.argv) > 3 else None
T = 'apps/web/src/app/theme.css'
H = 'apps/web/src/app/Header.tsx'
F = 'apps/web/src/shared/ui/Field.tsx'

M = [
  ('M01', 'plan case: light --color-muted #6b5a4e -> #8c7b6f', T, '  --color-muted: #6b5a4e;', '  --color-muted: #8c7b6f;'),
  ('M02', 'one step below: light --color-line-strong #947f6c -> #988370 (2.96:1 on brand-soft)', T, '  --color-line-strong: #947f6c;', '  --color-line-strong: #988370;'),
  ('M03', 'dark value deleted: dark --color-danger-soft', T, '    --color-danger-soft: #4a1e1a;\n', ''),
  ('M04', 'colour token renamed in light and dark: --color-surface-muted -> --color-surface-mute', T, None, ('re', r'--color-surface-muted:', '--color-surface-mute:')),
  ('M05', 'non-colour token renamed: --radius-xl -> --radius-xxl', T, '  --radius-xl: 32px;', '  --radius-xxl: 32px;'),
  ('M06', 'non-colour token value changed: --text-sm 0.875rem -> 0.75rem', T, '  --text-sm: 0.875rem;', '  --text-sm: 0.75rem;'),
  ('M07', 'remote url( lower case', T, '    color: var(--color-ink);\n', "    color: var(--color-ink);\n    background-image: url(https://example.com/paper.png);\n"),
  ('M08', 'remote URL( upper case, quoted, spaced', T, '    color: var(--color-ink);\n', '    color: var(--color-ink);\n    BACKGROUND-IMAGE: URL( "HTTPS://EXAMPLE.COM/PAPER.PNG" );\n'),
  ('M09', 'protocol-relative url(//...)', T, '    color: var(--color-ink);\n', "    color: var(--color-ink);\n    background-image: url('//example.com/paper.png');\n"),
  ('M10', 'non-SVG data: URL', T, '    color: var(--color-ink);\n', "    color: var(--color-ink);\n    background-image: url('data:image/png;base64,iVBORw0KGgo=');\n"),
  ('M11', '/fonts/../x added', T, '    color: var(--color-ink);\n', "    color: var(--color-ink);\n    background-image: url('/fonts/../x.png');\n"),
  ('M12', '/fonts/../ path replacing a real font src', T, "url('/fonts/fraunces-latin-100_900.woff2')", "url('/fonts/../fonts/fraunces-latin-100_900.woff2')"),
  ('M13', 'remote @import by string (no url()), e.g. Google Fonts', T, "@import 'tailwindcss';\n", "@import 'tailwindcss';\n@import 'https://fonts.googleapis.com/css2?family=Fraunces&display=swap';\n"),
  ('M14', 'font weight swapped: Be Vietnam Pro latin 500 <-> 600 files', T, None, ('swap', "src: url('/fonts/be-vietnam-pro-latin-500.woff2')", "src: url('/fonts/be-vietnam-pro-latin-600.woff2')")),
  ('M15', 'focus ring removed', T, ':focus-visible {\n  outline: 3px solid var(--color-focus);\n  outline-offset: 3px;\n}\n', ''),
  ('M16', 'colour overridden outside @theme: :root { --color-muted: #8c7b6f } in @layer base', T, '  :root {\n    color-scheme: light dark;\n  }', '  :root {\n    color-scheme: light dark;\n    --color-muted: #8c7b6f;\n  }'),
  ('M17', 'press scale moved outside the reduced-motion guard', T, '    &:active:not(:disabled, [aria-disabled=\'true\']) {\n      transform: scale(0.98);\n    }\n  }\n}', '  }\n  &:active:not(:disabled, [aria-disabled=\'true\']) {\n    transform: scale(0.98);\n  }\n}'),
  ('M18', "cart link's aria-live/aria-atomic moved to its count (before data-testid)", H, None, ('cart-live', '', '')),
  ('M19', "cart link's aria-live/aria-atomic moved to its count (after data-testid)", H, None, ('cart-live-after', '', '')),
  ('M20', 'header control shrunk under 44 px: language buttons min-h-11 min-w-11 -> min-h-10 min-w-10', H, 'className="motion-press min-h-11 min-w-11 ', 'className="motion-press min-h-10 min-w-10 '),
  ('M21', 'header control shrunk under 44 px: nav links min-h-11 -> min-h-9', H, "'relative inline-flex min-h-11 items-center", "'relative inline-flex min-h-9 items-center"),
  ('M22', "buttonClass's primary renamed to main in the variant map only", F, "  primary: 'border-transparent", "  main: 'border-transparent"),
  ('M27', "buttonClass's primary renamed to main everywhere in Field.tsx", F, None, ('re', r"\bprimary\b", 'main')),
  ('M23', "header Sign in back to primary (§7.4.1 quiet)", H, "<Link className={buttonClass('quiet')} to={signInPathFor(client.slot)}>", "<Link className={buttonClass()} to={signInPathFor(client.slot)}>"),
  ('M24', 'language buttons lose lang', H, None, ('re', r"\n\s*lang=\{option\}", '')),
  ('M25', 'Field error loses aria-invalid', F, 'aria-invalid={error ? true : undefined}', ''),
  ('M26', 'wordmark bowl mark put back inside the link', H, None, ('mark-in-link', '', '')),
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
  if mid in ('M22', 'M27', 'M13'):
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
