import { readFileSync } from 'node:fs';

const px = { xs: 13, sm: 14, base: 16, lg: 18, xl: 22, '2xl': 28, '3xl': 36, '4xl': 48, '5xl': 68, 'h1-mobile': 40, wordmark: 24, 'wordmark-lg': 26 };
const rules = [
  [/a\.wordmark/, 'wordmark', 'wordmark-lg', 'none row: the wordmark'],
  [/a\.nav-link/, 'sm', 'base', 'nav links'],
  [/a\.cart > span "Cart"/, 'sm', 'base', 'the cart pill'],
  [/cart-count/, 'xs', 'xs', 'the cart count'],
  [/h1\.hero-title|span\.accent-words/, 'h1-mobile', '5xl', 'the hero title'],
  [/p\.lede/, 'base', 'lg', 'the lede'],
  [/byo-text > h2/, '2xl', '3xl', "the build-your-own banner's title"],
  [/byo-text > p/, 'base', 'lg', "the build-your-own banner's text"],
  [/h2\.section-title/, '2xl', '3xl', "the menu's section titles"],
  [/h1\.page-title/, 'h1-mobile', '4xl', 'page titles (h1)'],
  [/aside\.summary > h2/, 'sm', 'xl', "the builder bar's title / summary title from 1024 px"],
  [/p\.sum-kcal/, 'sm', 'base', 'the summary kcal'],
  [/p\.sum-price/, '2xl', '4xl', "the builder's summary price"],
  [/order-title/, '3xl', '4xl', 'the order title'],
  [/slot-badge/, 'xs', 'xs', 'the slot badge'],
  [/span\.tag/, 'xs', 'xs', 'diet tags'],
  [/max-pill/, 'xs', 'xs', 'the "Max" pill'],
  [/ph-note/, null, null, 'README departure 1 (placeholder caption)'],
  [/who-email/, 'xs', 'xs', 'the signed-in email'],
  [/dl\.details > div > dt/, 'xs', 'xs', 'detail labels'],
  [/div\.lang > button/, 'sm', 'sm', 'the language switch'],
  [/p\.ing-meta|p\.session-line|p\.card-desc/, 'sm', 'sm', 'secondary text'],
  [/btn-quiet/, 'sm', 'sm', 'quiet buttons'],
  [/btn-text/, 'sm', 'sm', 'text buttons'],
  [/chip-bowl/, 'sm', 'sm', 'the builder\'s "Start from" buttons'],
  [/span\.kcal/, 'sm', 'sm', 'the kcal pill'],
  [/tl-time/, 'sm', 'sm', 'times'],
  [/mock-note/, null, null, 'README departure 7 (mockup scaffolding)'],
  [/span\.status/, 'sm', 'sm', 'status badges'],
  [/who-name/, 'sm', 'sm', 'the signed-in name'],
  [/a\.skip|demo-card > p "|tl-actor|> dd "Cash|span\.qty|ul\.lines > li > span|tl-body > p > strong/, 'base', 'base', 'body'],
  [/btn-primary/, 'base', 'base', 'the main action'],
  [/h3\.ing-name/, 'base', 'base', 'ingredient names'],
  [/step-num/, 'base', 'base', 'step numbers'],
  [/btn-brand-quiet/, 'base', 'base', 'brand-quiet buttons'],
  [/totals > dd "395|totals > dt "Subtotal/, 'base', 'base', 'body'],
  [/side-body > h3\.card-name|side-body > div\.card-meta > span\.price/, 'lg', 'lg', 'side names and prices'],
  [/start-from > h2/, 'xl', 'xl', 'panel titles: the "Start from" title'],
  [/stepper > span\.count/, 'xl', 'xl', 'the stepper count'],
  [/bowl-card > h3\.card-name|bowl-card > div\.card-meta > span\.price/, 'xl', 'xl', 'product names, prices'],
  [/section\.panel > h3|section\.panel\.[a-z-]+ > h2/, 'xl', 'xl', 'panel titles'],
  [/totals > dd "410|totals > dt "Total"/, 'xl', 'xl', 'the order total'],
  [/step-head > h2/, '2xl', '2xl', "the builder's step titles"],
];

const lines = readFileSync(process.argv[2], 'utf8').split('\n').filter((l) => /^(\* | {2})\S/.test(l));
const seen = new Map();
for (const l of lines) {
  const m = l.match(/^. (\S+)\s+(\S+)\s+(\S+)\s+(.*)$/);
  const [, a, b, page, rest] = m;
  const s = [a, b].map((v) => (v === '-' ? null : Number.parseInt(v)));
  const k = `${page} ${rest}`;
  const prev = seen.get(k) ?? [null, null];
  seen.set(k, [prev[0] ?? s[0], prev[1] ?? s[1]]);
}
let bad = 0;
for (const [k, [s390, s1440]] of seen) {
  const rule = rules.find(([re]) => re.test(k));
  let verdict;
  if (!rule) verdict = 'UNMAPPED';
  else if (rule[1] === null) verdict = `ok   ${rule[3]}`;
  else {
    const ok = (s390 === null || s390 === px[rule[1]]) && (s1440 === null || s1440 === px[rule[2]]);
    verdict = `${ok ? 'ok  ' : 'BAD '} ${rule[1]}${rule[1] === rule[2] ? '' : ' -> ' + rule[2]}: ${rule[3]}`;
  }
  if (!verdict.startsWith('ok')) bad++;
  console.log(`${String(s390 ?? '-').padStart(3)} ${String(s1440 ?? '-').padStart(3)}  ${verdict.padEnd(70)} ${k}`);
}
console.log(`${seen.size} elements, ${bad} unmapped or wrong`);
process.exit(bad ? 1 : 0);
