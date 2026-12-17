import { createRequire } from 'node:module';
import { readFileSync, writeFileSync } from 'node:fs';
const [clone, casesFile, outDir] = process.argv.slice(2);
const require = createRequire(clone + '/apps/web/package.json');
const { compile } = require('@tailwindcss/node');
const cases = JSON.parse(readFileSync(casesFile, 'utf8'));
const escape = (c) => c.replace(/[^\w-]/g, (m) => '\\' + m);
for (const [n, { name, css, candidates }] of cases.entries()) {
  console.log(`## ${name}`);
  try {
    const c = await compile(`@import 'tailwindcss/theme.css' layer(theme);\n@import 'tailwindcss/utilities.css' layer(utilities);\n${css}`, { base: clone + '/apps/web', onDependency() {} });
    const out = c.build(candidates);
    writeFileSync(`${outDir}/case-${n + 1}.css`, out);
    const flat = out.replace(/\s+/g, ' ');
    for (const cand of candidates) {
      const sel = '.' + escape(cand);
      const hits = [];
      let at = 0;
      while ((at = flat.indexOf(sel, at)) >= 0) {
        const next = flat[at + sel.length];
        if (/[\s:{,]/.test(next)) {
          let depth = 0, end = at;
          for (let k = flat.indexOf('{', at); k < flat.length; k++) { if (flat[k] === '{') depth++; if (flat[k] === '}' && --depth === 0) { end = k; break; } }
          hits.push(flat.slice(at, end + 1));
          at = end;
        } else at += sel.length;
      }
      console.log(`${cand}: ${hits.length ? hits.join(' || ') : '(no rule)'}`);
    }
  } catch (e) { console.log(`  ERROR ${e.message}`); }
}
