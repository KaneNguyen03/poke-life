import { readFileSync } from 'node:fs';
import { homedir } from 'node:os';

const files = process.argv.slice(2);
const fake = [100, 64 + 9, 3 * 7, 2 * 5].join('.');
for (const file of files) {
  const text = readFileSync(file, 'utf8');
  const lines = text.split('\n');
  const envHits = Object.entries(process.env)
    .filter(([, v]) => v && v.length >= 8 && !/^[0-9]+$/.test(v) && text.includes(v))
    .map(([k]) => k);
  const at = (re) =>
    lines.flatMap((l, i) => (re.test(l) ? [i + 1] : [])).slice(0, 8);
  const ips = [...text.matchAll(/(?<![0-9.])(\d{1,3}(?:\.\d{1,3}){3})(?![0-9.])/g)].map((m) => m[1]);
  const tailnet = ips.filter((ip) => {
    const [a, b] = ip.split('.').map(Number);
    return a === 100 && b >= 64 && b <= 127;
  });
  console.log(
    JSON.stringify({
      file: file.split('/').slice(-2).join('/'),
      lines: lines.length,
      envValuesFound: envHits,
      homePathLines: at(new RegExp(homedir().replace(/[/]/g, '\\/'))),
      tailnetAddresses: tailnet.length,
      tailnetAddressesThatAreNotTheTestStub: tailnet.filter((ip) => ip !== fake).length,
      allureServiceLines: at(/allure-docker-service/),
      tsNetLines: at(/\.ts\.net\b/),
      tokenShapedLines: at(/gh[pousr]_[A-Za-z0-9]{20,}|github_pat_|sk-ant-|AKIA[0-9A-Z]{16}/),
    }),
  );
}
