import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { chmodSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { test } from 'node:test';

const script = resolve(import.meta.dirname, 'allure-run.sh');

test('missing credentials or sender stops before npm, without reading credentials', () => {
  const dir = mkdtempSync(join(tmpdir(), 'allure-guard-'));
  try {
    const run = () =>
      spawnSync('bash', [script], {
        env: { ...process.env, HOME: dir, GITHUB_ACTIONS: '' },
        encoding: 'utf8',
      });
    let result = run();
    assert.equal(result.status, 1);
    assert.match(result.stderr, /missing readable ~\/.config\/allure\/poke-life.env/);
    assert.equal(result.stdout, '');
    mkdirSync(join(dir, '.config/allure'), { recursive: true });
    writeFileSync(join(dir, '.config/allure/poke-life.env'), 'exit 99\n');
    result = run();
    assert.equal(result.status, 1);
    assert.match(result.stderr, /missing executable ~\/.config\/allure\/send-results.sh/);
    assert.equal(result.stdout, '');
    writeFileSync(join(dir, '.config/allure/send-results.sh'), 'exit 98\n');
    chmodSync(join(dir, '.config/allure/send-results.sh'), 0o600);
    result = run();
    assert.equal(result.status, 1);
    assert.match(result.stderr, /missing executable/);
    result = spawnSync('bash', [script], {
      env: { ...process.env, HOME: dir, GITHUB_ACTIONS: 'true' },
      encoding: 'utf8',
    });
    assert.equal(result.status, 1);
    assert.match(result.stderr, /never in GitHub Actions/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('external video is copied, labelled and sized; empty results cannot upload', () => {
  const dir = mkdtempSync(join(tmpdir(), 'allure-video-'));
  try {
    const out = join(dir, 'results');
    mkdirSync(out);
    let result = spawnSync(
      process.execPath,
      [join(import.meta.dirname, 'allure/check-results.mjs'), out],
      { encoding: 'utf8' },
    );
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /No Allure cases/);
    const video = join(dir, 'source.webm');
    writeFileSync(video, Buffer.from([0, 1, 2, 3]));
    result = spawnSync(
      process.execPath,
      [join(import.meta.dirname, 'allure/video.mjs'), out, video],
      { encoding: 'utf8' },
    );
    assert.equal(result.status, 0, result.stderr);
    result = spawnSync(
      process.execPath,
      [join(import.meta.dirname, 'allure/check-results.mjs'), out],
      { encoding: 'utf8' },
    );
    assert.equal(result.status, 0, result.stderr);
    assert.match(result.stdout, /1 cases, 2 files/);
    result = spawnSync(
      process.execPath,
      [join(import.meta.dirname, 'allure/video.mjs'), out, video, video],
      { encoding: 'utf8' },
    );
    assert.equal(result.status, 0, result.stderr);
    result = spawnSync(
      process.execPath,
      [join(import.meta.dirname, 'allure/check-results.mjs'), out],
      { encoding: 'utf8' },
    );
    assert.match(result.stdout, /2 cases, 5 files/);
    assert.deepEqual([...readFileSync(video)], [0, 1, 2, 3]);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('a suite that wrote no results stops the run before the merge', () => {
  const run = mkdtempSync(join(tmpdir(), 'allure-suites-'));
  try {
    const check = join(import.meta.dirname, 'allure/check-results.mjs');
    for (const suite of ['api', 'domain']) mkdirSync(join(run, suite));
    writeFileSync(join(run, 'api', 'a-result.json'), '{}');
    writeFileSync(join(run, 'domain', 'environment.properties'), '');
    let result = spawnSync(process.execPath, [check, run, 'api', 'domain'], { encoding: 'utf8' });
    assert.equal(result.status, 1);
    assert.match(result.stderr, /No Allure results from domain: a --reporter on the command line/);
    writeFileSync(join(run, 'domain', 'b-result.json'), '{}');
    result = spawnSync(process.execPath, [check, run, 'api', 'domain'], { encoding: 'utf8' });
    assert.equal(result.status, 0, result.stderr);
    const script = readFileSync(join(import.meta.dirname, 'allure-run.sh'), 'utf8');
    assert.match(
      script,
      /check-results\.mjs "\$run" api web domain contracts integration\n(.*\n)*.*send-results\.sh/,
    );
  } finally {
    rmSync(run, { recursive: true, force: true });
  }
});
