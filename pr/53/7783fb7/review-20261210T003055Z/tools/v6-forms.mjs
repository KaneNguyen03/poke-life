import { writeFileSync } from 'node:fs';
const out = process.argv[2];
const P = ['fd' + '7a', '115c', 'a1e0'].join(':');
const b64 = (s) => Buffer.from(s).toString('base64');
const hex = (s) => Buffer.from(s).toString('hex');
const pct = (s) => s.replace(/:/g, '%3A');
const u = (s) => [...s].map((c) => '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0')).join('');
const must = [
  ['full, lower case', `${P}:ab12:4843:cd96:6258:b240`],
  ['full, upper case', `${P}:AB12:4843:CD96:6258:B240`.toUpperCase()],
  ['compressed ::n', `${P}::${10}`],
  ['compressed in the middle', `${P}:1::${7}`],
  ['ending in ::', `${P}:1:2:3:4::`],
  ['the expanded twin of ::', `${P}:1:2:3:4:0`],
  ['leading-zero groups', `${P}:0001:0002:0003:0004:0005`],
  ['in brackets with a port', `[${P}::${10}]:8443`],
  ['in a link', `http://[${P}::${10}]:8080/x`],
  ['with a zone id', `${P}::${10}%eth0`],
  ['with a percent-encoded zone id', `${P}::${10}%25eth0`],
  ['embedded IPv4 tail', `${P}::${[1, 2, 3, 4].join('.')}`],
  ['in a JSON string', `{"addr":"${P}::${10}"}`],
  ['after a full stop', `peer ${P}::${10}.`],
  ['glued to a word before it', `peer${P}::${10}`],
  ['followed by a letter g-z', `${P}::${10}x`],
  ['percent-encoded colons', pct(`${P}::${10}`)],
  ['after %20', `x%20${P}::${10}`],
  ['base64', b64(`peer ${P}::${10} up`)],
  ['hex', hex(`peer ${P}::${10} up`)],
  ['\\u-escaped', u(`peer ${P}::${10} up`)],
  ['full 8 groups then :5-digit port, no brackets', `${P}:1:2:3:4:5:40001`],
  ['the /48 range in CIDR notation', `${P}::/48`],
];
const mustNot = [
  ['the prefix inside a longer hex run', `0${P}::${10}`],
  ['the prefix after a colon (later groups of another address)', `2001:${P}::${10}`],
  ['a hash holding the prefix digits', 'deadbeef' + P.replace(/:/g, '') + '0123456789abcdef'],
  ['MAC-like', 'fd:7a:11:5c:a1:e0'],
  ['near range a1e1', `fd7a:115c:a1e1::${10}`],
  ['near range fd7b', `fd7b:115c:a1e0::${10}`],
  ['another unique-local range', `fd00:1234:5678::${10}`],
  ['the prefix with a longer third group', `${P}1::${10}`],
  ['documentation range', '2001:db8::1'],
  ['the prefix alone', `${P} only`],
];
writeFileSync(out, JSON.stringify({ must, mustNot }));
