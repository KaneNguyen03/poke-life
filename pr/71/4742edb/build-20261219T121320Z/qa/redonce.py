import re
import subprocess
import sys

ROOT = '<repo>/apps/web/'
CAT = 'src/features/admin/catalog/'
PAGE = CAT + 'CatalogPage.tsx'
LOGIC = CAT + 'catalog-admin.ts'
PAGE_TEST = CAT + 'CatalogPage.test.tsx'
LOGIC_TEST = CAT + 'catalog-admin.test.ts'

MUTATIONS = [
    ('an archived row keeps its actions', PAGE, "  if (item.archivedAt !== null) return null;\n", '', PAGE_TEST),
    ('a sandbox admin gets the save controls', PAGE, 'const writable = readOnly ? null : actions;', 'const writable = actions;', PAGE_TEST),
    ('"New ingredient" made solid', PAGE, "className={`${buttonClass('quiet')} wrap-anywhere`}\n            onClick={() => {\n              actions.onOpen(open);", "className={`${buttonClass('primary')} wrap-anywhere`}\n            onClick={() => {\n              actions.onOpen(open);", PAGE_TEST),
    ('the archive confirm made solid', PAGE, "buttonClass(archive ? 'danger-quiet' : 'primary')", "buttonClass('primary')", PAGE_TEST),
    ('the ingredient form loses maxPortions', LOGIC, "  'maxPortions',\n  'tags',", "  'tags',", PAGE_TEST),
    ('a product form gains an imageUrl field', LOGIC, "  'priceVnd',\n  'isAvailable',\n] as const satisfies readonly FieldName[];\n\nexport function productFields", "  'priceVnd',\n  'isAvailable',\n  'imageUrl',\n] as const satisfies readonly FieldName[];\n\nexport function productFields", PAGE_TEST),
    ('a create sends the contract default imageUrl: null', LOGIC, 'body: withoutPhoto(body)', 'body', PAGE_TEST),
    ('an edit sends the photo it was given', LOGIC, "    return built(patchProductBodySchema, values, (body) => ({", "    return built(patchProductBodySchema, { ...values, imageUrl: item.imageUrl }, (body) => ({", PAGE_TEST),
    ('the editor shows 0 kcal before an input', PAGE, 'useState(() => recipeKcal(ingredients, recipe))', 'useState(() => 0)', PAGE_TEST),
    ('the editor hides an archived ingredient the recipe holds', PAGE, '(one.archivedAt === null || portionsOf.has(one.id))', 'one.archivedAt === null', PAGE_TEST),
    ('kcal counts one portion each', LOGIC, '  return bowlKcal(ingredients, counted);', '  return bowlKcal(ingredients, counted.map(({ ingredientId }) => ({ ingredientId, portions: 1 })));', LOGIC_TEST),
    ('only the first page of 50 loads', LOGIC, '  if (page.length < MAX_PAGE_SIZE || !last) return page;', '  if (page.length <= MAX_PAGE_SIZE || !last) return page;', LOGIC_TEST),
    ('a recipe portion error lands on the whole recipe', LOGIC, "    if (item) errors[`${PORTIONS}${item.ingredientId}`] = 'admin.catalog.invalid.portions';", "    if (item) errors.recipe = 'admin.catalog.invalid.recipe';", LOGIC_TEST),
    ('a taken slug is a form-wide message', LOGIC, "failure: 'admin.catalog.failure.SLUG_TAKEN', field: 'slug' }", "failure: 'admin.catalog.failure.SLUG_TAKEN' }", LOGIC_TEST),
    ('a demo admin refusal shows the generic message', LOGIC, "  DEMO_READ_ONLY: 'admin.catalog.failure.DEMO_READ_ONLY',\n", '', LOGIC_TEST),
    ('the nav loses the catalog', 'src/features/admin/layout/AdminLayout.tsx', '          <NavLink to="/admin/catalog" className={ADMIN_LINK}>\n            {t(\'admin.catalog.title\')}\n          </NavLink>\n', '', 'src/features/admin/layout/AdminLayout.test.tsx'),
    ('the hero names a product again', 'src/features/menu/MenuPage.tsx', "  nameEn: 'Salmon',\n  nameVi: 'cá hồi',", "  nameEn: 'Classic Salmon',\n  nameVi: 'Cá hồi truyền thống',", 'src/features/menu/MenuPage.test.tsx'),
]

only = sys.argv[1:]
for name, path, old, new, test in MUTATIONS:
    if only and name not in only:
        continue
    full = ROOT + path
    original = open(full).read()
    assert original.count(old) == 1, f'{name}: anchor found {original.count(old)} times'
    open(full, 'w').write(original.replace(old, new))
    try:
        run = subprocess.run(['npx', 'vitest', 'run', test], cwd=ROOT, capture_output=True, text=True, timeout=300)
    finally:
        open(full, 'w').write(original)
    out = re.sub(r'\x1b\[[0-9;]*m', '', run.stdout + run.stderr)
    failed = sorted(set(re.findall(r'FAIL .*? > (.+)$', out, re.M)))
    if not failed:
        failed = [out[-600:]]
    print(f'{name} | {path} | exit {run.returncode} | red: {failed}', flush=True)
