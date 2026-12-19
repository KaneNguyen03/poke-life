import re
import subprocess
import sys

ROOT = '<repo>/'
W = 'apps/web/src/'
CP = W + 'features/admin/catalog/CatalogPage.tsx'
CA = W + 'features/admin/catalog/catalog-admin.ts'
PAGE_TEST = W + 'features/admin/catalog/CatalogPage.test.tsx'
LOGIC_TEST = W + 'features/admin/catalog/catalog-admin.test.ts'
ROUTES_TEST = W + 'app/routes.test.tsx'
E2E = 'e2e'

MUTANTS = [
    ('M2', 'a demo admin gets the write controls (CatalogPage ignores sandboxId)', CP,
     "readOnly={session.status !== 'signed-in' || session.user.sandboxId !== null}",
     "readOnly={session.status !== 'signed-in'}", PAGE_TEST),
    ('M19', 'the sandbox check inverted', CP,
     'session.user.sandboxId !== null}', 'session.user.sandboxId === null}', PAGE_TEST),
    ('M5', 'an edit clears the tags it did not show (array values not prefilled)', CP,
     "if (Array.isArray(value)) return value.join(', ');", 'if (Array.isArray(value)) return undefined;', PAGE_TEST),
    ('M6', 'an edit makes an unavailable item available (checkbox always checked)', CP,
     'defaultChecked={item?.isAvailable ?? true}', 'defaultChecked', PAGE_TEST),
    ('M13', 'availability sends the current value, not its opposite', CA,
     'body: { isAvailable: !item.isAvailable },', 'body: { isAvailable: item.isAvailable },', LOGIC_TEST),
    ('M18', 'the catalog route moves to /admin/catalogue', W + 'app/routes.tsx',
     "path: 'catalog',", "path: 'catalogue',", ROUTES_TEST),
    ('S1-red', 'a price read with Number(text) again', CA,
     "return /^\\d+$/.test(digits) ? Number(digits) : digits;", 'return Number(text);', LOGIC_TEST),
    ('S2-red', 'no autofocus mark on "Keep it"', CP,
     'data-autofocus={archive || undefined}', '', PAGE_TEST),
    ('S3-red', 'every archive shows the product sentence', CP,
     "                  : 'admin.catalog.archiveIngredientBody',",
     "                  : 'admin.catalog.archiveBody',", PAGE_TEST),
    ('S4-red-a', 'a refused recipe marks no field', CA,
     'return item ? [[`${PORTIONS}${item.ingredientId}`, \'admin.catalog.invalid.archived\']] : [];',
     'return [];', LOGIC_TEST),
    ('S4-red-b', "ApiError.from drops the problem's field errors", W + 'shared/api/api-error.ts',
     'return new ApiError(response.status, code, totals, errors);',
     'return new ApiError(response.status, code, totals);', LOGIC_TEST),
    ('M4', 'the editor kcal does not follow the inputs (onInput update removed)', CP,
     'if (form) setKcal(recipeKcal(ingredients, recipeFrom(new FormData(form))));',
     'if (form) setKcal(recipeKcal(ingredients, recipe));', E2E),
    ('M7', 'a refused write clears the input (form.reset on a refusal)', CP,
     '} else if (outcome) {\n      setErrors(outcome.errors ?? {});',
     '} else if (outcome) {\n      form.reset();\n      setErrors(outcome.errors ?? {});', E2E),
    ('M8', 'focus is lost after a save or an archive', CP, 'setFocus(id);', 'setFocus(null);', E2E),
    ('M14', 'a double click on Save sends two writes (pending guard removed)', CP,
     'if (pending.current) return null;', '', E2E),
    ('M15', 'a refused write does not move focus to its field', CP,
     '      focusField(form, Object.keys(outcome.errors ?? {})[0]);\n', '', E2E),
    ('S2-red-e2e', 'the dialog does not focus its marked control after showModal', CP,
     "    ref.current.querySelector<HTMLElement>('[data-autofocus]')?.focus();\n", '', E2E),
]


def run(command):
    done = subprocess.run(command, cwd=ROOT, shell=True, capture_output=True, text=True)
    return done.returncode, re.sub(r'\x1b\[[0-9;]*m', '', done.stdout + done.stderr)


only = sys.argv[1:]
for mid, what, path, old, new, target in MUTANTS:
    if only and mid not in only:
        continue
    original = open(ROOT + path).read()
    assert original.count(old) == 1, (mid, original.count(old))
    open(ROOT + path, 'w').write(original.replace(old, new))
    try:
        if target == E2E:
            code, out = run('npm run build -w @poke-life/web')
            assert code == 0, out[-800:]
            code, out = run('npx playwright test e2e/catalog.spec.ts --reporter=line')
            red = sorted(set(re.findall(r'\d+\) \[chromium\] › e2e/catalog\.spec\.ts:\d+:\d+ › the admin catalog › (.+?)(?:\s+─+)?\s*$', out, re.M)))
        else:
            code, out = run(f'cd apps/web && npx vitest run {target.removeprefix("apps/web/")}')
            red = sorted(set(re.findall(r'FAIL .*? > (.+)$', out, re.M)))
    finally:
        open(ROOT + path, 'w').write(original)
    print(f'{mid} | {what} | {path} | exit {code} | red: {red if red else out[-400:]}', flush=True)
if any(target == E2E and (not only or mid in only) for mid, _, _, _, _, target in MUTANTS):
    code, out = run('npm run build -w @poke-life/web')
    print('web rebuilt from the unmutated source, exit', code)
