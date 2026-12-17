import { readFileSync, writeFileSync } from 'node:fs';
const f = 'docs/process/plan-scope.json';
const s = JSON.parse(readFileSync(f, 'utf8'));
const which = process.argv[2];
if (which === 'B2') s.sections['14'].paths.push('apps/web/src/{*.ts,*.tsx}');
if (which === 'B3') s.productPaths.push('apps/{a?,b}/**');
if (which === 'EMPTY') s.productPaths.push('apps/{}/x');
writeFileSync(f, `${JSON.stringify(s, null, 2)}\n`);
