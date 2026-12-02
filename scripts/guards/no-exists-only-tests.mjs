#!/usr/bin/env node
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { isMain, repo } from './lib.mjs';

export const TEST_FILE = /\.(test|spec)\.[cm]?[jt]sx?$/;
export const SCOPE = ['apps', 'packages'];

const BARE_SUBJECT = /^\s*!*\s*[\w$]+(\s*\??\.\s*[\w$]+)*\s*$/;
const EXPECT_CALL = /(?<![\w$.])(expect|expectTypeOf)(\s*\.\s*(soft|poll))?\s*\(/g;
const CHAIN =
  /^\s*((?:\.\s*(?:not|resolves|rejects)\s*)*)\.\s*([A-Za-z_$][\w$]*)\s*(?:<[^()]*>)?\s*\(/;
const ASSERT_CALL = /(?<![\w$.])assert(\s*\.\s*([\w$]+))?\s*\(/g;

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

function argumentOf(text, open) {
  const close = closingParen(text, open);
  return close < 0 ? null : { subject: text.slice(open + 1, close), end: close + 1 };
}

export function weakMatcher(modifiers, matcher, subject) {
  const not = /\bnot\b/.test(modifiers);
  if (matcher === 'toBeDefined' && !not) return true;
  if ((matcher === 'toBeUndefined' || matcher === 'toBeNull') && not) return true;
  const truthy = (matcher === 'toBeTruthy' && !not) || (matcher === 'toBeFalsy' && not);
  return truthy && BARE_SUBJECT.test(subject);
}

export function assertions(source) {
  const text = stripComments(source);
  const strong = [];
  const weak = [];
  for (const m of text.matchAll(EXPECT_CALL)) {
    const arg = argumentOf(text, m.index + m[0].length - 1);
    if (!arg) continue;
    const chain = CHAIN.exec(text.slice(arg.end));
    if (!chain) {
      weak.push(`${m[1]}(...) with no matcher`);
      continue;
    }
    const [, modifiers, matcher] = chain;
    const name = `${modifiers.replace(/\s/g, '')}.${matcher}`.replace(/^\./, '');
    if (weakMatcher(modifiers, matcher, arg.subject)) weak.push(`${m[1]}(...).${name}()`);
    else strong.push(`${m[1]}(...).${name}()`);
  }
  for (const m of text.matchAll(ASSERT_CALL)) {
    const method = m[2] ?? '';
    const arg = argumentOf(text, m.index + m[0].length - 1);
    if (!arg) continue;
    const label = method ? `assert.${method}(...)` : 'assert(...)';
    if ((method === '' || method === 'ok') && BARE_SUBJECT.test(arg.subject)) weak.push(label);
    else strong.push(label);
  }
  for (const _ of text.matchAll(/\.\s*expect\s*\(/g)) strong.push('.expect(...)');
  for (const _ of text.matchAll(/\b[\w$]*[Rr]uleTester\s*\.\s*run\s*\(/g))
    strong.push('RuleTester.run(...)');
  return { strong, weak };
}

function count(list) {
  const n = new Map();
  for (const x of list) n.set(x, (n.get(x) ?? 0) + 1);
  return [...n].map(([k, c]) => `${c}x ${k}`).join(', ');
}

export function checkText(source) {
  const { strong, weak } = assertions(source);
  if (strong.length) return { ok: true, strong: strong.length };
  if (!weak.length)
    return {
      ok: false,
      reason:
        'no assertion at all (no expect matcher, assert, supertest .expect or RuleTester run)',
    };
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
  console.log(
    `no-exists-only-tests: ${results.length} test files under ${SCOPE.map((d) => `${d}/`).join(' and ')} (*.test.*, *.spec.*) in ${root}`,
  );
  for (const r of results)
    if (r.ok) console.log(`ok   ${r.file} (${r.strong} assertions beyond "exists")`);
  const refused = results.filter((r) => !r.ok);
  for (const r of refused) console.log(`[v1:M1] FAIL ${r.file}: ${r.reason}`);
  console.log(`no-exists-only-tests: ${results.length} checked, ${refused.length} refused`);
  if (refused.length) process.exit(1);
}
