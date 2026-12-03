import json

W = 'apps/web/src/'
UNIT = 'cd apps/web && npx vitest run'
spec = json.load(open('/tmp/tmp.1lG8hQGmep/before.json'))
by_id = {m['id']: m for m in spec}


def edit(file, old, new):
    return {'file': W + file, 'old': old, 'new': new}


DEMO = 'features/demo/DemoPanel.tsx'
by_id['M08']['edits'] = [edit(DEMO,
    "  await clientFor('customer').openDemoAdminSession();\n"
    "  return { error: null, popupBlocked: window.open(ADMIN_PATH, '_blank') === null };",
    "  const tab = window.open(ADMIN_PATH, '_blank');\n"
    "  await clientFor('customer').openDemoAdminSession();\n"
    "  return { error: null, popupBlocked: tab === null };")]
by_id['M09']['title'] = 'popup fallback never shown (the link is never rendered)'
by_id['M09']['edits'] = [edit(DEMO, '{outcome.popupBlocked && !tryDemo ? (', '{false ? (')]
m09b = {'id': 'M09b', 'title': 'popup fallback never shown (a null window.open is not reported)', 'commands': [UNIT],
        'edits': [edit(DEMO, "popupBlocked: window.open(ADMIN_PATH, '_blank') === null",
                       "popupBlocked: window.open(ADMIN_PATH, '_blank') === undefined")]}
by_id['M10']['edits'] = [edit(DEMO,
    "await clientFor('customer').openDemoAdminSession();",
    "await clientFor('admin').openDemoAdminSession();")]
by_id['M29']['edits'] = [edit('features/menu/MenuPage.tsx',
    "client.publicGet('/products', productSchema.array())",
    "(client as unknown as { request: ApiClient['request'] }).request('/products', productSchema.array())")]
m13 = {'id': 'M13', 'title': 'startDemo writes the access token to localStorage', 'commands': [UNIT],
       'edits': [edit('shared/api/client.ts', '      return begin({ accessToken, expiresIn, user });',
                      "      localStorage.setItem('poke-at', accessToken);\n"
                      '      return begin({ accessToken, expiresIn, user });')]}
s1 = {'id': 'S1', 'title': 'the menu renders only while the query isSuccess (as on 20d6e20)', 'commands': [UNIT],
      'edits': [edit('features/menu/MenuPage.tsx', '{products.data ? (', '{products.isSuccess ? (')]}
order = ['S1', 'M05', 'M08', 'M09', 'M09b', 'M10', 'M11', 'M12', 'M13', 'M25', 'M28', 'M29', 'M33', 'M34']
by_id.update({'M09b': m09b, 'M13': m13, 'S1': s1})
json.dump([by_id[i] for i in order], open('/tmp/tmp.1lG8hQGmep/after.json', 'w'), indent=1)
