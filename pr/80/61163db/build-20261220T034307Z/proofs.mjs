const { checkScope } = await import(`${process.argv[2]}/scripts/guards/plan-scope.mjs`);
const FIXED = ['packages/domain/src/bowl.ts', 'packages/domain/src/bowl.test.ts'];
const NEW = [
  'evals/planted/cases/p81-fee-rounding/case.json',
  'evals/planted/cases/p81-fee-rounding/defect.patch',
];
const OLD = 'evals/planted/cases/p13-fee-25000';
const REVIEW = 'evals/review/cases/rv-fee-rounding/case.json';
const run = (label, extra, named, added) => {
  const r = checkScope({
    title: 'fix(domain): round the fee',
    body: `## Scope\n${named.map((f) => `\`${f}\``).join(' ')}\n`,
    files: [...FIXED, ...extra],
    added,
  });
  console.log(`${label}: ok=${r.ok} route=${r.route}`);
  for (const l of r.lines.slice(1)) console.log(`    ${l}`);
};
run('proof 1, new case added and named', NEW, [...FIXED, ...NEW], [...FIXED, ...NEW]);
run('proof 1, new defect.patch not named', NEW, [...FIXED, NEW[0]], [...FIXED, ...NEW]);
run('proof 2, existing case.json changed', [`${OLD}/case.json`], [...FIXED, `${OLD}/case.json`], FIXED);
run('proof 3, review case added and named', [REVIEW], [...FIXED, REVIEW], [...FIXED, REVIEW]);
