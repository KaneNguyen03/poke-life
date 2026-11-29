// Self-test of doc-links.mjs on small repositories built in a temporary directory.
// Run: node scripts/guards/doc-links.test.mjs   (CI: workflow docs, job docs-links)
import { strict as assert } from 'node:assert';
import { spawnSync, execFileSync } from 'node:child_process';
import { copyFileSync, mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { check, slug } from './doc-links.mjs';

const script = fileURLToPath(new URL('./doc-links.mjs', import.meta.url));

function repo(files) {
  const root = mkdtempSync(join(tmpdir(), 'doc-links-'));
  for (const [path, text] of Object.entries(files)) {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), text);
  }
  const r = check(
    root,
    Object.keys(files).filter((f) => f.endsWith('.md')),
  );
  rmSync(root, { recursive: true, force: true });
  return r.problems;
}

const GOOD = {
  'docs/README.md': '# Hub\n\n[Plan](plan.md#the-plan_scope-job) and [x](process/x.md).\n',
  'docs/plan.md': '# Plan\n\n## The plan_scope job\n\n![img](img.png)\n',
  'docs/img.png': '',
  'docs/process/x.md': '# X\n\n[back][hub]\n\n[hub]: ../README.md\n',
  'README.md': '[hub](docs/README.md)\n',
  'CLAUDE.md': '@AGENTS.md\n',
};

const tests = [
  ['a consistent repository passes', () => assert.deepEqual(repo(GOOD), [])],
  [
    'a broken link in a document the hub does not reach fails twice (link, and unreachable)',
    () =>
      assert.deepEqual(repo({ ...GOOD, 'docs/quality/orphan.md': '# O\n\n[x](nope.md)\n' }), [
        'docs/quality/orphan.md: nope.md (no such file)',
        'docs/quality/orphan.md: not reachable from docs/README.md (add it to the hub)',
      ]),
  ],
  [
    'an unreachable document under docs/ fails on its own',
    () =>
      assert.deepEqual(repo({ ...GOOD, 'docs/quality/unreached.md': '# U\n' }), [
        'docs/quality/unreached.md: not reachable from docs/README.md (add it to the hub)',
      ]),
  ],
  [
    'a broken link in CLAUDE.md or a skill fails',
    () =>
      assert.deepEqual(
        repo({
          ...GOOD,
          'CLAUDE.md': '[x](MISSING.md)\n',
          '.claude/skills/s/SKILL.md': '[r](ref.md)\n',
        }),
        [
          'CLAUDE.md: MISSING.md (no such file)',
          '.claude/skills/s/SKILL.md: ref.md (no such file)',
        ],
      ),
  ],
  [
    'a wrong anchor and a broken reference-style link fail',
    () =>
      assert.deepEqual(
        repo({
          ...GOOD,
          'docs/process/x.md':
            '# X\n\n[a](../plan.md#the-planscope-job)\n\n[r][r]\n\n[r]: ../gone.md\n[h]: ../README.md\n',
        }),
        [
          'docs/process/x.md: ../plan.md#the-planscope-job (no heading #the-planscope-job)',
          'docs/process/x.md: ../gone.md (no such file)',
        ],
      ),
  ],
  [
    'links inside ``` and ~~~ fences are ignored',
    () =>
      assert.deepEqual(
        repo({
          ...GOOD,
          'README.md': '[hub](docs/README.md)\n\n```\n[x](a.md)\n```\n\n~~~\n[y](b.md)\n~~~\n',
        }),
        [],
      ),
  ],
  [
    'a missing hub fails',
    () => {
      const { 'docs/README.md': _hub, ...rest } = GOOD;
      assert.ok(repo(rest).includes('docs/README.md: the hub is missing'));
    },
  ],
  [
    'GitHub keeps underscores and hyphens in anchors',
    () => assert.equal(slug('The `plan_scope` job: 9a-b'), 'the-plan_scope-job-9a-b'),
  ],
  [
    'run from a path with a space and through a symlink, the script still checks (and fails a broken link)',
    () => {
      const root = mkdtempSync(join(tmpdir(), 'doc links '));
      mkdirSync(join(root, 'scripts/guards'), { recursive: true });
      mkdirSync(join(root, 'docs'));
      copyFileSync(script, join(root, 'scripts/guards/doc-links.mjs'));
      writeFileSync(join(root, 'docs/README.md'), '# Hub\n\n[x](missing.md)\n');
      execFileSync('git', ['init', '-q'], { cwd: root });
      execFileSync('git', ['add', '-A'], { cwd: root });
      symlinkSync(join(root, 'scripts/guards/doc-links.mjs'), join(root, 'link to doc-links.mjs'));
      for (const entry of [
        join(root, 'scripts/guards/doc-links.mjs'),
        join(root, 'link to doc-links.mjs'),
      ]) {
        const r = spawnSync(process.execPath, [entry], { encoding: 'utf8' });
        assert.equal(r.status, 1, `${entry}: exit ${r.status}, stdout "${r.stdout}"`);
        assert.match(r.stderr, /missing\.md \(no such file\)/);
      }
      rmSync(root, { recursive: true, force: true });
    },
  ],
];

let failed = 0;
for (const [name, fn] of tests) {
  try {
    fn();
    console.log(`ok   ${name}`);
  } catch (e) {
    failed++;
    console.error(`FAIL ${name}\n     ${String(e.message).split('\n').join('\n     ')}`);
  }
}
console.log(`doc-links self-test: ${tests.length - failed}/${tests.length} passed`);
process.exit(failed ? 1 : 0);
