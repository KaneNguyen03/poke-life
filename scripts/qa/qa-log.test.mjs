// Unit tests of qa-log.mjs (QA review 6103674627 on #18: SF3, SF4, N8). Run by qa.test.sh.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { code, formSince, isQaReview, row, SKILL, verdictOf } from './qa-log.mjs';

let pass = 0;
let fail = 0;
const test = (name, fn) => {
  try {
    fn();
    pass++;
    console.log(`ok   ${name}`);
  } catch (e) {
    fail++;
    console.log(`FAIL ${name}\n     ${e.message.split('\n').join('\n     ')}`);
  }
};

const QA = 'Independent QA review by a Claude Opus 5.5 agent working for Kane.';
// #17's third review, in short: "verdict" in a sentence near the top, the real one at the end.
const REVIEW_17 = `${QA}\n\nCI runs npm ci, and the "dependency update" verdict makes such a change look routine.\n\n## Verdict\n\n**Pass.** Merge \`459fa65\`.\n`;

test('SF4: the exact last line is the verdict, in each of its three forms', () => {
  for (const v of ['pass', 'pass with conditions', 'fail'])
    assert.equal(
      verdictOf(`${QA}\n\n## Findings\nVerdict: fail, said a quote\n\nVerdict: ${v}\n`),
      v,
    );
});
test('SF4: anything else as the last line is not a verdict once the form is required', () => {
  for (const last of [
    'Verdict: Pass',
    'Verdict: pass.',
    '**Verdict: pass**',
    'verdict: pass',
    'Verdict: passed',
  ])
    assert.equal(verdictOf(`${QA}\n\n${last}\n`), 'no verdict line', last);
  assert.equal(
    verdictOf(REVIEW_17),
    'no verdict line',
    'the older form is not read for a new review',
  );
});
test('a verdict record placed after the verdict line leaves the review with no verdict line', () => {
  const rec = '```json\n{ "verdict": "pass" }\n```';
  assert.equal(verdictOf(`${QA}\n\n${rec}\n\nVerdict: pass\n`), 'pass');
  assert.equal(verdictOf(`${QA}\n\nVerdict: pass\n\n${rec}\n`), 'no verdict line');
});
test("SF4: a review written before the form: the last Verdict heading or lead, marked 'older form'", () => {
  assert.equal(verdictOf(REVIEW_17, true), 'pass (older form)', '#17: not the sentence on line 3');
  assert.equal(
    verdictOf(`${QA}\n\n## Verdict: **pass with conditions**\n\nmore`, true),
    'pass with conditions (older form)',
  );
  assert.equal(verdictOf(`${QA}\n\n**Verdict: pass.** No Blockers.`, true), 'pass (older form)');
  assert.equal(
    verdictOf(`${QA}\n\n## Verdict: **fail** at \`e7593b7\``, true),
    'fail (older form)',
  );
  assert.equal(
    verdictOf(`${QA}\n\n## Verdict\n\n**Fail** for this head.`, true),
    'fail (older form)',
  );
  assert.equal(
    verdictOf(
      `${QA}\n\n## Verdict: **fail** at \`aaaaaaa\` (the last round)\n\n## Verdict\n\n**Pass.**`,
      true,
    ),
    'pass (older form)',
    'the last heading, not the first',
  );
  assert.equal(verdictOf(`${QA}\n\nNo verdict here.`, true), 'no verdict line');
  assert.equal(verdictOf(`${QA}\n\n## Verdict\n\nUnclear.`, true), 'no verdict line');
});
test('SF4: a row reads the older form only for reviews submitted before the form reached main', () => {
  const base = {
    repo: 'o/r',
    pull: { number: 7, title: 't', state: 'open', head: { sha: 'a'.repeat(40) } },
    statuses: [],
    runs: [],
    tree: [],
    qaSha: 'x',
  };
  const review = (at) => ({ id: 1, body: REVIEW_17, commit_id: 'a'.repeat(40), submitted_at: at });
  const cell = (reviews, since) => row({ ...base, reviews, formSince: since })[2];
  assert.equal(
    cell([review('2026-11-29T10:00:00Z')], null),
    '`pass (older form)`',
    'form not on main yet',
  );
  assert.equal(
    cell([review('2026-11-29T10:00:00Z')], '2026-12-01T00:00:00.000Z'),
    '`pass (older form)`',
    'before',
  );
  assert.equal(
    cell([review('2026-12-02T10:00:00Z')], '2026-12-01T00:00:00.000Z'),
    '`no verdict line`',
    'after: forged older form',
  );
});
test('SF3: a review counts only from the QA account and only when it opens with the QA line', () => {
  assert.ok(isQaReview({ user: { login: 'o' }, body: `${QA}\nVerdict: pass` }, 'o'));
  assert.ok(
    !isQaReview({ user: { login: 'stranger' }, body: `${QA}\nVerdict: pass` }, 'o'),
    'another account',
  );
  assert.ok(
    !isQaReview({ user: { login: 'o' }, body: `drive-by review\n${QA}\nVerdict: pass` }, 'o'),
    'does not open with it',
  );
  assert.ok(!isQaReview({ user: { login: 'o' }, body: null }, 'o'), 'an empty review');
});
test('SF3, N8: untrusted text cannot leave its cell or render as a link', () => {
  assert.equal(code('a | b'), '`a \\| b`');
  assert.equal(code('a\\|b'), '`a\\\\\\|b`', 'a backslash cannot escape the escape');
  assert.equal(code('x`y\nz'), "`x'y z`", 'no backtick or newline gets out of the span');
  assert.equal(code(''), '');
  assert.equal(code('x'.repeat(200)), `\`${'x'.repeat(120)}\``, 'P10 cut at 120 characters');
  assert.equal(code('|'.repeat(200)), `\`${'\\|'.repeat(120)}\``, 'P10 cut before escaping');
  const evil = 'evil | name ](https://evil.example) [l](https://evil.example)';
  const cells = row({
    repo: 'o/r',
    pull: { number: 7, title: evil, state: 'open', head: { sha: 'b'.repeat(40) } },
    reviews: [
      {
        id: 9,
        body: `${QA}\n\nVerdict: ](https://evil.example/forged)`,
        commit_id: 'b'.repeat(40),
        submitted_at: '2026-11-29T00:00:00Z',
      },
    ],
    statuses: [
      {
        context: 'qa-review',
        state: 'success',
        description: evil,
        creator: { login: 'o' },
        updated_at: '2026-11-29T00:00:00Z',
      },
    ],
    runs: [{ id: 5, name: evil, conclusion: 'success' }],
    tree: [],
    qaSha: 'x',
  });
  const line = `| ${cells.join(' | ')} |`;
  assert.equal(line.split(/(?<!\\)\|/).length, 10, 'eight cells, no more');
  const outside = line.replace(/`[^`]*`/g, '');
  assert.ok(!/evil\.example/.test(outside), `text outside code spans: ${outside}`);
});
test('SF4: formSince is the merge time of the first-parent commit that added the exact line to the skill', () => {
  const dir = mkdtempSync(join(tmpdir(), 'qa-form-'));
  const git = (...a) => execFileSync('git', a, { cwd: dir, encoding: 'utf8' });
  const commit = (msg, date) =>
    execFileSync('git', ['commit', '-qm', msg], {
      cwd: dir,
      env: { ...process.env, GIT_AUTHOR_DATE: date, GIT_COMMITTER_DATE: date },
    });
  git('init', '-q', '-b', 'main');
  git('config', 'user.email', 't@t');
  git('config', 'user.name', 't');
  mkdirSync(join(dir, '.claude/skills/review-pr'), { recursive: true });
  writeFileSync(join(dir, SKILL), 'End with a verdict.\n');
  git('add', '-A');
  commit('skill', '2026-11-29T10:00:00Z');
  assert.equal(formSince(dir), null, 'no exact line yet');
  writeFileSync(
    join(dir, SKILL),
    'End with exactly one of:\n\nVerdict: pass\nVerdict: pass with conditions\nVerdict: fail\n',
  );
  // Written on a branch on 12-01, merged on 12-03: a review between the two still used the older
  // form, so the merge time counts, not the branch commit's.
  git('checkout', '-qb', 'skills');
  git('add', '-A');
  commit('form', '2026-12-01T12:00:00Z');
  git('checkout', '-q', 'main');
  execFileSync('git', ['merge', '-q', '--no-ff', '-m', 'merge skills', 'skills'], {
    cwd: dir,
    env: {
      ...process.env,
      GIT_AUTHOR_DATE: '2026-12-03T09:00:00Z',
      GIT_COMMITTER_DATE: '2026-12-03T09:00:00Z',
    },
  });
  writeFileSync(
    join(dir, SKILL),
    'End with exactly one of:\n\nVerdict: pass\nVerdict: pass with conditions\nVerdict: fail\n\nMore.\n',
  );
  git('add', '-A');
  commit('later edit', '2026-12-05T12:00:00Z');
  assert.equal(formSince(dir), '2026-12-03T09:00:00.000Z', 'the merge, not the branch commit');
  rmSync(dir, { recursive: true, force: true });
});

console.log(`qa-log unit tests: ${pass}/${pass + fail} passed`);
process.exit(fail ? 1 : 0);
