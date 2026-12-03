import json
W = 'apps/web/src/'
LINT = 'npm run lint -w @poke-life/web'
spec = [
    {'id': 'M33b', 'title': 'a sibling feature imports ../admin/layout/AdminLayout.js statically', 'commands': [LINT], 'edits': [
        {'file': W + 'features/menu/MenuPage.tsx',
         'old': "import { ProductCard } from './ProductCard.js';",
         'new': "import { ProductCard } from './ProductCard.js';\nimport { AdminLayout } from '../admin/layout/AdminLayout.js';\nexport const adminLayoutInMainBundle = AdminLayout;"}]},
    {'id': 'M33c', 'title': 'a nested file imports ../../admin/layout/AdminLayout.js statically', 'commands': [LINT], 'edits': [
        {'file': W + 'features/demo/DemoPanel.tsx',
         'old': "import { buttonClass } from '../../shared/ui/Field.js';",
         'new': "import { buttonClass } from '../../shared/ui/Field.js';\nimport { AdminLayout } from '../../features/admin/layout/AdminLayout.js';\nexport const adminLayoutInMainBundle = AdminLayout;"}]},
]
json.dump(spec, open('/tmp/tmp.1lG8hQGmep/s5b.json', 'w'), indent=1)
