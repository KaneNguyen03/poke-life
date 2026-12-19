import json, re, subprocess, sys, time

CLONE = '<clone>'
W = 'apps/web/src/'
CP = W + 'features/admin/catalog/CatalogPage.tsx'
CA = W + 'features/admin/catalog/catalog-admin.ts'
UNIT = 'npm test -w @poke-life/web -- --reporter=dot'
E2E = 'npm run build -w @poke-life/web > /dev/null 2>&1 && npx playwright test e2e/catalog.spec.ts --reporter=line'
MUTANTS = [
    ('M2', 'unit', 'a demo admin gets the write controls: CatalogPage ignores sandboxId', CP,
     "readOnly={session.status !== 'signed-in' || session.user.sandboxId !== null}", "readOnly={session.status !== 'signed-in'}"),
    ('M19', 'unit', 'the sandbox check inverted', CP,
     "session.user.sandboxId !== null}", "session.user.sandboxId === null}"),
    ('M5', 'unit', 'an edit clears the tags it did not show', CP,
     "if (Array.isArray(value)) return value.join(', ');", 'if (Array.isArray(value)) return undefined;'),
    ('M6', 'unit', 'an edit makes an unavailable item available', CP,
     'defaultChecked={item?.isAvailable ?? true}', 'defaultChecked'),
    ('M13', 'unit', 'availability sends the current value', CA,
     'body: { isAvailable: !item.isAvailable },', 'body: { isAvailable: item.isAvailable },'),
    ('M18', 'unit', 'the catalog route moves to /admin/catalogue', W + 'app/routes.tsx',
     "path: 'catalog',", "path: 'catalogue',"),
    ('R1', 'unit', 'S1 reverted: a number field read with Number(text)', CA,
     'return /^\\d+$/.test(digits) ? Number(digits) : digits;', 'return Number(digits);'),
    ('R2', 'unit', 'S2 reverted: no data-autofocus on "Keep it"', CP,
     '          data-autofocus={archive || undefined}\n', ''),
    ('R3', 'unit', 'S3 reverted: the product sentence for every archive', CP,
     "'kind' in item\n                  ? 'admin.catalog.archiveBody'\n                  : 'admin.catalog.archiveIngredientBody',",
     "'admin.catalog.archiveBody',"),
    ('R4', 'unit', 'S4 reverted in the shared file: ApiError.from drops errors', W + 'shared/api/api-error.ts',
     'return new ApiError(response.status, code, totals, errors);', 'return new ApiError(response.status, code, totals);'),
    ('M4', 'e2e', 'the editor kcal does not follow the inputs', CP,
     'if (form) setKcal(recipeKcal(ingredients, recipeFrom(new FormData(form))));', 'if (form) setKcal(recipeKcal(ingredients, recipe));'),
    ('M7', 'e2e', 'a refused write clears the input (form.reset())', CP,
     '} else if (outcome) {\n      setErrors(', '} else if (outcome) {\n      form.reset();\n      setErrors('),
    ('M8', 'e2e', 'focus is lost after a save or an archive', CP, 'setFocus(id);', 'setFocus(null);'),
    ('M14', 'e2e', 'a double click on Save sends two writes', CP, 'if (pending.current) return null;', ''),
    ('M15', 'e2e', 'a refusal does not move focus to its field', CP,
     '      focusField(form, Object.keys(outcome.errors ?? {})[0]);\n', ''),
]

only = sys.argv[1:]
for mid, kind, what, path, old, new in MUTANTS:
    if only and mid not in only and kind not in only:
        continue
    src = open(f'{CLONE}/{path}').read()
    assert src.count(old) == 1, (mid, src.count(old))
    open(f'{CLONE}/{path}', 'w').write(src.replace(old, new))
    try:
        subprocess.run(['<scratch>/probe/waitload.sh'], stdout=subprocess.DEVNULL)
        t = time.time()
        p = subprocess.run(UNIT if kind == 'unit' else E2E, cwd=CLONE, shell=True, capture_output=True, text=True)
    finally:
        subprocess.run(['git', 'checkout', '--', path], cwd=CLONE, check=True)
    out = p.stdout + p.stderr
    if kind == 'unit':
        red = sorted({l.strip().split(' > ')[-1][:140] for l in out.splitlines() if ' FAIL ' in l or l.strip().startswith('FAIL')})
        summary = [l.strip() for l in out.splitlines() if 'Tests ' in l][-1:]
    else:
        red = sorted({re.sub(r'\s+\(.*$', '', l.split(' › ')[-1]).strip()[:140] for l in out.splitlines() if ' › ' in l and ('✘' in l or re.match(r'\s*\d+\) ', l))})
        summary = [l.strip() for l in out.splitlines() if re.search(r'\d+ (passed|failed|flaky)', l)][-3:]
    print(json.dumps({'id': mid, 'kind': kind, 'change': what, 'file': path, 'exit': p.returncode,
                      'status': 'killed' if p.returncode else 'SURVIVED', 'red': red, 'summary': summary,
                      'secs': round(time.time() - t)}, ensure_ascii=False), flush=True)
assert subprocess.run(['git', 'diff', '--quiet'], cwd=CLONE).returncode == 0, 'clone not clean'
