import subprocess

REPO = '<repo>'
OUT = '<scratch>/out'
W = 'apps/web/src/'

OWN_STEPPER = '''
function Stepper({
  count,
  max,
  field,
  lessLabel,
  moreLabel,
  onLess,
  onMore,
}: {
  count: number;
  max: number;
  field: 'portions' | 'quantity';
  lessLabel: string;
  moreLabel: string;
  onLess: () => void;
  onMore: () => void;
}) {
  const stepClass =
    'size-8 rounded-lg border border-line text-lg leading-none disabled:cursor-not-allowed disabled:opacity-40';
  return (
    <span className="flex items-center gap-2">
      <button type="button" data-action="decrement" aria-label={lessLabel} disabled={count <= 1} className={stepClass} onClick={onLess}>
        −
      </button>
      <span data-field={field} className="w-6 text-center font-semibold">
        {count}
      </span>
      <button type="button" data-action="increment" aria-label={moreLabel} disabled={count >= max} className={stepClass} onClick={onMore}>
        +
      </button>
    </span>
  );
}
'''

MUTANTS = [
    ('U4', 'the cart renders its own stepper (main\'s markup)', W + 'features/cart/CartPage.tsx',
     [("import { Stepper } from '../../shared/ui/Stepper.js';\n", ''),
      ('export interface Catalog {', OWN_STEPPER + '\nexport interface Catalog {')],
     'src/features/cart'),
    ('U8', 'banner "Build a bowl" solid brand', W + 'features/menu/MenuPage.tsx',
     [("${buttonClass('brand-quiet')} ${iconClass('arrow', 'after')}", "${buttonClass()} ${iconClass('arrow', 'after')}")],
     'src/features/menu'),
    ('U9', 'bottom bar without scroll-padding-bottom', W + 'features/bowl-builder/BowlBuilderPage.tsx',
     [(' max-lg:[html:has(&)]:scroll-pb-26', '')],
     'src/features/bowl-builder'),
    ('U16', 'cart "Remove" solid brand', W + 'features/bowl-builder/controls.tsx',
     [("${buttonClass('text')} ml-auto gap-1.5", "${buttonClass()} ml-auto gap-1.5")],
     'src/features/cart'),
    ('U12', 'ring on the ingredient disc removed', W + 'features/bowl-builder/BowlBuilderPage.tsx',
     [('relative self-start rounded-full ring-1 ring-line ', 'relative self-start rounded-full ')],
     'src/features/bowl-builder'),
    ('U14', 'header name caps removed', W + 'app/Header.tsx',
     [(' xl:max-w-[5.75rem]', ''), (' min-[77.5rem]:max-w-[8.25rem]', '')],
     'src/app/Header.test.tsx'),
    ('U18', 'an unavailable product dims its whole card', W + 'features/menu/ProductCard.tsx',
     [("className={`flex w-full min-w-0 ${look.card}`}", "className={`flex w-full min-w-0 ${look.card} ${product.isAvailable ? '' : 'opacity-60'}`}"),
      ("<div className={`${look.photo} ${product.isAvailable ? '' : 'opacity-60'}`}>", '<div className={look.photo}>')],
     'src/features/menu'),
    ('U20', 'menu loading line without min-h-svh', W + 'features/menu/MenuPage.tsx',
     [('className="min-h-svh text-muted"', 'className="text-muted"')],
     'src/features/menu'),
    ('N7', 'the build-your-own banner removed', W + 'features/menu/MenuPage.tsx',
     [('      <BuildYourOwn />\n', '')],
     'src/features/menu'),
]


def run(cmd):
    return subprocess.run(cmd, cwd=REPO, capture_output=True, text=True)


for mid, what, path, edits, tests in MUTANTS:
    full = f'{REPO}/{path}'
    src = open(full, encoding='utf-8').read()
    mutated = src
    for old, new in edits:
        assert mutated.count(old) == 1, (mid, old[:60])
        mutated = mutated.replace(old, new)
    open(full, 'w', encoding='utf-8').write(mutated)
    try:
        result = run(['npx', 'vitest', 'run', '--root', 'apps/web', tests])
        log = result.stdout + result.stderr
        open(f'{OUT}/mutant-{mid}.log', 'w', encoding='utf-8').write(log)
        failed = [line.strip() for line in log.splitlines() if line.strip().startswith('×')]
        summary = next((line.strip() for line in log.splitlines() if line.strip().startswith('Tests ')), '')
        print(f'{mid} ({what}): vitest exit {result.returncode}; {summary}; {failed[:2]}')
    finally:
        run(['git', 'checkout', '--', path])
print(run(['git', 'status', '--short']).stdout or 'clean')
