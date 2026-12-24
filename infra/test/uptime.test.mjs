import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { after, describe, it } from 'node:test';

const repo = resolve(import.meta.dirname, '../..');
const workflow = readFileSync(join(repo, '.github/workflows/uptime.yml'), 'utf8');
const API = 'https://poke-api.kanenguyen.com/api/v1/readyz';
const WEB = 'https://poke.kanenguyen.com/';
const made = [];
after(() => made.forEach((dir) => rmSync(dir, { recursive: true, force: true })));

const script = (() => {
  const lines = workflow.split('\n');
  const start = lines.findIndex((line) => line === '        run: |') + 1;
  const body = [];
  for (const line of lines.slice(start)) {
    if (line !== '' && !line.startsWith('          ')) break;
    body.push(line.slice(10));
  }
  return body.join('\n');
})();
const issueTitle = /^ {6}ISSUE_TITLE: '(.+)'$/m.exec(workflow)?.[1];

const CURL = `#!/usr/bin/env bash
printf 'curl %s\\n' "\${*: -1}" >> "$CALLS"
case "\${*: -1}" in
  ${API}) printf '%s' "$STAND_IN_API" ;;
  ${WEB}) printf '%s' "$STAND_IN_WEB" ;;
esac
[[ -n "\${STAND_IN_CURL_EXIT-}" ]] && exit "$STAND_IN_CURL_EXIT"
exit 0
`;
const GH = `#!/usr/bin/env bash
printf 'gh %s\\n' "$*" >> "$CALLS"
case "$1 $2" in
  "run list") printf '%s\\n' "$STAND_IN_PREVIOUS" ;;
  "issue list") printf '%s\\n' "\${STAND_IN_OPEN-}" ;;
  "issue create") printf '%s\\0' "$*" >> "$CALLS.created" ;;
esac
exit 0
`;

function check({ api = '200', web = '200', previous = 'success', open = '', curlExit } = {}) {
  const dir = mkdtempSync(join(tmpdir(), 'uptime-test-'));
  made.push(dir);
  writeFileSync(join(dir, 'curl'), CURL, { mode: 0o755 });
  writeFileSync(join(dir, 'gh'), GH, { mode: 0o755 });
  const calls = join(dir, 'calls');
  const run = spawnSync('bash', ['--noprofile', '--norc', '-eo', 'pipefail', '-c', script], {
    encoding: 'utf8',
    env: {
      PATH: `${dir}:${process.env.PATH}`,
      CALLS: calls,
      ISSUE_TITLE: issueTitle,
      GITHUB_SERVER_URL: 'https://github.com',
      GITHUB_REPOSITORY: 'owner/repo',
      GITHUB_RUN_ID: '123',
      STAND_IN_API: api,
      STAND_IN_WEB: web,
      STAND_IN_PREVIOUS: previous,
      STAND_IN_OPEN: open,
      ...(curlExit ? { STAND_IN_CURL_EXIT: curlExit } : {}),
    },
  });
  const all = existsSync(calls) ? readFileSync(calls, 'utf8').trim().split('\n') : [];
  return {
    ...run,
    curls: all.filter((call) => call.startsWith('curl ')),
    gh: all.filter((call) => call.startsWith('gh ')),
    created: existsSync(`${calls}.created`)
      ? readFileSync(`${calls}.created`, 'utf8').split('\0').slice(0, -1)
      : [],
  };
}

describe('.github/workflows/uptime.yml, while off', () => {
  it('has one job, which runs only when the repository variable UPTIME_ENABLED is true', () => {
    assert.deepEqual(workflow.slice(workflow.indexOf('\njobs:\n')).match(/^ {2}[a-z-]+:$/gm), [
      '  probe:',
    ]);
    assert.match(workflow, /^ {4}if: vars\.UPTIME_ENABLED == 'true'$/m);
    assert.equal(workflow.match(/^ {4}if: /gm)?.length, 1);
  });

  it('starts on its schedule every 15 minutes or by hand, never on a push or a pull request', () => {
    assert.match(
      workflow,
      /^on:\n {2}schedule:\n {4}- cron: '\*\/15 \* \* \* \*'\n {2}workflow_dispatch:\n\n/m,
    );
  });

  it('asks for reading the runs of its workflow and for writing issues, and nothing else', () => {
    assert.match(workflow, /^permissions:\n {2}actions: read\n {2}issues: write\n\n/m);
    assert.doesNotMatch(workflow.slice(workflow.indexOf('jobs:')), /permissions:/);
  });
});

describe('.github/workflows/uptime.yml, once on', () => {
  it('passes and calls GitHub for nothing when /readyz and the web root answer 200', () => {
    const run = check();
    assert.equal(run.status, 0, run.stderr);
    assert.deepEqual(run.curls, [`curl ${API}`, `curl ${WEB}`]);
    assert.deepEqual(run.gh, []);
  });

  it('fails, but opens no issue, on a first failure', () => {
    const run = check({ api: '503', previous: 'success' });
    assert.equal(run.status, 1);
    assert.deepEqual(run.gh, [
      'gh run list --workflow uptime.yml --status completed --limit 1 --json conclusion --jq .[0].conclusion // ""',
    ]);
    assert.match(run.stdout, /an issue opens if the next one fails too/);
  });

  it('opens no issue when the run before was not a failure: skipped while off, or cancelled', () => {
    for (const previous of ['skipped', 'cancelled', ''])
      assert.deepEqual(check({ api: '503', previous }).created, []);
  });

  it('opens one issue after two failures in a row, naming what failed', () => {
    const run = check({ web: '000', curlExit: '28', previous: 'failure' });
    assert.equal(run.status, 1);
    assert.equal(run.created.length, 1);
    assert.match(run.created[0], new RegExp(`^issue create --title ${issueTitle} --body `));
    assert.match(run.created[0], /- https:\/\/poke\.kanenguyen\.com\/ answered 000/);
    assert.match(run.created[0], /actions\/runs\/123/);
  });

  it('opens no second issue while the first one is open', () => {
    const run = check({ api: '502', previous: 'failure', open: '41' });
    assert.equal(run.status, 1);
    assert.deepEqual(run.created, []);
    assert.match(run.stdout, /issue #41 is still open/);
  });
});
