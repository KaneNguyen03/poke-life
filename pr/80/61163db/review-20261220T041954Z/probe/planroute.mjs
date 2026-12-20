import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
const tree = resolve(process.argv[2]);
const { checkScope, loadScope } = await import(pathToFileURL(join(tree, 'scripts/guards/plan-scope.mjs')).href);
const scope = loadScope();
const [id, sec] = Object.entries(scope.sections).find(([k]) => k === '19') ?? Object.entries(scope.sections).at(-1);
const r = checkScope({ title: sec.title, body: '', files: ['evals/planted/cases/p99-new/defect.patch'], added: ['evals/planted/cases/p99-new/defect.patch'] });
console.log(`section ${id} "${sec.title}": ok=${r.ok} route=${r.route}\n${r.lines.join('\n')}`);
