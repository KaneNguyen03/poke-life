import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const [dir, ...ports] = process.argv.slice(2);
const portPattern = ports.length ? new RegExp(`\\b(${ports.join('|')})\\b`, 'g') : null;
const rules = [
  [/\/tmp\/tmp\.[A-Za-z0-9]{6,}/g, '<scratch>'],
  [/\/tmp\/claude-\d+\/[^\s"']*/g, '<session-tmp>'],
  [/\/home\/ubuntu\/orca\/workspaces\/[^\s"'/]+\/[^\s"'/]+/g, '<worktree>'],
  [/\/home\/ubuntu/g, '<home>'],
  [/https:\/\/app\.coderabbit\.ai[^\s"')>\]]*/g, '<coderabbit-link>'],
  [/gh[pousr]_[A-Za-z0-9*]{8,}/g, '<gh-token-masked>'],
  [/Token scopes: <redacted>"]*/g, 'Token scopes: <redacted>
  [/<host>/gi, '<host>'],
];
let changed = 0;
const walk = (d) => {
  for (const name of readdirSync(d)) {
    const p = join(d, name);
    if (statSync(p).isDirectory()) walk(p);
    else {
      const before = readFileSync(p, 'utf8');
      let after = before;
      for (const [re, to] of rules) after = after.replace(re, to);
      if (portPattern) after = after.replace(portPattern, '<port>');
      if (after !== before) {
        writeFileSync(p, after);
        changed += 1;
      }
    }
  }
};
walk(dir);
console.log(`redacted ${changed} files`);
