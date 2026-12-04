import { randomUUID } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const [dir, suite, code, log] = process.argv.slice(2);
let output = '';
try {
  output = readFileSync(log, 'utf8');
} catch (error) {
  output = `(no output: ${error.message})`;
}
const lines = output
  .replace(/\x1b\[[0-9;]*[A-Za-z]/g, '')
  .trimEnd()
  .split('\n');
const cause = [
  ...new Set(
    lines
      .map((l) => l.trim())
      .filter((l) => /\bFAIL\b|Error:|ERROR: Coverage|Unhandled|^Test Files\b|^Tests\b/.test(l)),
  ),
].slice(0, 30);
const tail = [...cause, '', '--- last lines of the output ---', ...lines.slice(-60)].join('\n');
const uuid = randomUUID();
const now = Date.now();
writeFileSync(
  join(dir, `${uuid}-result.json`),
  JSON.stringify({
    uuid,
    name: `${suite}: the test command exited ${code}`,
    fullName: `poke-life#suite-exit#${suite}`,
    historyId: `poke-life-suite-exit-${suite}`,
    status: 'broken',
    stage: 'finished',
    description:
      'The suite as a whole failed, whatever its cases show: an import error, a failing hook, an unhandled error or a coverage threshold can fail a run whose cases passed or were skipped. The details hold the last lines of its output.',
    statusDetails: {
      message: `The ${suite} test command exited ${code}; its last lines of output are below.`,
      trace: tail,
    },
    start: now,
    stop: now,
    labels: [
      { name: 'feature', value: 'Test run' },
      { name: 'story', value: `${suite} suite` },
      { name: 'suite', value: 'Suite exit status' },
    ],
  }),
);
