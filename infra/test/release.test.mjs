import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { after, before, describe, it } from 'node:test';

const repo = resolve(import.meta.dirname, '../..');
const workflow = readFileSync(join(repo, '.github/workflows/release.yml'), 'utf8');
const publish = workflow.slice(workflow.indexOf('\n  publish:'));
const CHECK = 'The tag is v<number>.<number>.<number> on main';

function runBlockOf(stepName) {
  const lines = publish.split('\n');
  const at = lines.findIndex((line) => line.trim() === `- name: ${stepName}`);
  assert.notEqual(at, -1, `publish has no step named "${stepName}"`);
  const run = lines[at + 1];
  assert.equal(run.trim(), 'run: |');
  const indent = run.indexOf('run:') + 2;
  const block = [];
  for (const line of lines.slice(at + 2)) {
    if (line.trim() && line.length - line.trimStart().length < indent) break;
    block.push(line.slice(indent));
  }
  return block.join('\n');
}

let dir;
const commits = {};
before(() => {
  dir = mkdtempSync(join(tmpdir(), 'release-test-'));
  const git = (...args) =>
    execFileSync('git', ['-c', 'user.name=test', '-c', 'user.email=test@test', ...args], {
      cwd: dir,
      encoding: 'utf8',
    }).trim();
  git('init', '-q', '-b', 'main');
  git('commit', '-q', '--allow-empty', '-m', 'old release');
  commits.old = git('rev-parse', 'HEAD');
  git('commit', '-q', '--allow-empty', '-m', 'main');
  commits.main = git('rev-parse', 'HEAD');
  git('update-ref', 'refs/remotes/origin/main', commits.main);
  git('checkout', '-q', '-b', 'side', commits.old);
  git('commit', '-q', '--allow-empty', '-m', 'not on main');
  commits.side = git('rev-parse', 'HEAD');
});
after(() => rmSync(dir, { recursive: true, force: true }));

function check(tag, commit) {
  return spawnSync('bash', ['--noprofile', '--norc', '-eo', 'pipefail', '-c', runBlockOf(CHECK)], {
    cwd: dir,
    encoding: 'utf8',
    env: { PATH: process.env.PATH, GITHUB_REF_NAME: tag, GITHUB_SHA: commits[commit] },
  });
}

describe('release.yml publishes only a v<number>.<number>.<number> tag on main', () => {
  it('checks the tag before it builds, logs in or pushes', () => {
    const order = [`- name: ${CHECK}`, 'docker build', 'docker login', 'docker push'].map((text) =>
      publish.indexOf(text),
    );
    assert.ok(order[0] !== -1 && order.every((at, i) => i === 0 || at > order[i - 1]), `${order}`);
    assert.match(publish, /fetch-depth: 0/);
  });

  for (const [tag, commit] of [
    ['v1.2.3', 'main'],
    ['v10.0.12', 'old'],
  ])
    it(`passes ${tag} on a commit of main (${commit})`, () => {
      const run = check(tag, commit);
      assert.equal(run.status, 0, run.stdout + run.stderr);
    });

  for (const tag of ['vnext', 'v1.2', 'v1.2.3-rc.1', 'v1.2.3.4', 'version1.2.3', 'v1.x.3'])
    it(`fails ${tag}, saying the form`, () => {
      const run = check(tag, 'main');
      assert.equal(run.status, 1);
      assert.match(run.stdout, /^::error::the tag is not v<number>\.<number>\.<number>/m);
    });

  it('fails v1.2.3 on a commit that is not on main, saying so', () => {
    const run = check('v1.2.3', 'side');
    assert.equal(run.status, 1);
    assert.match(run.stdout, /^::error::the tagged commit is not on main/m);
  });
});
