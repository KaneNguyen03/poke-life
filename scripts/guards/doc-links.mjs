#!/usr/bin/env node
// The documentation's links hold, and the hub indexes every document.
//
// 1. Every relative link in every tracked Markdown file (`git ls-files '*.md'`: README.md,
//    AGENTS.md, CLAUDE.md, docs/, skills, eval READMEs) resolves: the file exists and, for
//    `file.md#anchor`, the heading exists. Inline, image and reference-style links are checked.
// 2. Every Markdown file under docs/ is reachable from the hub, docs/README.md, by following
//    links. A document the hub cannot reach is a failure in itself.
// External http(s) links are listed, not fetched, so a slow site cannot fail a PR.
//
//   node scripts/guards/doc-links.mjs            check, exit 1 on a problem
//   node scripts/guards/doc-links.mjs --list     also print every link and its result
//   self-test: node scripts/guards/doc-links.test.mjs
//
// Prevents: a hub that points to moved documents, and documents nobody can find from it.
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, realpathSync, statSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

export const HUB = 'docs/README.md';

// GitHub's heading anchors (github-slugger): lower case, punctuation other than `-` and `_`
// dropped, each space to a hyphen.
export function slug(heading) {
  return heading
    .trim()
    .toLowerCase()
    .replace(/<[^>]+>/g, '')
    .replace(/[^\p{L}\p{N}\s_-]/gu, '')
    .replace(/\s/g, '-');
}

// The text outside fenced code blocks (``` or ~~~) and inline code spans.
function prose(text) {
  const out = [];
  let fence = null;
  for (const line of text.split('\n')) {
    const m = /^\s*(`{3,}|~{3,})/.exec(line);
    if (m && !fence) fence = m[1][0];
    else if (m && fence === m[1][0]) fence = null;
    else if (!fence) out.push(line);
  }
  return out.join('\n').replace(/`[^`\n]*`/g, '');
}

export function anchors(text) {
  const seen = new Map();
  const out = new Set();
  for (const line of prose(text).split('\n')) {
    const m = /^#{1,6}\s+(.*?)\s*#*\s*$/.exec(line);
    if (!m) continue;
    const base = slug(m[1]);
    const n = seen.get(base) ?? 0;
    seen.set(base, n + 1);
    out.add(n === 0 ? base : `${base}-${n}`);
  }
  return out;
}

export function links(text) {
  const p = prose(text);
  const inline = [
    ...p.matchAll(/\]\(\s*<?([^\s>)]+(?:\([^\s)]*\))?[^\s>)]*)>?(?:\s+"[^"]*")?\s*\)/g),
  ];
  const refs = [...p.matchAll(/^\s{0,3}\[[^\]]+\]:\s*<?(\S+?)>?(?:\s+"[^"]*")?\s*$/gm)];
  return [...inline, ...refs].map((m) => m[1]);
}

export const isInstructions = (rel) =>
  /^\.claude\/skills\/[^/]+\/SKILL\.md$/.test(rel) || rel === 'AGENTS.md' || rel === 'CLAUDE.md';
const PATH =
  /(?<![\w./-])((?:scripts|docs|evals|apps|packages|infra|\.claude|\.github)\/[\w.@/-]*)/g;
const NPM_RUN = /\bnpm run (?:-s )?([\w:.-]+)((?: -- [^\n`]*)?)(?: -w (@?[\w/-]+))?/g;
const GLOB = /[*?]|\[[^\]\s]*\]/;
export function globDeletes(text) {
  const found = [];
  for (const m of text.matchAll(/\brm\s+([^\n`;|&]*)/g)) {
    const words = m[1].trim().split(/\s+/);
    const end = words.indexOf('--');
    const flags = (end < 0 ? words : words.slice(0, end)).filter((w) => w.startsWith('-'));
    const args = words.filter((w, i) => (end < 0 ? !w.startsWith('-') : i > end));
    if (
      flags.some((f) => /^-[a-zA-Z]*[rR]/.test(f) || f === '--recursive') &&
      args.some((a) => GLOB.test(a))
    )
      found.push(m[0].trim());
  }
  for (const m of text.matchAll(/\bfind\s[^\n`;|&]*?(?:-delete\b|-exec(?:dir)?\s+rm\b)/g))
    found.push(m[0].trim());
  return found;
}
export function codeText(text) {
  const out = [];
  let fence = null;
  for (const line of text.split('\n')) {
    const m = /^\s*(`{3,}|~{3,})/.exec(line);
    if (m && !fence) fence = m[1][0];
    else if (m && fence === m[1][0]) fence = null;
    else if (fence) out.push(line);
    else for (const span of line.matchAll(/`([^`\n]+)`/g)) out.push(span[1]);
  }
  return out.join('\n');
}

export function ownCheckouts(text) {
  return [
    ...[...codeText(text).matchAll(/\bgit\s+clone\b[^\n`]*/g)].map((m) => m[0].trim()),
    ...[...codeText(text).matchAll(/\bcompose\b[^\n]*\bdown\b[^\n]*/g)].map((m) => m[0].trim()),
  ];
}

