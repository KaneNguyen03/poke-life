// node mutate.mjs <file> <name>: apply one named single change to <file>
import { readFileSync, writeFileSync } from 'node:fs';
const [file, name] = process.argv.slice(2);
const L = "    if (!at) tryGit(root, 'update-index', '-q', '--refresh');\n";
const S = "      : git(root, 'stash', 'create').trim() || git(root, 'rev-parse', 'HEAD').trim();\n";
const M = {
  delete: [L, ''],
  'move-after-stash': [L + "    const rev = at\n      ? git(root, 'rev-parse', at).trim()\n" + S,
    "    const rev = at\n      ? git(root, 'rev-parse', at).trim()\n" + S + L],
  'if-at': ['if (!at) tryGit', 'if (at) tryGit'],
  'always': ['if (!at) tryGit', 'tryGit'],
  'git-not-tryGit': ["if (!at) tryGit(root, 'update-index'", "if (!at) git(root, 'update-index'"],
  'drop-q': ["'update-index', '-q', '--refresh'", "'update-index', '--refresh'"],
  'really-refresh': ["'-q', '--refresh'", "'-q', '--really-refresh'"],
  'wrong-dir': ["tryGit(root, 'update-index'", "tryGit(parent, 'update-index'"],
  'status-instead': ["tryGit(root, 'update-index', '-q', '--refresh')", "tryGit(root, 'status', '--porcelain')"],
  'diff-quiet-instead': ["tryGit(root, 'update-index', '-q', '--refresh')", "tryGit(root, 'diff', '--quiet')"],
  'test-no-utimes': ["  utimesSync(join(toy.dir, 'src/limits.txt'), past, past);\n", ''],
};
const [from, to] = M[name];
const text = readFileSync(file, 'utf8');
if (!text.includes(from)) { console.error(`mutant ${name}: pattern not found`); process.exit(3); }
writeFileSync(file, text.replace(from, to));
console.log(`mutant ${name} applied to ${file}`);
