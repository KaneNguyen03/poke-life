import { cpSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { join } from 'node:path';
const [repo, out] = process.argv.slice(2);
const source = readFileSync(join(repo, '.claude/hooks/guard.mjs'), 'utf8');
const mutants = [
  ['-[a-z]*[ar] to -[a-z]*a', '-[a-z]*[ar])$/', '-[a-z]*a)$/'],
  ['refs mutations emptied', "mutations: ['updateRef', 'updateRefs', 'deleteRef']", 'mutations: []'],
  ['wrangler publish dropped', "'deploy publish dev", "'deploy dev"],
  ['wrangler rollback dropped', ' rollback ', ' '],
  ['gh secret delete dropped', "isGh(cmd, 'secret', /^(set|delete|remove)$/)", "isGh(cmd, 'secret', /^set$/)"],
  ['refs/tags release dropped', 'const RELEASE_TAG = /^refs\\/tags\\/v|', 'const RELEASE_TAG = /'],
  ['--prune dropped', '|--delete|--prune)', '|--delete)'],
  ['CF_API_TOKEN dropped', ' CF_API_TOKEN ', ' '],
  ['here-document strip removed', 'withoutHeredocBodies(text).match(TOKEN)', 'text.match(TOKEN)'],
  ['--method dropped', '|--method[=\\s]\\s*', ''],
  ['mergeBranch dropped', ", 'mergeBranch'", ''],
  ['local- anchor dropped', 'const LOCAL_REHEARSAL = /^local-/', 'const LOCAL_REHEARSAL = /local-/'],
  ['own-property RUNNERS lookup removed', 'Object.hasOwn(RUNNERS, word) ? RUNNERS[word] : null', 'RUNNERS[word]'],
  ['.gnupg dropped', '  /(^|\\/)\\.gnupg(\\/|$)/,\n', ''],
  ['diff reader dropped', ' base64 diff grep', ' base64 grep'],
  ['sed -i edit ignored', "name === 'sed' && words.some", "false && words.some"],
  ['grep pattern judged as a file', '!patternGiven ? operands.slice(1) : operands', '!patternGiven ? operands : operands'],
  ['cd not followed', "if (/^(cd|pushd)$/.test(words[0] ?? '') && words[1] !== '-')", "if (false)"],
  ['wrangler verb by first match', 'verbOf(args, WRANGLER_OPTIONS_WITH_VALUE)', 'args.find((w) => WRANGLER_DEPLOYS.has(w))'],
  ['$( mid-word not split', "|\\$(?!\\())+", "|\\$)+"],
  ['comments kept', "|(?<=^|[\\s;&|()`])#[^\\n]*", ''],
  ['timeout duration not skipped', "if (word === 'timeout') start += 1;", ''],
  ['gh -R not skipped', "!/^(-R|--repo)$/.test(w) &&", ''],
  ['grep glob not checked', 'toolInput.path, toolInput.glob]', 'toolInput.path]'],
  ['--help not let through', "const help = args.some((w) => /^(--help|-h)$/.test(w));", 'const help = false;'],
  ['credentials need no value', "&& /=./.test(w)", ''],
  ['substitution words not kept', "current = { words: outer.words, word: (outer.word ?? '') + SUBSTITUTED };", "current = { words: [], word: null };"],
];
const run = (name, text) => {
  const dir = join(out, name.replace(/\W+/g, '-'));
  mkdirSync(join(dir, '.claude'), { recursive: true });
  cpSync(join(repo, '.claude/hooks'), join(dir, '.claude/hooks'), { recursive: true });
  cpSync(join(repo, '.claude/settings.json'), join(dir, '.claude/settings.json'));
  writeFileSync(join(dir, '.claude/hooks/guard.mjs'), text);
  const r = spawnSync('node', [join(dir, '.claude/hooks/guard.test.mjs')], { encoding: 'utf8' });
  return r.status;
};
let survived = 0;
for (const [name, from, to] of mutants) {
  if (!source.includes(from)) { console.log(`NOT APPLIED ${name}`); survived++; continue; }
  const status = run(name, source.replace(from, to));
  if (status === 0) survived++;
  console.log(`${status === 0 ? 'SURVIVED' : 'killed  '} ${name}`);
}
console.log(`${mutants.length - survived}/${mutants.length} weakenings turn the self-test red`);
