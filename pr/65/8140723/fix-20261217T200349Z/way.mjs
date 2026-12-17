import { readFileSync, writeFileSync } from 'node:fs';
const [what, file, a, b] = process.argv.slice(2);
if (what === 'nested') {
  writeFileSync(file, `import base from '../../../eslint.config.js';\n\nexport default [...base, { rules: { '${a}': 'off' } }];\n`);
  process.exit(0);
}
const s = readFileSync(file, 'utf8');
const put = (t) => {
  if (t === s) throw new Error(`${what}: nothing changed in ${file}`);
  writeFileSync(file, t);
};
if (what === 'drop') put(s.split('\n').filter((l) => !l.includes(`'${a}':`)).join('\n'));
else if (what === 'warn') put(s.replace(`'${a}': ['error'`, `'${a}': ['warn'`));
else if (what === 'override')
  put(`import { defineConfig } from '@poke-life/config/eslint';\n\nexport default [\n  ...defineConfig({ tsconfigRootDir: import.meta.dirname }),\n  { files: ['${a}'], rules: { '${b}': 'off' } },\n];\n`);
else if (what === 'noop-lint') put(s.replace(/^(\s*"lint": )".*?"(,?)$/m, '$1"true"$2'));
else if (what === 'ignore-pattern') put(s.replace(/^(\s*"lint": "eslint \. --max-warnings 0)"/m, `$1 --ignore-pattern '${a}'"`));
else if (what === 'inline') put(`${s}/* eslint ${a}: "off" */\n`);
else throw new Error(`unknown ${what}`);
