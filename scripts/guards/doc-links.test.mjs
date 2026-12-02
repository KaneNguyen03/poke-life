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
  [
    'S3: a bare $1 or $ARGUMENTS in a skill fails; ${1} and $n pass',
    () => {
      const skill = (body) => ({
        ...GOOD,
        '.claude/skills/x/SKILL.md': `---\nname: x\n---\n${body}\n`,
      });
      const p = repo(skill('step() { n=$1; shift; }'));
      assert.equal(p.length, 1);
      assert.match(p[0], /SKILL\.md: `\$1` is replaced by the skill's argument/);
      assert.equal(repo(skill('all: $ARGUMENTS')).length, 1);
      assert.deepEqual(repo(skill('step() { n=${1}; shift; echo "$n $? $@"; }')), []);
      assert.deepEqual(
        repo({ ...GOOD, 'docs/plan.md': '# Plan\n\n## The plan_scope job\n\ncost $1\n' }),
        [],
        'only skills',
      );
    },
  ],
  [
    'S4: a path a skill or AGENTS.md names must exist, in code or prose; build output is skipped',
    () => {
      const files = {
        ...GOOD,
        'scripts/qa/save-log.sh': '',
        'AGENTS.md':
          'Run `scripts/qa/save-log.sh`, see `.claude/hooks/README.md`, after build `apps/api/dist/main.js`.\n',
        '.claude/skills/x/SKILL.md':
          '---\nname: x\n---\n```sh\nnode evals/planted/run.mjs\nscripts/qa/save-log.sh $log "pr/1/x"\n```\n',
      };
      assert.deepEqual(repo(files).sort(), [
        '.claude/skills/x/SKILL.md: names evals/planted/run.mjs, which does not exist',
        'AGENTS.md: names .claude/hooks/README.md, which does not exist',
      ]);
      assert.deepEqual(
        repo({
          ...files,
          'docs/process/y.md': '`evals/nope.mjs`\n',
          'docs/README.md': GOOD['docs/README.md'] + '[y](process/y.md)\n',
        }).length,
        2,
        'other documents are not held to it',
      );
    },
  ],
  [
    'S4: an npm script a skill names must exist, at the root or in the named workspace',
    () => {
      const files = {
        ...GOOD,
        'package.json': JSON.stringify({ scripts: { 'db:reset': 'x', lint: 'x' } }),
        'apps/api/package.json': JSON.stringify({
          name: '@poke-life/api',
          scripts: { 'test:int': 'x' },
        }),
        '.claude/skills/x/SKILL.md':
          '---\nname: x\n---\n`npm run db:reset`, `npm run -s lint`, `npm run test:int -w @poke-life/api`.\n',
      };
      assert.deepEqual(repo(files), []);
      const bad = {
        ...files,
        '.claude/skills/x/SKILL.md':
          '---\nname: x\n---\n`npm run dev:env` and `npm run test:e2e -w @poke-life/api` and `npm run x -w @poke-life/nope`.\n',
      };
      assert.deepEqual(repo(bad), [
        '.claude/skills/x/SKILL.md: names `npm run dev:env`, which is not a script',
        '.claude/skills/x/SKILL.md: names `npm run test:e2e` -w @poke-life/api, which is not a script',
        '.claude/skills/x/SKILL.md: names workspace @poke-life/nope, which does not exist',
      ]);
    },
  ],
  [
    'N1: a skill that deletes by glob, clones or brings compose down itself fails; the ten lines of review 6108895653 on #22',
    () => {
      const skill = (line) => ({
        ...GOOD,
        'infra/compose.dev.yml': '',
        'scripts/docker.sh': '',
        'package.json': JSON.stringify({ scripts: { 'db:destroy': 'x' } }),
        '.claude/skills/x/SKILL.md': `---\nname: x\n---\n\n${line}\n`,
      });
      const cases = [
        ['`git clone -q . /tmp/qa22 && cd /tmp/qa22`', 'fail'],
        ['`scripts/docker.sh compose -f infra/compose.dev.yml down -v`', 'fail'],
        ['`rm -rf /x/planted-*/`', 'fail'],
        ['`rm -Rf ../planted-*`', 'fail'],
        ['`find . -maxdepth 1 -name "planted-*" -exec rm -rf {} +`', 'fail'],
        ['Agents share `/tmp` on this host, so make every folder with `mktemp -d`.', 'pass'],
        ['Never write directly under /tmp/ on this host.', 'pass'],
        ['Run `mktemp -d /tmp/qa-XXXXXX` and note the path.', 'pass'],
        ['Then `rm -rf <scratch>`, that exact path.', 'pass'],
        ['Plain compose cannot bring the database down; use `npm run db:destroy`.', 'pass'],
      ];
      for (const [line, want] of cases) {
        const p = repo(skill(line));
        assert.equal(p.length ? 'fail' : 'pass', want, `${line}: ${p.join('; ')}`);
        if (want === 'fail')
          assert.match(p[0], /SKILL\.md: (deletes by glob|makes or removes a checkout itself) \(/);
      }
    },
  ],
  [
    'N4: git clone in prose passes, and git clone in skill code fails',
    () => {
      const skill = (body) => ({
        ...GOOD,
        '.claude/skills/x/SKILL.md': `---\nname: x\n---\n${body}\n`,
      });
      assert.deepEqual(
        repo(skill('Never run git clone yourself: `scratch.sh new` makes the clone.')),
        [],
      );
      assert.equal(repo(skill('```sh\ngit clone -q . /tmp/qa22\n```')).length, 1);
      assert.equal(
        repo(skill('Run `git clone -q . /tmp/qa22` only in a disposable repo.')).length,
        1,
      );
    },
  ],
  [
    'N1: every recursive rm spelling with a glob, and find -delete or -exec rm, fails; exact paths pass',
    () => {
      const p = (line) =>
        repo({ ...GOOD, '.claude/skills/x/SKILL.md': `---\nname: x\n---\n${line}\n` });
      for (const line of [
        'rm -fr /tmp/x-*',
        'rm -r -f planted-?',
        'rm --recursive --force a/[0-9]',
        'rm -vR a/*.log',
        'sudo rm -rf -- "/tmp/planted-*"',
        '```sh\nfind /tmp -name "tmp.*" -delete\n```',
        'find . -type d -execdir rm -r {} +',
      ])
        assert.equal(p(line).length, 1, line);
      for (const line of [
        'rm -rf <scratch>',
        'rm -f a*.txt',
        'rm -rf /tmp/tmp.Abc123',
        'find . -name "*.md"',
      ])
        assert.deepEqual(p(line), [], line);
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
