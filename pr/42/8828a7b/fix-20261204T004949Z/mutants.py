import pathlib
import subprocess
import sys

web = pathlib.Path(sys.argv[1])
out = pathlib.Path(sys.argv[2])
out.mkdir(parents=True, exist_ok=True)

STORE = 'src/features/cart/cart-store.ts'
STORE_TEST = 'src/features/cart/cart-store.test.ts'
CART = 'src/features/cart/CartPage.tsx'
CART_TEST = 'src/features/cart/CartPage.test.tsx'
NAMES = 'src/features/bowl-builder/violations.ts'
CARD = 'src/features/menu/ProductCard.tsx'
CARD_TEST = 'src/features/menu/ProductCard.test.tsx'
HEADER = 'src/app/Header.tsx'
HEADER_TEST = 'src/app/Header.test.tsx'
BUILDER = 'src/features/bowl-builder/BowlBuilderPage.tsx'
BUILDER_TEST = 'src/features/bowl-builder/BowlBuilderPage.test.tsx'
ADD_TEST = 'src/features/cart/add-to-cart.test.tsx'

MUTANTS = [
    ('Q01-bowl-key-drops-portions', STORE,
     '`${item.ingredientId}*${item.portions}`', '`${item.ingredientId}`',
     STORE_TEST, 'differ only in portions'),
    ('Q07-malformed-item-dropped-rest-kept', STORE,
     'items.length === value.length ? sortedSelection(items) : null',
     'items.length > 0 ? sortedSelection(items) : null',
     STORE_TEST, 'only well-formed'),
    ('Q08-21-item-selection-kept', STORE,
     'value.length > MAX_BOWL_SELECTION) return null', 'value.length > MAX_BOWL_SELECTION + 1) return null',
     STORE_TEST, 'only well-formed'),
    ('Q14-cart-product-title-nameEn', CART,
     '? localName(product, locale)', '? product.nameEn',
     CART_TEST, 'in Vietnamese'),
    ('Q15-cart-ingredient-names-nameEn', NAMES,
     'ingredient ? localName(ingredient, locale)', 'ingredient ? ingredient.nameEn',
     CART_TEST, 'in Vietnamese'),
    ('Q16-menu-label-nameEn', CARD,
     'name: inVietnamese ? product.nameVi : product.nameEn', 'name: product.nameEn',
     CARD_TEST, 'Add to cart label'),
    ('Q17-header-counts-lines', HEADER,
     'cartCount(state.lines)', 'state.lines.length',
     HEADER_TEST, 'sum of quantities'),
    ('Q18-cart-links-in-admin-slot', HEADER,
     "{client.slot === 'customer' ? <CustomerLinks /> : null}", '<CustomerLinks />',
     HEADER_TEST, 'admin client'),
    ('Q22-builder-add-to-cart-adds-nothing', BUILDER,
     '          addBowl(selection);\n', '',
     ADD_TEST, 'on the builder adds'),
    ('Q23-cart-plus-enabled-at-20', CART,
     'max={MAX_LINE_QUANTITY}', 'max={MAX_LINE_QUANTITY + 1}',
     CART_TEST, 'at 20'),
    ('Q24-plus-on-unavailable-ingredient', BUILDER,
     'max={ingredient.isAvailable ? ingredient.maxPortions : portions}', 'max={ingredient.maxPortions}',
     BUILDER_TEST, 'unavailable ingredient already in the bowl'),
    ('Q25-remove-empties-the-cart', STORE,
     'lines.filter((line) => lineKey(line) !== key)', '[]',
     STORE_TEST, 'removes one line'),
    ('Q27-menu-add-to-cart-adds-twice', CARD,
     '            addProduct(product.id);\n', '            addProduct(product.id);\n            addProduct(product.id);\n',
     ADD_TEST, 'on a menu card adds'),
    ('S1a-no-line-cap-on-add', STORE,
     '  if (!hasRoomFor(lines, line)) return lines;\n', '',
     STORE_TEST, 'refuses a 21st'),
    ('S1b-no-line-cap-on-read', STORE,
     'else if (merged.size < MAX_ORDER_LINES) merged.set', 'else merged.set',
     STORE_TEST, '25 lines'),
    ('S1c-builder-add-to-cart-enabled-when-full', BUILDER,
     'disabled={!quote.ok || !room}', 'disabled={!quote.ok}',
     ADD_TEST, 'fill the cart'),
    ('S1d-card-add-to-cart-enabled-when-full', CARD,
     '          disabled={!room}\n', '',
     ADD_TEST, 'fill the cart'),
    ('N5-no-rehydrate-on-storage-event', STORE,
     '\nfollowOtherTabs();\n', '\n',
     STORE_TEST, "another tab's write"),
]

survivors = []
for name, path, old, new, test, pattern in MUTANTS:
    target = web / path
    original = target.read_text()
    if original.count(old) != 1:
        sys.exit(f'{name}: expected one match of {old!r} in {path}')
    target.write_text(original.replace(old, new))
    try:
        diff = subprocess.run(['git', 'diff', '--', path], cwd=web, capture_output=True, text=True).stdout
        command = ['npx', 'vitest', 'run', test, '-t', pattern]
        run = subprocess.run(command, cwd=web, capture_output=True, text=True)
    finally:
        target.write_text(original)
    (out / f'{name}.txt').write_text(
        f'$ cd apps/web && npx vitest run {test} -t "{pattern}"\n'
        f'# with this change to {path}:\n{diff}\n{run.stdout}{run.stderr}\nexit={run.returncode}\n'
    )
    print(f'{name}: exit={run.returncode}')
    if run.returncode == 0:
        survivors.append(name)

print('survivors:', survivors)
sys.exit(1 if survivors else 0)
