import subprocess, sys, pathlib
root = pathlib.Path(sys.argv[1])
out = pathlib.Path(sys.argv[2])
W = 'apps/web/src/'
BREAKS = [
  ('01-guard-reads-customer-slot', W+'features/admin/layout/AdminLayout.tsx',
   "const admin = clientFor('admin');", "const admin = clientFor('customer');",
   'apps/web', 'src/app/routes.test.tsx'),
  ('02-guard-decides-before-restore', W+'features/admin/layout/AdminLayout.tsx',
   "await admin.restore();", "void admin.restore();",
   'apps/web', 'src/app/routes.test.tsx'),
  ('03-admin-login-inside-guarded-layout', W+'app/routes.tsx',
   "      { path: 'admin/login', element: <SignInPage /> },\n", "",
   'apps/web', 'src/app/routes.test.tsx',
   ("          { index: true, lazy:", "          { path: 'login', element: <SignInPage /> },\n          { index: true, lazy:")),
  ('04-role-check-removed', W+'features/admin/layout/AdminLayout.tsx',
   "return session.status === 'signed-in' && session.user.role === 'ADMIN';", "return session.status === 'signed-in';",
   'apps/web', 'src/app/routes.test.tsx'),
  ('05-credentials-dropped-from-start-demo', W+'shared/api/client.ts',
   "      const response = await deps.fetch(`${baseUrl}/demo/sandboxes`, {\n        method: 'POST',\n        credentials: 'include',\n",
   "      const response = await deps.fetch(`${baseUrl}/demo/sandboxes`, {\n        method: 'POST',\n",
   'apps/web', 'src/shared/api/client.test.ts'),
  ('06-credentials-dropped-from-admin-session', W+'shared/api/client.ts',
   "      await authorized('/demo/sandboxes/current/admin-session', {\n        method: 'POST',\n        credentials: 'include',\n",
   "      await authorized('/demo/sandboxes/current/admin-session', {\n        method: 'POST',\n",
   'apps/web', 'src/shared/api/client.test.ts'),
  ('07-hand-off-carries-sandbox-key', W+'shared/api/client.ts',
   "      const { accessToken, expiresIn, user } = sandboxSessionResponseSchema.parse(\n        await response.json(),\n      );\n      return begin({ accessToken, expiresIn, user });",
   "      return begin(sandboxSessionResponseSchema.parse(await response.json()));",
   'apps/web', 'src/shared/api/client.test.ts'),
  ('08-dong-sign-dropped-from-price', W+'shared/i18n/format.ts',
   "${NO_BREAK_SPACE}₫`", "`",
   'apps/web', 'src/features/menu/ProductCard.test.tsx'),
  ('09-price-shown-as-kcal', W+'features/menu/ProductCard.tsx',
   "formatKcal(product.kcal, locale)", "formatKcal(product.priceVnd, locale)",
   'apps/web', 'src/features/menu/ProductCard.test.tsx'),
  ('10-sandboxId-optional-in-contract', 'packages/contracts/src/auth.ts',
   "  sandboxId: z.uuid().nullable(),", "  sandboxId: z.uuid().nullable().optional(),",
   'packages/contracts', 'src/auth.test.ts'),
  ('11-open-admin-view-for-null-sandboxId', W+'features/demo/DemoPanel.tsx',
   "if (session.status === 'signed-in' && session.user.sandboxId !== null) return 'open-admin';",
   "if (session.status === 'signed-in') return 'open-admin';",
   'apps/web', 'src/features/demo/DemoPanel.test.tsx'),
]
def run(cwd, test):
    p = subprocess.run(['npx', 'vitest', 'run', test], cwd=root/cwd, capture_output=True, text=True, timeout=180)
    return p.returncode, p.stdout + p.stderr
summary = []
for name, path, old, new, cwd, test, *extra in BREAKS:
    f = root/path
    original = f.read_text()
    assert original.count(old) == 1, (name, old)
    broken = original.replace(old, new)
    for o, n in extra:
        assert broken.count(o) == 1, (name, o)
        broken = broken.replace(o, n)
    f.write_text(broken)
    try:
        diff = subprocess.run(['git', 'diff', '--', path], cwd=root, capture_output=True, text=True).stdout
        code, log = run(cwd, test)
    finally:
        f.write_text(original)
    clean = subprocess.run(['git', 'status', '--porcelain', '--', path], cwd=root, capture_output=True, text=True).stdout
    assert clean == '', (name, clean)
    (out/f'{name}.txt').write_text(f'$ (cd {cwd} && npx vitest run {test})  # with this break applied\n\n{diff}\n{log}\nexit={code}\n')
    summary.append(f'{name}: exit={code}')
    print(summary[-1], flush=True)
    if name.startswith('10-'):
        code2, log2 = run(cwd, test)
        (out/f'{name}-restored.txt').write_text(f'$ (cd {cwd} && npx vitest run {test})  # auth.ts as on main\n\n{log2}\nexit={code2}\n')
        summary.append(f'{name} restored: exit={code2}')
        print(summary[-1], flush=True)
(out/'breaks-summary.txt').write_text('\n'.join(summary) + '\n')
