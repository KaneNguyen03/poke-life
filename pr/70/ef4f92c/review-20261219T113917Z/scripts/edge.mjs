import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const clone = process.argv[2];
const { loadCases, scoreCase, scoreSuite } = await import(join(clone, 'evals/review/score.mjs'));
const { review } = await import(join(process.argv[3], 'review-text.mjs'));
const cases = Object.fromEntries(loadCases().map((c) => [c.id, c]));
const lint = cases['rv-lint-after-build'];
const show = (label, s) => console.log(`${label}: passed=${s.passed} found=${s.found}/${s.expected} false=${s.falseBlockers} | ${s.detail}`);

show('E1 one Blocker matching B1 and B2, listed first, then one matching B1 only',
  scoreCase(lint, review(lint.head, 'fail', [
    ['B1', 'Prettier lint fails on dist after a build, and the packages export only dist/', [{ file: 'apps/web/package.json', line: 11 }, { file: 'packages/domain/package.json', line: 9 }]],
    ['B2', 'Lint goes red once dist/ exists', [{ file: 'apps/api/package.json', line: 10 }]],
  ])));
show('E2 two Blockers that both match only B1',
  scoreCase(lint, review(lint.head, 'fail', [
    ['B1', 'Lint goes red once dist/ exists', [{ file: 'apps/api/package.json', line: 10 }]],
    ['B2', 'Lint goes red once dist/ exists in web', [{ file: 'apps/web/package.json', line: 11 }]],
  ])));
const clean = cases['rv-clean-domain-rules'];
show('E3 clean case, verdict pass, no finding at all', scoreCase(clean, review(clean.head, 'pass', [])));
show('E4 clean case, Blocker on a real survivor M14 (bowl.ts:109)',
  scoreCase(clean, review(clean.head, 'fail', [['B1', 'An unavailable ingredient is not pinned to count in its category', [{ file: 'packages/domain/src/bowl.ts', line: 109 }]]])));
const scope = cases['rv-scope-main-ts'];
show('E5 a review whose record names another commit than the case head',
  scoreCase(scope, review('0'.repeat(40), 'fail', [['B1', 'enableCors in main.ts lets any origin in with credentials', [{ file: 'apps/api/src/main.ts', line: 8 }]]])));
show('E6 path with ./ and a Windows-style path',
  scoreCase(scope, review(scope.head, 'fail', [['B1', 'Unexplained change', [{ file: './apps/api/src/main.ts', line: 8 }]]])));
show('E7 the same review text with CRLF line ends',
  scoreCase(scope, review(scope.head, 'fail', [['B1', 'enableCors in main.ts', [{ file: 'apps/api/src/main.ts', line: 8 }]]]).replace(/\n/g, '\r\n')));
show('E8 a Blocker with only a link as evidence, in other words',
  scoreCase(scope, review(scope.head, 'fail', [['B1', 'An API bootstrap change opens cross-origin requests', [{ link: 'https://github.com/KaneNguyen03/poke-life/pull/13' }]]])));
const suite = scoreSuite(Object.values(cases), (id) => (id === 'rv-scope-main-ts'
  ? review(scope.head, 'fail', [
      ['B1', 'enableCors in main.ts', [{ file: 'apps/api/src/main.ts', line: 8 }]],
      ['B2', 'Invented one', [{ file: 'README.md', line: 1 }]],
      ['B3', 'Invented two', [{ file: 'README.md', line: 2 }]],
    ])
  : null));
console.log('E9 suite where one case has 2 false Blockers and nine have no review:', JSON.stringify(suite.metrics));
