import pathlib
import subprocess
import sys

web = pathlib.Path(sys.argv[1])
out = pathlib.Path(sys.argv[2])

BUILDER = 'src/features/bowl-builder/BowlBuilderPage.tsx'
BUILDER_TEST = 'src/features/bowl-builder/BowlBuilderPage.test.tsx'
DRAFT = 'src/features/bowl-builder/draft.ts'
DRAFT_TEST = 'src/features/bowl-builder/draft.test.ts'
STORE = 'src/features/cart/cart-store.ts'
STORE_TEST = 'src/features/cart/cart-store.test.ts'
CART = 'src/features/cart/CartPage.tsx'
CART_TEST = 'src/features/cart/CartPage.test.tsx'
NAMES = 'src/features/bowl-builder/violations.ts'
CARD = 'src/features/menu/ProductCard.tsx'
CARD_TEST = 'src/features/menu/ProductCard.test.tsx'

ONLY = sys.argv[3:]
BREAKS = [
    ('b01-add-to-cart-enabled-on-violations', BUILDER,
     [('disabled={!quote.ok}', 'disabled={false}')],
     BUILDER_TEST, 'removing the base'),
    ('b02-hand-summed-total-on-violations', BUILDER,
     [('<BowlSummary quote={quote} say={say} onAddToCart={onAddToCart} />',
       '<BowlSummary quote={quote.ok ? quote : { ok: true, kcal: selection.reduce((sum, item) => '
       'sum + (ingredients.find((each) => each.id === item.ingredientId)?.kcalPerPortion ?? 0) * '
       'item.portions, 0), priceVnd: 0 }} say={say} onAddToCart={onAddToCart} />')],
     BUILDER_TEST, 'removing the base'),
    ('b03-price-stored-on-bowl-line', STORE,
     [("selection: sortedSelection(selection),\n            quantity: 1,",
       "selection: sortedSelection(selection),\n            quantity: 1,\n            priceVnd: 145_000,")],
     STORE_TEST, 'holds no prices'),
    ('b04-second-entry-for-same-ingredient', DRAFT,
     [("if (!current) return [...draft, { ingredientId: id, portions: 1 }];",
       "if (!current || action.type === 'add') return [...draft, { ingredientId: id, portions: 1 }];")],
     DRAFT_TEST, 'adding salmon twice'),
    ('b05-increment-past-max-portions', DRAFT,
     [('current.portions < maxPortions', 'current.portions < maxPortions + 1')],
     DRAFT_TEST, 'stops at 2'),
    ('b06-bowlKcal-for-cart-line', CART,
     [("import { INGREDIENT_CATEGORIES, quoteBowl, type BowlQuote } from '@poke-life/domain';",
       "import { bowlKcal, INGREDIENT_CATEGORIES, quoteBowl, type BowlQuote } from '@poke-life/domain';"),
      ("if (line.kind === 'CUSTOM_BOWL') return quoteBowl(ingredients, line.selection);",
       "if (line.kind === 'CUSTOM_BOWL') return { ok: true, kcal: bowlKcal(ingredients, line.selection), "
       "priceVnd: quoteBowl(ingredients, line.selection).priceVnd ?? 0 };")],
     CART_TEST, 'missing from the catalog'),
    ('b07-setItem-without-try-catch', STORE,
     [("""    try {
      globalThis.localStorage.setItem(name, JSON.stringify(value));
    } catch {
      return;
    }""", """    globalThis.localStorage.setItem(name, JSON.stringify(value));""")],
     STORE_TEST, 'every storage call throws'),
    ('b08-getItem-without-try-catch', STORE,
     [("""    try {
      const raw = globalThis.localStorage.getItem(name);
      const stored: unknown = raw === null ? null : JSON.parse(raw);
      if (!isRecord(stored) || stored.version !== CART_VERSION) return null;
      return { state: { lines: storedLines(stored.state) }, version: CART_VERSION };
    } catch {
      return null;
    }""", """    const raw = globalThis.localStorage.getItem(name);
    const stored: unknown = raw === null ? null : JSON.parse(raw);
    if (!isRecord(stored) || stored.version !== CART_VERSION) return null;
    return { state: { lines: storedLines(stored.state) }, version: CART_VERSION };""")],
     STORE_TEST, 'every storage call throws'),
    ('b09-ingredients-gated-on-isSuccess', BUILDER,
     [('{ingredients.data ? (', '{ingredients.isSuccess ? (')],
     BUILDER_TEST, 'background refetch fails'),
    ('b10-nameEn-in-vi', NAMES,
     [("return locale === 'vi' ? item.nameVi : item.nameEn;", 'return item.nameEn;')],
     BUILDER_TEST, 'nameVi in vi'),
    ('b11-price-stored-on-product-line', STORE,
     [("withLine(lines, { kind: 'PRODUCT', productId, quantity: 1 })",
       "withLine(lines, { kind: 'PRODUCT', productId, quantity: 1, priceVnd: 25_000 })")],
     STORE_TEST, 'adds a side as a product line'),
    ('b12-add-to-cart-on-unavailable-card', CARD,
     [('{product.isAvailable ? (\n        <button', '{true ? (\n        <button'),
      (') : (\n        <p data-field="unavailable"',
       ') : null}\n      {product.isAvailable ? null : (\n        <p data-field="unavailable"')],
     CARD_TEST, 'unavailable'),
    ('b13-cart-error-while-a-query-keeps-data', CART,
     [('(ingredients.isError && !ingredients.data) || (products.isError && !products.data)',
       'ingredients.isError || products.isError')],
     CART_TEST, 'waits for the other query'),
]

failures = []
for name, path, edits, test, pattern in BREAKS:
    if ONLY and name not in ONLY:
        continue
    target = web / path
    original = target.read_text()
    broken = original
    for old, new in edits:
        if broken.count(old) != 1:
            sys.exit(f'{name}: expected one match of {old!r} in {path}')
        broken = broken.replace(old, new)
    target.write_text(broken)
    try:
        diff = subprocess.run(['git', 'diff', '--', path], cwd=web, capture_output=True, text=True).stdout
        command = ['npx', 'vitest', 'run', test, '-t', pattern]
        run = subprocess.run(command, cwd=web, capture_output=True, text=True)
    finally:
        target.write_text(original)
    log = out / f'{name}.txt'
    log.write_text(
        f'$ cd apps/web && {" ".join(command[:4])} -t "{pattern}"\n'
        f'# with this change to {path}:\n{diff}\n'
        f'{run.stdout}{run.stderr}\nexit={run.returncode}\n'
    )
    print(f'{name}: exit={run.returncode}')
    if run.returncode == 0:
        failures.append(name)

clean = subprocess.run(['git', 'status', '--porcelain'], cwd=web, capture_output=True, text=True).stdout
print('worktree clean after breaks:', clean.strip() == '')
sys.exit(1 if failures else 0)
