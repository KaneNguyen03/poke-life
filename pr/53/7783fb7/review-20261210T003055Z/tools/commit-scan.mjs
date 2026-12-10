import { execFileSync } from 'node:child_process';
const [repo, range] = process.argv.slice(2);
const git = (...a) => execFileSync('git', ['-C', repo, ...a], { encoding: 'utf8', maxBuffer: 1 << 28 });
const pre = ['fd', '7a'].join('');
const shapes = [
  ['ipv4 any', /(?<![0-9.])(?:\d{1,3}\.){3}\d{1,3}(?![0-9.])/],
  ['ipv4 tailnet range', /(?<![0-9.])0*100\.0*(?:6[4-9]|[7-9]\d|1[01]\d|12[0-7])\.\d+\.\d+/],
  ['ipv6 tailnet prefix literal', new RegExp(`${pre}:115c:a1e0:`, 'i')],
  ['ipv6 other literal', /(?<![0-9a-z:])[0-9a-f]{1,4}(?::[0-9a-f]{0,4}){2,7}(?![0-9a-z:])/i],
  ['ts.net host', /[a-z0-9-]+\.ts\.net/i],
  ['report service path', /allure-docker-service/i],
  ['url', /\bhttps?:\/\/[^\s'"`)]+/i],
  ['host:port', /\b[a-z0-9.-]+:\d{2,5}\b/i],
  ['token shape', /\b(?:ghp_|gho_|ghs_|github_pat_|sk-ant-|AKIA)[A-Za-z0-9_]{8,}/],
  ['email', /[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/i],
];
const commits = git('rev-list', '--reverse', range).trim().split('\n').filter(Boolean);
for (const c of commits) {
  const msg = git('log', '-1', '--format=%B', c).split('\n');
  msg.forEach((l, i) => { for (const [name, re] of shapes) if (re.test(l)) console.log(`${c.slice(0, 7)} message line ${i + 1}: ${name}`); });
  let file = '', ln = 0;
  for (const l of git('show', '--format=', '-U0', c).split('\n')) {
    if (l.startsWith('+++ ')) { file = l.slice(6); continue; }
    const h = /^@@ -\S+ \+(\d+)/.exec(l); if (h) { ln = Number(h[1]); continue; }
    if (l.startsWith('+')) { for (const [name, re] of shapes) if (re.test(l.slice(1))) console.log(`${c.slice(0, 7)} ${file}:${ln}: ${name}`); ln++; }
  }
}
console.log(`scanned ${commits.length} commits`);
