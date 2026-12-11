import { createRequire } from 'node:module';
import { existsSync, mkdirSync, readFileSync, rmSync, rmdirSync, writeFileSync, appendFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { pathToFileURL } from 'node:url';

const CLONE = '<scratch>/clone';
const [, , probesFile, outFile, only] = process.argv;
const probes = (await import(pathToFileURL(probesFile).href)).default;
const require = createRequire(join(CLONE, 'apps/api/package.json'));
const { ESLint } = await import(pathToFileURL(require.resolve('eslint')).href);

const results = [];
for (const p of probes) {
  if (only && !p.id.startsWith(only)) continue;
  const saved = new Map();
  const created = [];
  const dirs = [];
  const touched = [];
  try {
    for (const [rel, text] of Object.entries(p.write ?? {})) {
      const abs = join(CLONE, rel);
      if (existsSync(abs)) throw new Error(`${rel} exists; probes only create new files`);
      let d = dirname(abs);
      const newDirs = [];
      while (!existsSync(d)) { newDirs.unshift(d); d = dirname(d); }
      for (const nd of newDirs) { mkdirSync(nd); dirs.unshift(nd); }
      writeFileSync(abs, text);
      created.push(abs);
      touched.push(rel);
    }
    for (const [rel, text] of Object.entries(p.append ?? {})) {
      const abs = join(CLONE, rel);
      saved.set(abs, readFileSync(abs, 'utf8'));
      appendFileSync(abs, `\n${text}\n`);
      touched.push(rel);
    }
    const ws = join(CLONE, p.ws);
    const eslint = new ESLint({ cwd: ws });
    const lint = (p.lint ?? touched).filter((f) => /\.(m|c)?[jt]sx?$/.test(f)).map((f) => join(CLONE, f));
    const out = await eslint.lintFiles(lint);
    const messages = out.flatMap((r) =>
      r.messages.map((m) => ({ file: relative(CLONE, r.filePath), line: m.line, rule: m.ruleId, message: m.message })),
    );
    const poke = messages.filter((m) => m.rule?.startsWith('poke/'));
    const fatal = messages.filter((m) => m.rule === null);
    const failed = messages.length > 0;
    const verdict = p.expect === 'fail' ? (poke.length ? 'refused' : failed ? 'refused-by-other' : 'PASSED') : (poke.length ? 'REFUSED-LEGIT' : 'passed');
    results.push({ id: p.id, what: p.what, expect: p.expect, verdict, lintExit: failed ? 1 : 0, poke, fatal, other: messages.filter((m) => m.rule && !m.rule.startsWith('poke/')) });
    console.log(`${p.id}\t${verdict}\t${poke.map((m) => `${m.file}:${m.line} ${m.message}`).join(' | ') || (fatal.map((m) => m.message).join(' | ')) || '-'}`);
  } catch (e) {
    results.push({ id: p.id, what: p.what, verdict: 'ERROR', error: String(e) });
    console.log(`${p.id}\tERROR\t${e}`);
  } finally {
    for (const [abs, text] of saved) writeFileSync(abs, text);
    for (const abs of created) rmSync(abs);
    for (const d of dirs) rmdirSync(d);
  }
}
writeFileSync(outFile, JSON.stringify(results, null, 2));
