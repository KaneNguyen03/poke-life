#!/usr/bin/env node
// The v1 defect register (docs/quality/v1-defects.json) is complete and honest:
//   - every defect in docs/v1-inventory.md section 5 has exactly one entry, and no other ids;
//   - every entry names a plan PR that exists (pending, done) or a decision (cut);
//   - a `done` entry's test exists: the file is there and holds the test title or string, or its
//     `proof` (a git grep) holds;
//   - a `pending` entry whose plan PR has landed its expected test is reported, so it is moved;
//   - docs/quality/v1-defects.md is the rendering of the JSON (`--write` regenerates it).
//   node scripts/guards/defect-register.mjs [--write]      (CI: workflow defect-register)
// Prevents: a register that claims a defect is gone while the test that proves it was renamed,
// moved or deleted, and a defect silently dropped from the list.
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, realpathSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

export const root =
  process.env.REGISTER_ROOT ?? resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const read = (p) => readFileSync(join(root, p), 'utf8');

export function inventoryIds() {
  const section =
    read('docs/v1-inventory.md')
      .split(/^## 5\. Defects/m)[1]
      ?.split(/^## 6\./m)[0] ?? '';
  return [...section.matchAll(/^- \*\*([SDCM]\d+)\. (.+?)\*\*/gm)].map((m) => [m[1], m[2]]);
}

export function planIds() {
  return new Set([...read('docs/v2-plan.md').matchAll(/^\| (\w+) \| `/gm)].map((m) => m[1]));
}

function proofHolds({ pattern, paths, only }) {
  let files = [];
  try {
    files = execFileSync('git', ['grep', '-lE', pattern, '--', ...paths], {
      cwd: root,
      encoding: 'utf8',
    })
      .split('\n')
      .filter(Boolean);
  } catch (e) {
    if (e.status !== 1) throw e; // 1: no match
  }
  const extra = files.filter((f) => !only.includes(f));
  return { ok: extra.length === 0 && only.every((f) => existsSync(join(root, f))), extra };
}

export function check(register = JSON.parse(read('docs/quality/v1-defects.json'))) {
  const problems = [];
  const notices = [];
  const inventory = inventoryIds();
  const plan = planIds();
  const ids = register.defects.map((d) => d.id);
  for (const [id] of inventory)
    if (ids.filter((x) => x === id).length !== 1)
      problems.push(
        `${id}: in the inventory, ${ids.filter((x) => x === id).length} entries in the register`,
      );
  for (const id of ids)
    if (!inventory.some(([i]) => i === id))
      problems.push(`${id}: not a defect in docs/v1-inventory.md §5`);
  for (const d of register.defects) {
    if (!['pending', 'done', 'cut'].includes(d.status))
      problems.push(`${d.id}: unknown status ${d.status}`);
    if (d.status === 'cut') {
      if (!d.decision) problems.push(`${d.id}: cut without a decision`);
      continue;
    }
    if (!plan.has(d.pr)) problems.push(`${d.id}: plan PR ${d.pr} does not exist`);
    if (d.status === 'pending' && !d.expect)
      problems.push(`${d.id}: pending without the expected test`);
    if (d.status === 'done') {
      if (d.test) {
        if (!existsSync(join(root, d.test.file)))
          problems.push(`${d.id}: done, but ${d.test.file} does not exist`);
        else if (!read(d.test.file).includes(d.test.name))
          problems.push(`${d.id}: done, but "${d.test.name}" is not in ${d.test.file}`);
      } else if (d.proof) {
        const r = proofHolds(d.proof);
        if (!r.ok)
          problems.push(
            `${d.id}: done, but its proof fails: /${d.proof.pattern}/ found in ${r.extra.join(', ') || 'none of'} ${d.proof.only.join(', ')}`,
          );
      } else problems.push(`${d.id}: done without a test or a proof`);
    }
    if (
      d.status === 'pending' &&
      d.test &&
      existsSync(join(root, d.test.file)) &&
      read(d.test.file).includes(d.test.name)
    )
      notices.push(`${d.id}: its test now exists in ${d.test.file}; mark it done`);
  }
  return { problems, notices, inventory };
}

export function render(register, inventory) {
  const titles = Object.fromEntries(inventory);
  const count = (s) => register.defects.filter((d) => d.status === s).length;
  const lines = [
    '# v1 defect register',
    '',
    'Generated from [v1-defects.json](v1-defects.json) by `node scripts/guards/defect-register.mjs --write`; do not edit by hand.',
    'Every defect in [v1 inventory §5](../v1-inventory.md#5-defects), the v2 plan PR that removes it, and the test that proves it is gone.',
    'CI (`defect-register`) fails when a `done` entry points to a test that does not exist.',
    '',
    `${register.defects.length} defects: ${count('done')} done, ${count('pending')} pending, ${count('cut')} cut.`,
    '',
    '| Defect | Status | Plan PR | Proof |',
    '| --- | --- | --- | --- |',
  ];
  for (const d of register.defects) {
    const proof =
      d.status === 'cut'
        ? d.decision
        : d.test
          ? `\`${d.test.file}\`: "${d.test.name}"`
          : d.proof
            ? `\`git grep -E '${d.proof.pattern}'\` in ${d.proof.paths.map((p) => `\`${p}\``).join(', ')} finds ${d.proof.only.length ? d.proof.only.map((p) => `only \`${p}\``).join(', ') : 'nothing'}`
            : `expected: ${d.expect}`;
    lines.push(
      `| **${d.id}** ${titles[d.id] ?? d.title} | ${d.status} | ${d.pr ?? ''} | ${proof.replace(/\|/g, '\\|')} |`,
    );
  }
  return `${lines.join('\n')}\n`;
}

const isMain =
  Boolean(process.argv[1]) && import.meta.url === pathToFileURL(realpathSync(process.argv[1])).href;
if (isMain) {
  const register = JSON.parse(read('docs/quality/v1-defects.json'));
  const { problems, notices, inventory } = check(register);
  const md = render(register, inventory);
  if (process.argv.includes('--write')) writeFileSync(join(root, 'docs/quality/v1-defects.md'), md);
  else if (
    !existsSync(join(root, 'docs/quality/v1-defects.md')) ||
    read('docs/quality/v1-defects.md') !== md
  )
    problems.push(
      'docs/quality/v1-defects.md is out of date: run node scripts/guards/defect-register.mjs --write',
    );
  for (const n of notices) console.log(`::notice::${n}`);
  const counts = ['done', 'pending', 'cut']
    .map((s) => `${register.defects.filter((d) => d.status === s).length} ${s}`)
    .join(', ');
  console.log(
    `defect register: ${register.defects.length} entries (${counts}), ${problems.length} problems`,
  );
  if (problems.length) {
    console.error(problems.map((p) => `  ${p}`).join('\n'));
    process.exit(1);
  }
}
