import { readFileSync, writeFileSync } from 'node:fs';
const [what, file, a, b] = process.argv.slice(2);
const s = readFileSync(file, 'utf8');
const put = (t) => {
  if (t === s) throw new Error(`${what}: nothing changed in ${file}`);
  writeFileSync(file, t);
};
if (what === 'drop') put(s.split('\n').filter((l) => !l.includes(`'${a}':`)).join('\n'));
else if (what === 'warn') put(s.replace(`'${a}': ['error'`, `'${a}': ['warn'`));
else if (what === 'override')
  put(
    `import { defineConfig } from '@poke-life/config/eslint';\n\nexport default [\n  ...defineConfig({ tsconfigRootDir: import.meta.dirname }),\n  { files: ['${a}'], rules: { '${b}': 'off' } },\n];\n`,
  );
else if (what === 'noop-lint') put(s.replace(/^(\s*"lint": )".*?"(,?)$/m, '$1"true"$2'));
else throw new Error(`unknown ${what}`);
