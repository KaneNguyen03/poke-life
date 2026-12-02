#!/usr/bin/env node
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { isMain, repo } from './lib.mjs';

export const TEST_FILE = /\.(test|spec)\.[cm]?[jt]sx?$/;
export const SCOPE = ['apps', 'packages', 'e2e'];

const BARE_SUBJECT = /^\s*!*\s*[\w$]+(\s*\??\.\s*[\w$]+)*\s*$/;
const EXPECT_CALL = /(?<![\w$.])expect(\s*\.\s*(soft|poll))?\s*\(/g;
const STEP = /^\s*\.\s*([A-Za-z_$][\w$]*)/;
const CALLED = /^\s*(?:<[^()]*>)?\s*\(/;
const MODIFIERS = new Set(['not', 'resolves', 'rejects']);
const CHAI_WORDS = new Set([
  'to',
  'be',
  'been',
  'is',
  'that',
  'which',
  'and',
  'has',
  'have',
  'with',
  'at',
  'of',
  'same',
  'but',
  'does',
  'still',
  'also',
  'deep',
]);
const OTHER_ASSERTIONS = [
  ['node:assert', /(?<![\w$.])assert\s*\.\s*(?!ok\b)[\w$]+\s*\(/g],
  ['supertest .expect(status or header)', /\.\s*expect\s*\(\s*(?:\d|['"`])/g],
  ['Testing Library query', /(?<![\w$])(?:get|getAll|find|findAll)By[A-Z]\w*\s*\(/g],
  ['expectTypeOf', /(?<![\w$.])expectTypeOf\s*[<(]/g],
  ['assertType', /(?<![\w$.])assertType\s*[<(]/g],
];

function stripComments(text) {
  return text.replace(/^[ \t]*\/\*[\s\S]*?\*\//gm, '').replace(/^[ \t]*\/\/.*$/gm, '');
}

function closingParen(text, open) {
  let depth = 0;
  let quote = null;
  for (let i = open; i < text.length; i++) {
    const c = text[i];
    if (quote) {
      if (c === '\\') i++;
      else if (c === quote) quote = null;
      continue;
    }
    if (c === "'" || c === '"' || c === '`') quote = c;
    else if (c === '(') depth++;
    else if (c === ')' && --depth === 0) return i;
  }
  return -1;
}

function chainAfter(text) {
  const steps = [];
  let rest = text;
  for (let m = STEP.exec(rest); m; m = STEP.exec(rest)) {
    rest = rest.slice(m[0].length);
    const called = CALLED.test(rest);
    steps.push({ name: m[1], called });
    if (called) break;
  }
  return steps;
}

export function existenceOnly(steps, subject) {
  const not = steps.some((s) => s.name === 'not');
  const matcher = steps.find((s) => !MODIFIERS.has(s.name) && !CHAI_WORDS.has(s.name))?.name;
  if (matcher === undefined) return true;
  const bare = BARE_SUBJECT.test(subject);
  if (not)
    return ['toBeUndefined', 'toBeNull'].includes(matcher) || (matcher === 'toBeFalsy' && bare);
  if (matcher === 'toBeDefined' || matcher === 'exist') return true;
  return ['toBeTruthy', 'ok'].includes(matcher) && bare;
}

export function assertions(source) {
  const text = stripComments(source);
  const strong = [];
  const weak = [];
  for (const m of text.matchAll(EXPECT_CALL)) {
    const open = m.index + m[0].length - 1;
    const close = closingParen(text, open);
    if (close < 0) continue;
    const subject = text.slice(open + 1, close);
    const steps = chainAfter(text.slice(close + 1));
    const label = steps.length
      ? `expect(...).${steps.map((s) => s.name).join('.')}${steps.at(-1).called ? '()' : ''}`
      : 'expect(...) with no matcher';
    (existenceOnly(steps, subject) ? weak : strong).push(label);
  }
  const other = OTHER_ASSERTIONS.flatMap(([name, re]) => [...text.matchAll(re)].map(() => name));
  return { expects: strong.length + weak.length, strong: [...strong, ...other], weak };
}

function count(list) {
  const n = new Map();
  for (const x of list) n.set(x, (n.get(x) ?? 0) + 1);
  return [...n].map(([k, c]) => `${c}x ${k}`).join(', ');
}

export function checkText(source) {
  const { expects, strong, weak } = assertions(source);
  if (expects === 0) return { ok: true, strong: strong.length, note: 'no expect(...) call' };
  if (strong.length) return { ok: true, strong: strong.length };
  return { ok: false, reason: `only "exists" checks: ${count(weak)}` };
}

export function testFiles(root) {
  const out = [];
  const walk = (rel) => {
    const abs = join(root, rel);
    if (!existsSync(abs)) return;
    for (const name of readdirSync(abs).sort()) {
      if (name === 'node_modules' || name === 'dist' || name === 'coverage' || name.startsWith('.'))
        continue;
      const p = join(rel, name);
      if (statSync(join(root, p)).isDirectory()) walk(p);
      else if (TEST_FILE.test(name)) out.push(p);
    }
  };
  for (const d of SCOPE) walk(d);
  return out;
}

export function checkRepo(root) {
  return testFiles(root).map((file) => ({
    file,
    ...checkText(readFileSync(join(root, file), 'utf8')),
  }));
}

if (isMain(import.meta)) {
  const argv = process.argv.slice(2);
  const at = argv.indexOf('--root');
  const root = at >= 0 ? resolve(argv[at + 1]) : repo;
  const results = checkRepo(root);
  const where = SCOPE.map((d) => `${d}/`).join(', ');
  console.log(`no-exists-only-tests: ${results.length} test files under ${where} in ${root}`);
  for (const r of results)
    if (r.ok) console.log(`ok   ${r.file} (${r.note ?? `${r.strong} assertions beyond "exists"`})`);
  const refused = results.filter((r) => !r.ok);
  for (const r of refused) console.log(`[v1:M1] FAIL ${r.file}: ${r.reason}`);
  if (!results.length)
    console.log(`[v1:M1] FAIL no test file under ${where}: is GUARDS_REPO the checkout?`);
  console.log(`no-exists-only-tests: ${results.length} checked, ${refused.length} refused`);
  if (refused.length || !results.length) process.exit(1);
}
