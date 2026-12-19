import json, subprocess, time

CLONE = '<clone>'
CP = 'apps/web/src/features/admin/catalog/CatalogPage.tsx'
CA = 'apps/web/src/features/admin/catalog/catalog-admin.ts'
CT = 'apps/web/src/features/admin/catalog/CatalogPage.test.tsx'
BREAKS = [
    ('J1', 'lint', 'an unused variable in CatalogPage.tsx', CP,
     "const WIDE_ON_PHONE = 'max-[400px]:w-full wrap-anywhere';",
     "const WIDE_ON_PHONE = 'max-[400px]:w-full wrap-anywhere';\nconst unusedBreak = 1;",
     'npm run lint -w @poke-life/web'),
    ('J2', 'typecheck', 'a string where catalog-admin.ts returns a number', CA,
     'export const MAX_RECIPE_PORTIONS = 5;', "export const MAX_RECIPE_PORTIONS: number = '5';",
     'npm run typecheck -w @poke-life/web'),
    ('J3', 'unit', "a wrong expected kcal in CatalogPage.test.tsx", CT,
     "'525\\u00a0kcal',\n      '525\\u00a0kcal',", "'526\\u00a0kcal',\n      '525\\u00a0kcal',",
     'npm test -w @poke-life/web -- --reporter=dot'),
    ('J4', 'build', 'a broken import in catalog-admin.ts', CA,
     "import { bowlKcal } from '@poke-life/domain';", "import { bowlKcal } from '@poke-life/domain';\nimport './no-such-module.js';",
     'npm run build -w @poke-life/web'),
    ('M18', 'unit', 'the catalog route moves to /admin/catalogue', 'apps/web/src/app/routes.tsx',
     "path: 'catalog',", "path: 'catalogue',",
     'npm test -w @poke-life/web -- --reporter=dot'),
    ('M19', 'unit', 'a sandbox admin sees the real catalog read-only only while signed out (readOnly from sandboxId inverted)', CP,
     "session.user.sandboxId !== null}", "session.user.sandboxId === null}",
     'npm test -w @poke-life/web -- --reporter=dot'),
]
for bid, job, what, path, old, new, cmd in BREAKS:
    src = open(f'{CLONE}/{path}').read()
    assert src.count(old) == 1, (bid, src.count(old))
    open(f'{CLONE}/{path}', 'w').write(src.replace(old, new))
    subprocess.run(['<home>/qa/pr71/notes/waitload.sh'], stdout=subprocess.DEVNULL)
    t = time.time()
    try:
        p = subprocess.run(cmd, cwd=CLONE, shell=True, capture_output=True, text=True)
    finally:
        subprocess.run(['git', 'checkout', '--', path], cwd=CLONE, check=True)
    out = (p.stdout + p.stderr).splitlines()
    key = [l.strip()[:200] for l in out if any(k in l for k in ('error', 'Error', 'FAIL', 'Tests ', 'no-unused', 'TS2322', 'Could not resolve', 'failed'))][:3]
    print(json.dumps({'id': bid, 'job': job, 'change': what, 'file': path, 'command': cmd, 'exit': p.returncode,
                      'status': 'caught' if p.returncode else 'NOT CAUGHT', 'lines': key, 'secs': round(time.time() - t)}, ensure_ascii=False), flush=True)
assert subprocess.run(['git', 'diff', '--quiet'], cwd=CLONE).returncode == 0
