import { readFileSync, appendFileSync } from 'node:fs';
import { createVitest } from 'vitest/node';
// count-runner.mjs <n> <result-log>: runs src/repair.test.ts n times in one Vitest instance; the setup file logs line 137's count.
const n = Number(process.argv[2]), out = process.argv[3], countLog = process.env.REPAIR_COUNT_LOG;
const vitest = await createVitest('test', { config: 'vitest.count.config.mjs', watch: false, reporters: [] });
const specs = await vitest.getRelevantTestSpecifications(['src/repair.test.ts']);
if (specs.length !== 1) throw new Error(`expected one spec, got ${specs.length}`);
let failed = 0;
for (let i = 1; i <= n; i++) {
  const r = await vitest.runTestSpecifications(specs);
  const tests = r.testModules.flatMap((m) => [...m.children.allTests()]);
  const bad = tests.filter((t) => t.result().state !== 'passed');
  const counts = readFileSync(countLog, 'utf8').trim().split('\n');
  const line = `run ${i} tests ${tests.length} failed ${bad.length} count ${counts.at(-1)} logged ${counts.length}` +
    (bad.length ? ` :: ${bad.map((t) => `${t.name} :: ${t.result().errors?.[0]?.message}`).join(' | ')}` : '') + (r.unhandledErrors.length ? ` unhandled ${r.unhandledErrors.length}` : '');
  if (bad.length || r.unhandledErrors.length) failed++;
  appendFileSync(out, line + '\n');
}
appendFileSync(out, `done: ${n} runs, ${failed} with a failure\n`);
await vitest.close();
