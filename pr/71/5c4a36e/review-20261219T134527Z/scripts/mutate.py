import json, subprocess, sys, time

CLONE = '<clone>'
W = 'apps/web/src/features/'
CP = W + 'admin/catalog/CatalogPage.tsx'
CA = W + 'admin/catalog/catalog-admin.ts'
MUTANTS = [
    ('M1', 'a create sends the photo address (withoutPhoto removed)', CA,
     "method: 'POST', body: withoutPhoto(body), parser }", "method: 'POST', body, parser }"),
    ('M2', 'a sandbox admin gets the save controls (CatalogPage ignores sandboxId)', CP,
     "readOnly={session.status !== 'signed-in' || session.user.sandboxId !== null}",
     "readOnly={session.status !== 'signed-in'}"),
    ('M3', 'the editor counts one portion too many of each ingredient', CA,
     'return bowlKcal(ingredients, counted);',
     'return bowlKcal(ingredients, counted.map((item) => ({ ...item, portions: item.portions + 1 })));'),
    ('M4', 'the editor kcal does not follow the inputs (onInput update removed)', CP,
     'if (form) setKcal(recipeKcal(ingredients, recipeFrom(new FormData(form))));',
     'if (form) setKcal(recipeKcal(ingredients, recipe));'),
    ('M5', 'an edit clears the tags it did not show (array values not prefilled)', CP,
     "if (Array.isArray(value)) return value.join(', ');", 'if (Array.isArray(value)) return undefined;'),
    ('M6', 'an edit makes an unavailable item available (checkbox always checked)', CP,
     'defaultChecked={item?.isAvailable ?? true}', 'defaultChecked'),
    ('M7', 'a refused write clears the input (form.reset on failure)', CP,
     '} else if (outcome) setFailure(outcome.failure);',
     '} else if (outcome) {\n      form.reset();\n      setFailure(outcome.failure);\n    }'),
    ('M8', 'focus is lost after a save or an archive', CP,
     'setFocus(id);', 'setFocus(null);'),
    ('M9', 'the hero alt names the product again', W + 'menu/MenuPage.tsx',
     "nameEn: 'Salmon',", "nameEn: 'Classic Salmon',"),
    ('M10', 'the catalog nav entry points at the orders board', W + 'admin/layout/AdminLayout.tsx',
     '<NavLink to="/admin/catalog" className={ADMIN_LINK}>', '<NavLink to="/admin/orders" className={ADMIN_LINK}>'),
    ('M11', 'the lists stop after the first page of 50', CA,
     'if (page.length < MAX_PAGE_SIZE || !last) return page;', 'return page;'),
    ('M12', 'a price is sent in thousands of dong', CA,
     "return text === '' ? undefined : Number(text);",
     "return text === '' ? undefined : name === 'priceVnd' ? Number(text) / 1000 : Number(text);"),
    ('M13', 'availability sends the current value, not its opposite', CA,
     'body: { isAvailable: !item.isAvailable },', 'body: { isAvailable: item.isAvailable },'),
    ('M14', 'a double click on Save sends two writes (pending guard removed)', CP,
     'if (pending.current) return null;', ''),
    ('M15', 'a taken slug does not move focus to the slug field', CP,
     '      focusField(form, outcome.field);\n', ''),
    ('M16', 'the archive dialog draws its Archive button as the solid main action', CP,
     "buttonClass(archive ? 'danger-quiet' : 'primary')", "buttonClass('primary')"),
    ('M17', 'a side edit drops its kcal field', CA,
     "return kind === 'SIDE' ? [...PRODUCT_FIELDS, 'kcal'] : PRODUCT_FIELDS;", 'return PRODUCT_FIELDS;'),
]

def run(cmd):
    t = time.time()
    p = subprocess.run(cmd, cwd=CLONE, shell=True, capture_output=True, text=True)
    return p.returncode, p.stdout + p.stderr, round(time.time() - t)

only = sys.argv[1:]
results = []
for mid, what, path, old, new in MUTANTS:
    if only and mid not in only:
        continue
    src = open(f'{CLONE}/{path}').read()
    assert src.count(old) == 1, (mid, src.count(old))
    open(f'{CLONE}/{path}', 'w').write(src.replace(old, new))
    try:
        subprocess.run(['<home>/qa/pr71/notes/waitload.sh'])
        code, out, secs = run('npm test -w @poke-life/web -- --reporter=dot 2>&1')
    finally:
        subprocess.run(['git', 'checkout', '--', path], cwd=CLONE, check=True)
    failed = sorted({l.strip()[:150] for l in out.splitlines() if ' FAIL ' in l or l.strip().startswith('FAIL') or '×' in l})[:4]
    summary = [l.strip() for l in out.splitlines() if 'Tests ' in l][-1:]
    status = 'killed' if code != 0 else 'SURVIVED'
    results.append({'id': mid, 'change': what, 'file': path, 'exit': code, 'status': status, 'tests': summary, 'red': failed, 'secs': secs})
    print(json.dumps(results[-1], ensure_ascii=False), flush=True)
assert subprocess.run(['git', 'diff', '--quiet'], cwd=CLONE).returncode == 0, 'clone not clean'
