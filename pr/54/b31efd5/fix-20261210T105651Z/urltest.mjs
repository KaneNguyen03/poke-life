const allowed = (css) => [...css.matchAll(/url\(\s*['"]?([^'")\s]*)/g)].every((m) => m[1].startsWith('/fonts/') || m[1].startsWith('data:image/svg+xml,'));
const cases = [
  ['font face', "@font-face { font-family: 'Fraunces'; src: url(/fonts/fraunces-latin.woff2) format('woff2'); }", true],
  ['icon mask as in 7.4.6', `.icon-bag::before { mask-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'%3E%3Cpath d='M6 7h12l-1 13H7z' fill='none' stroke='black' stroke-width='2'/%3E%3C/svg%3E"); background-color: currentColor; }`, true],
  ['remote font', "@font-face { src: url(https://fonts.gstatic.com/s/fraunces/v1/x.woff2); }", false],
  ['remote image quoted', `.hero { background-image: url("https://example.com/a.png"); }`, false],
  ['protocol-relative', ".x { mask-image: url(//cdn.example.com/i.svg); }", false],
  ['other data type', `.x { background: url("data:image/png;base64,AAAA"); }`, false],
];
let bad = 0;
for (const [name, css, want] of cases) { const got = allowed(css); if (got !== want) bad++; console.log(`${got === want ? 'ok ' : 'BAD'} ${name}: ${got ? 'passes' : 'fails'} (expected ${want ? 'pass' : 'fail'})`); }
process.exit(bad ? 1 : 0);
