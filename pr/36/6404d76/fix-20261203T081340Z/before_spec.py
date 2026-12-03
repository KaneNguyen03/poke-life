import json

W = 'apps/web/src/'
UNIT = 'cd apps/web && npx vitest run'
NO_ADMIN_CHUNK = (
    'npm run build -w @poke-life/web 2>&1 | grep -E "dist/|built"; '
    'if ls apps/web/dist/assets | grep -q AdminLayout; then echo "AdminLayout chunk present"; '
    'else echo "no AdminLayout chunk"; fi'
)


def edit(file, old, new):
    return {'file': W + file, 'old': old, 'new': new}


spec = [
    {'id': 'M05', 'title': 'AdminLayout returns null instead of <Navigate>', 'commands': [UNIT], 'edits': [
        edit('features/admin/layout/AdminLayout.tsx',
             'if (!isAdmin(session)) return <Navigate to={ADMIN_SIGN_IN} replace />;',
             'if (!isAdmin(session)) return null;')]},
    {'id': 'M08', 'title': 'window.open before the 204', 'commands': [UNIT], 'edits': [
        edit('features/demo/DemoPanel.tsx',
             "    await clientFor('customer').openDemoAdminSession();\n"
             "    setPopupBlocked(window.open(ADMIN_PATH, '_blank') === null);",
             "    const tab = window.open(ADMIN_PATH, '_blank');\n"
             "    await clientFor('customer').openDemoAdminSession();\n"
             "    setPopupBlocked(tab === null);")]},
    {'id': 'M09', 'title': 'popup fallback never shown', 'commands': [UNIT], 'edits': [
        edit('features/demo/DemoPanel.tsx', '{popupBlocked && !tryDemo ? (', '{false ? (')]},
    {'id': 'M10', 'title': 'admin-session through the admin-slot client', 'commands': [UNIT], 'edits': [
        edit('features/demo/DemoPanel.tsx',
             "await clientFor('customer').openDemoAdminSession();",
             "await clientFor('admin').openDemoAdminSession();")]},
    {'id': 'M11', 'title': 'DEMO_FULL loses its own text', 'commands': [UNIT], 'edits': [
        edit('features/demo/DemoPanel.tsx', "  DEMO_FULL: 'demo.error.DEMO_FULL',\n", '')]},
    {'id': 'M12', 'title': 'startDemo writes the access token to sessionStorage', 'commands': [UNIT], 'edits': [
        edit('shared/api/client.ts',
             '      return begin({ accessToken, expiresIn, user });',
             "      sessionStorage.setItem('poke-at', accessToken);\n"
             '      return begin({ accessToken, expiresIn, user });')]},
    {'id': 'M25', 'title': 'the menu hides unavailable products', 'commands': [UNIT], 'edits': [
        edit('features/menu/MenuPage.tsx',
             '.filter((product) => product.kind === kind)',
             '.filter((product) => product.kind === kind && product.isAvailable)')]},
    {'id': 'M28', 'title': 'the sides section lists bowls', 'commands': [UNIT], 'edits': [
        edit('features/menu/MenuPage.tsx',
             "{ kind: 'SIDE', title: 'menu.sides' }",
             "{ kind: 'SIGNATURE_BOWL', title: 'menu.sides' }")]},
    {'id': 'M29', 'title': 'the menu is fetched through the signed-in request path', 'commands': [UNIT], 'edits': [
        edit('features/menu/MenuPage.tsx',
             "customer.publicGet('/products', productSchema.array())",
             "customer.request('/products', productSchema.array())")]},
    {'id': 'M33', 'title': 'AdminLayout imported statically in routes.tsx', 'edits': [
        edit('app/routes.tsx',
             "const adminLayout = () => import('../features/admin/layout/AdminLayout.js');",
             'const adminLayout = () => Promise.resolve(adminModule);'),
        edit('app/routes.tsx',
             "import { Shell } from './Shell.js';",
             "import { Shell } from './Shell.js';\nimport * as adminModule from '../features/admin/layout/AdminLayout.js';")],
     'commands': ['npm run lint -w @poke-life/web', 'npm run typecheck -w @poke-life/web', UNIT, NO_ADMIN_CHUNK]},
    {'id': 'M34', 'title': 'AdminLayout reads the customer slot', 'commands': [UNIT], 'edits': [
        edit('features/admin/layout/AdminLayout.tsx',
             "const session = useSession(clientFor('admin'));",
             "const session = useSession(clientFor('customer'));")]},
]

with open('/tmp/tmp.1lG8hQGmep/before.json', 'w') as f:
    json.dump(spec, f, indent=1)
