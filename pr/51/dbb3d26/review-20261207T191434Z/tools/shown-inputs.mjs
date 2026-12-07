import { writeFileSync } from 'node:fs';

const ip = (a, b, c, d) => [a, b, c, d].join('.');
const t = ip(100, 64 + 9, 3 * 7, 2 * 5);
const svc = ['allure', 'docker', 'service'].join('-');
const port = 4000 + 44;
const tsn = ['ts', 'net'].join('.');
const v6 = ['fd7a', '115c', 'a1e0', '', '1'].join(':');
const rows = [
  ['range start, in a link', `got http://${ip(100, 64, 0, 0)}:${port}/${svc}/projects/x`],
  ['range end, alone', `addr ${ip(100, 127, 255, 255)} end`],
  ['just below the range', `addr ${ip(100, 63, 255, 255)} end`],
  ['just above the range', `addr ${ip(100, 128, 0, 0)} end`],
  ['address at the start of a line', `${t} starts this line`],
  ['address at the end of a line', `this line ends with ${t}`],
  ['upper-case link', `GOT HTTP://HOST.EXAMPLE:${port}/${svc.toUpperCase()}/PROJECTS/X`],
  ['address and port, no path', `listening on ${t}:${port}`],
  ['host and port, no path', `listening on allure.example:${port}`],
  ['IPv6 tailnet address', `addr ${v6} end`],
  ['IPv6 tailnet link', `got http://[${v6}]:${port}/${svc}/projects/x`],
  ['ts.net host', `host box.tail1234.${tsn} up`],
  ['ts.net host, upper case', `host BOX.TAIL1234.${tsn.toUpperCase()} up`],
  ['ts.net host in a link', `got https://box.tail1234.${tsn}:${port}/${svc}/x`],
  ['leading zeros', `addr ${['0100', '064', '001', '001'].join('.')} end`],
  ['JSON-escaped link', `got "http:\\/\\/${t}:${port}\\/${svc}\\/x"`],
  ['percent-encoded link', `got http%3A%2F%2F${t}%3A${port}%2F${svc}%2Fx`],
  ['letters around an address', `ip${t}x`],
  ['address then a full stop', `the host is ${t}.`],
  ['userinfo in a link', `got http://user:pw@${t}:${port}/${svc}/x`],
  ['long s folds to s (Go (?i))', `got http://h.example:${port}/allure-docker-ſervice/x`],
  ['Kelvin sign folds to k (Go (?i))', `got http://h.example:${port}/allure-docKer-service/x`],
  ['long s in ts.net', `host box.tail1234.tſ.net up`],
  ['escaped newline then a scheme-less link', `'sent files\\n${t}:${port}/${svc}/projects/x'`],
  ['escaped newline then a link', `'sent files\\nhttp://${t}:${port}/${svc}/projects/x'`],
  ['two links, different host and port, A', `expected http://${t}:${port}/${svc}/projects/x`],
  ['two links, different host and port, B', `actual   http://${ip(100, 73, 21, 11)}:${port + 1}/${svc}/projects/x`],
  ['http against https, A', `expected http://h.example:${port}/${svc}/projects/x`],
  ['http against https, B', `actual   https://h.example:${port}/${svc}/projects/x`],
  ['a word glued to the host', `expected.value/${svc}/x`],
  ['a path holding the service name', `at file:///opt/${svc}/lib/x.js:1:2`],
  ['near miss ts.network', `see my.${tsn}work`],
];
writeFileSync(process.argv[2], rows.map(([, line]) => line).join('\n') + '\n' + `${t} ends the file`);
writeFileSync(process.argv[3], rows.map(([name], i) => `${i + 1}\t${name}`).join('\n') + `\n${rows.length + 1}\taddress at the very end of the file, no final newline\n`);
