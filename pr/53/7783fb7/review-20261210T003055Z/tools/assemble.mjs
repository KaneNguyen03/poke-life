import { readFileSync, writeFileSync } from 'node:fs';
const dir = '/tmp/tmp.RxHMPPvMfH/out';
const fills = JSON.parse(readFileSync(`${dir}/fills.json`, 'utf8'));
const record = JSON.parse(readFileSync(`${dir}/record.json`, 'utf8'));
const top = readFileSync(`${dir}/review.md`, 'utf8').replace('{{MORE}}\n', '');
const parts = [top, ...['sec-filter.md', 'sec-v6-kills.md', 'sec-rest.md', 'sec-findings.md'].map((f) => readFileSync(`${dir}/${f}`, 'utf8'))];
let text = parts.join('\n');
for (const [k, v] of Object.entries(fills)) text = text.split(`{{${k}}}`).join(v);
const left = text.match(/\{\{[A-Z0-9_]+\}\}/g);
if (left) { console.error('unfilled:', [...new Set(left)].join(' ')); process.exit(1); }
const cl = record.checklist;
text += `\n## Checklist\n\n${Object.entries(cl).map(([k, v]) => `- \`${k}\`: ${v.result}. ${v.reason}.`).join('\n')}\n`;
text += `\n\`\`\`json\n${JSON.stringify(record, null, 2)}\n\`\`\`\n\nVerdict: ${record.verdict}\n`;
writeFileSync(`${dir}/review-final.md`, text);
console.log(`review-final.md: ${text.split('\n').length} lines`);
