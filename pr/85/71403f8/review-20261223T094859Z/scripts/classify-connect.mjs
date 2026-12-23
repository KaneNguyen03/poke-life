import { readFileSync } from 'node:fs';
const lines = readFileSync(process.argv[2], 'utf8').split('\n');
const counts = { connectLoopback: 0, connectUnix: 0, connectOther: 0, sendOther: 0 };
const others = [];
for (const line of lines) {
  const call = /\b(connect|sendto|sendmsg)\(/.exec(line)?.[1];
  if (!call) continue;
  if (/sa_family=(AF_UNIX|AF_NETLINK)/.test(line)) { if (call === 'connect') counts.connectUnix++; continue; }
  const addr = /inet_addr\("([^"]+)"\)/.exec(line)?.[1] ?? /inet_pton\(AF_INET6, "([^"]+)"/.exec(line)?.[1];
  if (!addr) continue;
  const loop = /^(127\.|::1$|::ffff:127\.)/.test(addr);
  if (call === 'connect') { if (loop) counts.connectLoopback++; else { counts.connectOther++; others.push(addr); } }
  else if (!loop) { counts.sendOther++; others.push(`${call} ${addr}`); }
}
console.log(JSON.stringify({ ...counts, otherAddresses: [...new Set(others)] }));
