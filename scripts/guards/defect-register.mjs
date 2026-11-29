#!/usr/bin/env node
// The v1 defect register: where each defect of docs/v1-inventory.md §5 stands in v2, derived from
// what exists, never written by hand.
//   - Every inventory defect has exactly one entry in docs/quality/v1-defects.json, and no others.
//   - Status is derived. done: a planted case (evals/planted/cases/v1-*/case.json with
//     "v1": "<id>") puts the defect back in v2 and names the check that must fail; CI
//     (planted-defects) replays it on every PR, so a skipped, emptied or deleted test makes the
//     case SURVIVE and the job red. gone-by-design: the design removed it (`design` is quoted from
//     docs/v2-design.md) and a planted case proves it. cut: a decision in docs/decisions.md.
//     needs-decision: a question for Kane. pending: none of these yet.
//   - A pending entry names its plan section, and quotes that section's verification bullet
//     (checked against docs/v2-plan.md) or says what test the PR must add.
//   - A v1 case names its test by the tag `[v1:<id>]` (in the test title, or printed by
//     scripts/guards/v1-checks.mjs), so a PR may rename or move the test without a harness edit.
//   - docs/quality/v1-defects.md is the rendering (`--write` regenerates it).
//   node scripts/guards/defect-register.mjs [--write] [--root <dir>]   (CI: workflow defect-register)
// Prevents: a defect marked gone while the test that proves it passes with the defect back (#21
// B1, B2), a register edited by hand, and a defect silently dropped from the list.
import {
  existsSync,
  readdirSync,
  readFileSync,
  realpathSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

export const defaultRoot = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
export const MD = 'docs/quality/v1-defects.md';
export const STATUSES = ['done', 'gone-by-design', 'cut', 'needs-decision', 'pending'];
const FIELDS = ['id', 'plan', 'verification', 'mustAdd', 'decision', 'design', 'needsDecision'];
const CASE_TIERS = ['v1', 'db'];
const TAG = /\[v1:([SDCM]\d+)\]/g;

// --- reading the repository ---------------------------------------------------------------------

export function inventoryIds(text) {
  const section = text.split(/^## 5\. Defects/m)[1]?.split(/^## 6\./m)[0] ?? '';
  return [...section.matchAll(/^- \*\*([SDCM]\d+)\. (.+?)\*\*/gm)].map((m) => [
    m[1],
    m[2].replace(/\.$/, ''),
  ]);
}

// Plan sections by id ("4a"): the PR table lists the ids, each `## PR <id> — ` heading its text.
export function planSections(text) {
  const ids = new Set([...text.matchAll(/^\| (\w+) \| `/gm)].map((m) => m[1]));
  const out = new Map();
  for (const part of text.split(/^(?=## PR \w+ — )/m)) {
    const m = /^## PR (\w+) — /.exec(part);
    if (m && ids.has(m[1])) out.set(m[1], part);
  }
  return out;
}

// Design sections by number ("2", "5.3"), each with its subsections.
export function designSections(text) {
  const lines = text.split('\n');
  const out = new Map();
  lines.forEach((line, i) => {
    const m = /^(#{2,3}) (\d+(?:\.\d+)?)\.? /.exec(line);
    if (!m) return;
    let end = i + 1;
    while (end < lines.length && !new RegExp(`^#{2,${m[1].length}} `).test(lines[end])) end++;
    out.set(m[2], lines.slice(i, end).join('\n'));
  });
  return out;
}

// Kane's decisions by number: `| 4 | 2026-11-29 | Combos, reviews and Google sign-in are cut. |`.
export function decisions(text) {
  return new Map(
    [...text.matchAll(/^\| (\d+) \| [\d-]+ \| (.+?) \|/gm)].map((m) => [Number(m[1]), m[2]]),
  );
}

// Planted cases that name a v1 defect.
export function v1Cases(root) {
  const dir = join(root, 'evals/planted/cases');
  if (!existsSync(dir)) return [];
  return readdirSync(dir)
    .sort()
    .filter((id) => existsSync(join(dir, id, 'case.json')))
    .map((id) => ({
      ...JSON.parse(readFileSync(join(dir, id, 'case.json'), 'utf8')),
      dir: id,
      hasPatch:
        existsSync(join(dir, id, 'defect.patch')) &&
        readFileSync(join(dir, id, 'defect.patch'), 'utf8').trim() !== '',
    }))
    .filter((c) => c.v1 !== undefined);
}

// Test files that carry a `[v1:<id>]` tag, by id.
export function taggedTests(root) {
  const out = new Map();
  const walk = (rel) => {
    const abs = join(root, rel);
    if (!existsSync(abs)) return;
    for (const name of readdirSync(abs)) {
      if (name === 'node_modules' || name === 'dist' || name.startsWith('.')) continue;
      const p = join(rel, name);
      if (statSync(join(root, p)).isDirectory()) walk(p);
      else if (/\.(test|spec)\.[cm]?[jt]sx?$/.test(name))
        for (const m of readFileSync(join(root, p), 'utf8').matchAll(TAG))
          out.set(m[1], [...new Set([...(out.get(m[1]) ?? []), p])]);
    }
  };
  for (const d of ['apps', 'packages', 'e2e']) walk(d);
  return out;
}

export function load(root = defaultRoot) {
  const read = (p) => readFileSync(join(root, p), 'utf8');
  return {
    register: JSON.parse(read('docs/quality/v1-defects.json')),
    inventory: inventoryIds(read('docs/v1-inventory.md')),
    plan: planSections(read('docs/v2-plan.md')),
    design: designSections(read('docs/v2-design.md')),
    decisions: decisions(read('docs/decisions.md')),
    cases: v1Cases(root),
    tags: taggedTests(root),
  };
}

// --- status and checks --------------------------------------------------------------------------

export function statusOf(entry, cases) {
  if (entry.decision !== undefined) return 'cut';
  if (entry.needsDecision) return 'needs-decision';
  if (entry.design) return 'gone-by-design';
  return cases.some((c) => c.v1 === entry.id) ? 'done' : 'pending';
}

const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export function check(ctx) {
  const { register, inventory, plan, design, cases, tags } = ctx;
  const problems = [];
  const notices = [];
  const ids = register.defects.map((d) => d.id);
  const known = new Set(inventory.map(([id]) => id));
  for (const [id] of inventory) {
    const n = ids.filter((x) => x === id).length;
    if (n !== 1) problems.push(`${id}: in the inventory, ${n} entries in the register`);
  }
  for (const id of new Set(ids))
    if (!known.has(id)) problems.push(`${id}: not a defect in docs/v1-inventory.md §5`);

  for (const d of register.defects) {
    const status = statusOf(d, cases);
    for (const k of Object.keys(d))
      if (!FIELDS.includes(k))
        problems.push(
          k === 'status'
            ? `${d.id}: has a status; status is derived from the planted cases, remove it`
            : `${d.id}: unknown field ${k}`,
        );
    const planText = d.plan === undefined ? undefined : plan.get(d.plan);
    if (d.plan !== undefined && !planText)
      problems.push(`${d.id}: plan section ${d.plan} does not exist in docs/v2-plan.md`);
    if (d.verification !== undefined && planText && !planText.includes(d.verification))
      problems.push(
        `${d.id}: the verification "${d.verification}" is not in plan section ${d.plan}`,
      );
    if (status === 'cut') {
      if (!ctx.decisions.has(d.decision))
        problems.push(`${d.id}: cut by decision ${d.decision}, which docs/decisions.md lacks`);
      continue;
    }
    if (status === 'gone-by-design') {
      const text = design.get(String(d.design.section));
      if (!text) problems.push(`${d.id}: design §${d.design.section} does not exist`);
      else if (!d.design.quote || !text.includes(d.design.quote))
        problems.push(`${d.id}: the quote is not in design §${d.design.section}`);
      if (!cases.some((c) => c.v1 === d.id))
        problems.push(`${d.id}: gone-by-design without a planted case that proves it stays gone`);
      continue;
    }
    if (d.plan === undefined) problems.push(`${d.id}: ${status} without a plan section`);
    if (status === 'pending' && !d.verification && !d.mustAdd)
      problems.push(`${d.id}: pending without the plan's verification or the test to add`);
    if (status !== 'done' && tags.has(d.id))
      notices.push(
        `${d.id}: a test tagged [v1:${d.id}] exists (${tags.get(d.id).join(', ')}), but no planted case; add one (evals/planted/README.md) and run --write`,
      );
  }

  for (const c of cases) {
    if (!known.has(c.v1)) {
      problems.push(`${c.dir}: names v1 defect ${c.v1}, which the inventory lacks`);
      continue;
    }
    if (!c.dir.startsWith(`v1-${c.v1.toLowerCase()}-`))
      problems.push(`${c.dir}: a v1 case's id starts with v1-${c.v1.toLowerCase()}-`);
    if (!CASE_TIERS.includes(c.tier))
      problems.push(`${c.dir}: tier ${c.tier ?? 'pr'}; a v1 case runs in tier v1 (or db)`);
    if (!String(c.check?.catches ?? '').includes(escapeRe(`[v1:${c.v1}]`)))
      problems.push(
        `${c.dir}: catches must name the tag \\[v1:${c.v1}\\], so a renamed test that keeps its tag still counts`,
      );
    if (!c.hasPatch) problems.push(`${c.dir}: no defect.patch`);
  }
  return { problems, notices };
}

// --- rendering ----------------------------------------------------------------------------------

const cell = (s) => String(s).replace(/\|/g, '\\|').replace(/\n/g, ' ');
const caseLinks = (id, cases) =>
  cases
    .filter((c) => c.v1 === id)
    .map(
      (c) =>
        `[${c.dir}](../../evals/planted/cases/${c.dir}/case.json) (${c.check.job}${c.tier === 'db' ? ', db' : ''})`,
    )
    .join(', ');

export function render(ctx) {
  const { register, inventory, cases } = ctx;
  const titles = Object.fromEntries(inventory);
  const status = new Map(register.defects.map((d) => [d.id, statusOf(d, cases)]));
  const count = (s) => [...status.values()].filter((x) => x === s).length;
  const lines = [
    '# v1 defect register',
    '',
    'Generated from [v1-defects.json](v1-defects.json) and the planted cases by `node scripts/guards/defect-register.mjs --write`; do not edit by hand.',
    'Every defect in [v1 inventory §5](../v1-inventory.md#5-defects), where it stands in v2, and what proves it.',
    '',
    'A defect is **done** only when a planted case puts it back in v2 and its check fails: CI (`planted-defects`) replays every case on every PR, so a test that is skipped, emptied or deleted makes the case survive and the job fail. **gone-by-design**: the design removed what the defect lived in, and a planted case proves it stays gone. **cut**: Kane removed the feature ([decisions](../decisions.md)). "Plan section" is a section of the [build plan](../v2-plan.md), not a GitHub PR number.',
    '',
    `${register.defects.length} defects: ${STATUSES.map((s) => `${count(s)} ${s}`).join(', ')}.`,
    '',
    '| Defect | Status | Plan section | Proof |',
    '| --- | --- | --- | --- |',
  ];
  for (const d of register.defects) {
    const s = status.get(d.id);
    const parts = [];
    if (s === 'done') parts.push(`Planted: ${caseLinks(d.id, cases)}`);
    if (s === 'gone-by-design')
      parts.push(
        `Design §${d.design.section}: "${d.design.quote}"`,
        `Planted: ${caseLinks(d.id, cases)}`,
      );
    if (s === 'cut') parts.push(`Decision ${d.decision}: ${ctx.decisions.get(d.decision) ?? ''}`);
    if (s === 'needs-decision') parts.push(`Needs Kane: ${d.needsDecision}`);
    if (s === 'pending') {
      if (d.verification) parts.push(`Plan: "${d.verification}"`);
      if (d.mustAdd) parts.push(`The PR must add: ${d.mustAdd}`);
    }
    lines.push(
      `| **${d.id}** ${cell(titles[d.id] ?? '')} | ${s} | ${d.plan ?? ''} | ${cell(parts.join(' '))} |`,
    );
  }
  return `${lines.join('\n')}\n`;
}

// --- the run ------------------------------------------------------------------------------------

export function run({ root = defaultRoot, write = false } = {}) {
  const ctx = load(root);
  const { problems, notices } = check(ctx);
  const md = render(ctx);
  const file = join(root, MD);
  if (write) writeFileSync(file, md);
  else if (!existsSync(file) || readFileSync(file, 'utf8') !== md)
    problems.push(`${MD} is out of date: run node scripts/guards/defect-register.mjs --write`);
  const counts = STATUSES.map(
    (s) => `${ctx.register.defects.filter((d) => statusOf(d, ctx.cases) === s).length} ${s}`,
  ).join(', ');
  return { problems, notices, counts, total: ctx.register.defects.length };
}

const isMain =
  Boolean(process.argv[1]) && import.meta.url === pathToFileURL(realpathSync(process.argv[1])).href;
if (isMain) {
  const argv = process.argv.slice(2);
  const at = argv.indexOf('--root');
  const r = run({
    root: at >= 0 ? resolve(argv[at + 1]) : defaultRoot,
    write: argv.includes('--write'),
  });
  for (const n of r.notices) console.log(`::notice::${n}`);
  console.log(`defect register: ${r.total} entries (${r.counts}), ${r.problems.length} problems`);
  if (r.problems.length) {
    console.error(r.problems.map((p) => `  ${p}`).join('\n'));
    process.exit(1);
  }
}