export function instructionProblems(root, rel, text) {
  const problems = [];
  if (rel.endsWith('SKILL.md'))
    for (const command of globDeletes(text))
      problems.push(
        `${rel}: deletes by glob (${command}): use scripts/qa/scratch.sh clean <folder>, one exact path`,
      );
  if (rel.endsWith('SKILL.md'))
    for (const command of ownCheckouts(text))
      problems.push(
        `${rel}: makes or removes a checkout itself (${command}): use scripts/qa/scratch.sh new and clean`,
      );
  if (rel.endsWith('SKILL.md'))
    for (const m of text.matchAll(/\$(\d|ARGUMENTS)/g))
      problems.push(
        `${rel}: \`${m[0]}\` is replaced by the skill's argument when Claude Code loads it (write \`\${${m[1]}}\` in shell)`,
      );
  for (const m of text.matchAll(PATH)) {
    const path = m[1].replace(/[.:-]+$/, '');
    if (/(^|\/)dist(\/|$)/.test(path)) continue;
    if (!existsSync(join(root, path))) problems.push(`${rel}: names ${path}, which does not exist`);
  }
  const scripts = (pkg) => {
    try {
      return JSON.parse(readFileSync(join(root, pkg, 'package.json'), 'utf8')).scripts ?? {};
    } catch {
      return {};
    }
  };
  const workspaces = Object.fromEntries(
    ['apps', 'packages'].flatMap((d) =>
      existsSync(join(root, d))
        ? execFileSync('ls', [join(root, d)], { encoding: 'utf8' })
            .split('\n')
            .filter(Boolean)
            .flatMap((w) => {
              try {
                const name = JSON.parse(
                  readFileSync(join(root, d, w, 'package.json'), 'utf8'),
                ).name;
                return [[name, `${d}/${w}`]];
              } catch {
                return [];
              }
            })
        : [],
    ),
  );
  for (const m of text.matchAll(NPM_RUN)) {
    const [, script, , ws] = m;
    const dir = ws ? workspaces[ws] : '.';
    if (ws && !dir) problems.push(`${rel}: names workspace ${ws}, which does not exist`);
    else if (!(script in scripts(dir)))
      problems.push(
        `${rel}: names \`npm run ${script}\`${ws ? ` -w ${ws}` : ''}, which is not a script`,
      );
  }
  return problems;
}

// Checks one repository. `files` are the tracked Markdown paths, relative to `root`.
export function check(root, files, { list = false } = {}) {
  const problems = [];
  const graph = new Map();
  let checked = 0;
  let external = 0;
  for (const rel of files) {
    const file = join(root, rel);
    const out = [];
    if (isInstructions(rel))
      problems.push(...instructionProblems(root, rel, readFileSync(file, 'utf8')));
    for (const target of links(readFileSync(file, 'utf8'))) {
      if (/^(https?:|mailto:)/.test(target)) {
        external++;
        if (list) console.log(`  external ${rel} -> ${target}`);
        continue;
      }
      checked++;
      const [pathPart, anchor] = target.split('#');
      const dest = pathPart ? resolve(dirname(file), decodeURIComponent(pathPart)) : file;
      let problem = null;
      if (!existsSync(dest)) problem = 'no such file';
      else if (
        anchor &&
        dest.endsWith('.md') &&
        statSync(dest).isFile() &&
        !anchors(readFileSync(dest, 'utf8')).has(anchor)
      )
        problem = `no heading #${anchor}`;
      if (problem) problems.push(`${rel}: ${target} (${problem})`);
      if (list) console.log(`  ${problem ? 'BROKEN' : 'ok'} ${rel} -> ${target}`);
      if (!problem) out.push(relative(root, dest));
    }
    graph.set(rel, out);
  }
  // Everything under docs/ must be reachable from the hub.
  const reached = new Set();
  const queue = files.includes(HUB) ? [HUB] : [];
  while (queue.length) {
    const rel = queue.shift();
    if (reached.has(rel)) continue;
    reached.add(rel);
    for (const next of graph.get(rel) ?? []) if (graph.has(next)) queue.push(next);
  }
  if (!files.includes(HUB)) problems.push(`${HUB}: the hub is missing`);
  for (const rel of files)
    if (rel.startsWith('docs/') && !reached.has(rel))
      problems.push(`${rel}: not reachable from ${HUB} (add it to the hub)`);
  return { problems, documents: files.length, checked, external, reached: reached.size };
}

export function trackedMarkdown(root) {
  return execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard', '*.md'], {
    cwd: root,
    encoding: 'utf8',
  })
    .split('\n')
    .filter(Boolean);
}

// Run as a script, also through a symlink or from a path with a space (a plain string compare
// of import.meta.url with argv[1] fails on both, and the check then silently does nothing).
const isMain =
  process.argv[1] && import.meta.url === pathToFileURL(realpathSync(process.argv[1])).href;
if (isMain) {
  const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
  const r = check(root, trackedMarkdown(root), { list: process.argv.includes('--list') });
  console.log(
    `doc-links: ${r.documents} Markdown files, ${r.checked} relative links checked, ${r.external} external links not fetched, ${r.reached} reachable from the hub`,
  );
  if (r.problems.length) {
    console.error(`${r.problems.length} problems:\n${r.problems.map((b) => `  ${b}`).join('\n')}`);
    process.exit(1);
  }
}
