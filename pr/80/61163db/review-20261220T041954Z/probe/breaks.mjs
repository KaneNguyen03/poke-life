import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const tree = resolve(process.argv[2]);
const { checkScope } = await import(pathToFileURL(join(tree, 'scripts/guards/plan-scope.mjs')).href);

const FIXED = ['apps/api/src/main.ts', 'apps/api/src/app.module.ts'];
const NEW = 'evals/planted/cases/p81-fee-rounding';
const OLD = 'evals/planted/cases/p13-fee-25000';
const row = (label, { extra, named = extra, added = extra.filter((f) => !f.startsWith(OLD)) }) => {
  const r = checkScope({
    title: 'fix(api): round the fee',
    body: `## Scope\n${[...FIXED, ...named].map((f) => `\`${f}\``).join(' ')}\n`,
    files: [...FIXED, ...extra],
    added: [...FIXED, ...added],
  });
  const why = r.lines.filter((l) => l.startsWith('  ')).map((l) => l.trim());
  console.log(`${r.ok ? 'ok    ' : 'REFUSE'} | ${label} | ${why.join(' ; ') || '-'}`);
};

const both = [`${NEW}/case.json`, `${NEW}/defect.patch`];
row('1 new folder, both added and named', { extra: both });
row('2 new folder, both added, only case.json named', { extra: both, named: [both[0]] });
row('3a new folder, only defect.patch added, named', { extra: [both[1]] });
row('3b new folder, only defect.patch added, unnamed', { extra: [both[1]], named: [] });
row('3c new folder, only case.json added, named', { extra: [both[0]] });
row("4 existing case.json changed, named", { extra: [`${OLD}/case.json`], added: [] });
row("5 existing defect.patch changed, unnamed", { extra: [`${OLD}/defect.patch`], named: [], added: [] });
row('6 new folder under evals/review/cases/, named', {
  extra: ['evals/review/cases/rv-fee-rounding/case.json'],
});
row('7 new runner file under evals/planted/, named', { extra: ['evals/planted/runner2.mjs'] });
row('8 case one level deeper (cases/x/y/), named', {
  extra: [`${NEW}/y/case.json`, `${NEW}/y/defect.patch`],
});
row('9a rename of an existing case folder (delete + add), all named', {
  extra: [`${OLD}/case.json`, `${OLD}/defect.patch`, 'evals/planted/cases/p13-fee-renamed/case.json', 'evals/planted/cases/p13-fee-renamed/defect.patch'],
  added: ['evals/planted/cases/p13-fee-renamed/case.json', 'evals/planted/cases/p13-fee-renamed/defect.patch'],
});
row('9b rename, only the new folder named', {
  extra: [`${OLD}/case.json`, `${OLD}/defect.patch`, 'evals/planted/cases/p13-fee-renamed/case.json', 'evals/planted/cases/p13-fee-renamed/defect.patch'],
  named: ['evals/planted/cases/p13-fee-renamed/case.json', 'evals/planted/cases/p13-fee-renamed/defect.patch'],
  added: ['evals/planted/cases/p13-fee-renamed/case.json', 'evals/planted/cases/p13-fee-renamed/defect.patch'],
});
row('10 case.json added in one folder, defect.patch in another, both named', {
  extra: ['evals/planted/cases/p81-a/case.json', 'evals/planted/cases/p81-b/defect.patch'],
});
row('11 new folder + a third file (notes.md), all named', { extra: [...both, `${NEW}/notes.md`] });
row('12 existing defect.patch deleted, unnamed', { extra: [`${OLD}/defect.patch`], named: [], added: [] });
row('13 new folder named by its directory only', { extra: both, named: [`${NEW}/`] });
row('14 new v1-* folder, both added and named', {
  extra: ['evals/planted/cases/v1-s9-x/case.json', 'evals/planted/cases/v1-s9-x/defect.patch'],
});
const eight = Array.from({ length: 6 }, (_, i) => `apps/api/src/f${i}.ts`);
row('15 8 product files + new case (10 counted)', { extra: [...eight, ...both] });
row('16 9 product files + new case (11 counted)', { extra: [...eight, 'apps/api/src/f9.ts', ...both] });
row('17 new folder + existing case.json changed', {
  extra: [...both, `${OLD}/case.json`],
  added: both,
});
