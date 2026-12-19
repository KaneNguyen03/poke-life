import { createRequire } from 'node:module';
const require = createRequire('<scratch>/clone/packages/contracts/package.json');
const { z } = require('zod');
console.log('zod', require('zod/package.json').version);
const schema = z.object({ body: z.string().trim().min(1).max(2000) });
const fam = '\u{1F468}‍\u{1F469}‍\u{1F467}‍\u{1F466}';
const flag = '\u{1F1FB}\u{1F1F3}';
const cases = {
  'x*2000': 'x'.repeat(2000), 'x*2001': 'x'.repeat(2001),
  'astral*2000': '\u{1F600}'.repeat(2000), 'astral*2001': '\u{1F600}'.repeat(2001),
  'family-ZWJ*2000 (7 code points each)': fam.repeat(2000),
  'family-ZWJ*286 (2002 code points)': fam.repeat(286),
  'flag*1001 (2002 code points)': flag.repeat(1001),
  'e+combining acute *1001 (2002 code points)': 'é'.repeat(1001),
};
for (const [k, v] of Object.entries(cases)) {
  const r = schema.safeParse({ body: v });
  console.log(k.padEnd(42), 'utf16', String(v.length).padStart(5), 'codepoints', String([...v].length).padStart(5), '->', r.success ? 'ACCEPTED' : 'refused');
}
