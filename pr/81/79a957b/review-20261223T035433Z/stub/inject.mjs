import { readFileSync } from 'node:fs';
const { trendOf } = await import('<scratch>/clone/scripts/qa/eval-trend.mjs');
const real = JSON.parse(readFileSync('<scratch>/trend/r3.json', 'utf8'));
const evil = { ...real, subject: { ...real.subject, model: 'x` | <img src=x onerror=alert(1)> | [l](https://evil.example)\n# H' } };
const t = trendOf(
  [
    { path: 'evals/review/20261220T100000Z<img src=x onerror=alert(1)>/results.json', text: JSON.stringify(evil) },
    { path: 'evals/review/x|y<b>z`w/results.json', text: '{ `x|y`' },
  ],
  real.subject,
);
const rows = t.page.split('\n').filter((l) => /^(\| `|- `)/.test(l));
for (const r of rows) console.log(r);
const cells = rows[0].split(/(?<!\\)\|/).length - 2;
console.log(`cells in the run row: ${cells} (header has 9)`);
console.log(`raw '<img' outside a code span: ${/(^|[^`])<img/.test(rows[0].replace(/`[^`]*`/g, '')) ? 'yes' : 'no'}`);
