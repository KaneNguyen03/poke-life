#!/usr/bin/env node
// Checks that every relative link in the documentation resolves: the file exists and, for
// `file.md#anchor`, the heading exists. Starts from docs/README.md (the hub), follows every
// Markdown file it links to, and also checks the root README.md and AGENTS.md.
// External http(s) links are listed, not fetched, so a slow site cannot fail a PR.
//
//   node scripts/guards/doc-links.mjs            check, exit 1 on a broken link
//   node scripts/guards/doc-links.mjs --list     also print every link and its result
//
// Prevents: a hub that points to moved or renamed documents (docs go stale without a check).
import { existsSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const list = process.argv.includes('--list');
const starts = ['docs/README.md', 'README.md', 'AGENTS.md'];

// GitHub's heading anchors: lower case, punctuation dropped, spaces to hyphens.
export function slug(heading) {
  return heading
    .trim()
    .toLowerCase()
    .replace(/<[^>]+>/g, '')
    .replace(/[`*_~[\]()]/g, '')
    .replace(/[^\p{L}\p{N}\s-]/gu, '')
    .replace(/\s/g, '-');
}

function anchors(file) {
  const seen = new Map();
  const out = new Set();
  let fence = false;
  for (const line of readFileSync(file, 'utf8').split('\n')) {
    if (/^\s*(```|~~~)/.test(line)) fence = !fence;
    const m = !fence && /^#{1,6}\s+(.*?)\s*#*\s*$/.exec(line);
    if (!m) continue;
    const base = slug(m[1]);
    const n = seen.get(base) ?? 0;
    seen.set(base, n + 1);
    out.add(n === 0 ? base : `${base}-${n}`);
  }
  return out;
}

function links(file) {
  const text = readFileSync(file, 'utf8')
    .replace(/```[\s\S]*?```/g, '')
    .replace(/`[^`\n]*`/g, '');
  const found = [];
  for (const m of text.matchAll(/\[[^\]]*\]\(\s*<?([^)\s>]+)>?(?:\s+"[^"]*")?\s*\)/g))
    found.push(m[1]);
  return found;
}

const queue = starts.filter((f) => existsSync(join(root, f)));
const visited = new Set();
const broken = [];
let external = 0;
let checked = 0;
while (queue.length) {
  const rel = queue.shift();
  if (visited.has(rel)) continue;
  visited.add(rel);
  const file = join(root, rel);
  for (const target of links(file)) {
    if (/^(https?:|mailto:)/.test(target)) {
      external++;
      if (list) console.log(`  external ${rel} -> ${target}`);
      continue;
    }
    checked++;
    const [pathPart, anchor] = target.split('#');
    const dest = pathPart ? resolve(dirname(file), decodeURIComponent(pathPart)) : file;
    const destRel = relative(root, dest);
    let problem = null;
    if (!existsSync(dest)) problem = 'no such file';
    else if (
      anchor &&
      statSync(dest).isFile() &&
      dest.endsWith('.md') &&
      !anchors(dest).has(anchor)
    )
      problem = `no heading #${anchor}`;
    if (problem) broken.push(`${rel}: ${target} (${problem})`);
    if (list) console.log(`  ${problem ? 'BROKEN' : 'ok'} ${rel} -> ${target}`);
    if (!problem && destRel.endsWith('.md') && !destRel.startsWith('..') && statSync(dest).isFile())
      queue.push(destRel);
  }
}

console.log(
  `doc-links: ${visited.size} documents, ${checked} relative links checked, ${external} external links not fetched`,
);
if (broken.length) {
  console.error(`${broken.length} broken:\n${broken.map((b) => `  ${b}`).join('\n')}`);
  process.exit(1);
}
