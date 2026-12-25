import { createServer } from 'node:net';
import { appendFileSync, writeFileSync } from 'node:fs';

const [, , dir, name, mode = 'accept', extra = ''] = process.argv;
let n = 0;
const server = createServer((socket) => {
  const id = ++n;
  const chunks = [];
  let answered = false;
  const t0 = Date.now();
  socket.on('data', (chunk) => {
    chunks.push(chunk);
    const raw = Buffer.concat(chunks);
    const end = raw.indexOf('\r\n\r\n');
    if (end < 0 || answered) return;
    const head = raw.subarray(0, end).toString('latin1');
    const length = Number(/content-length:\s*(\d+)/i.exec(head)?.[1] ?? 0);
    if (raw.length < end + 4 + length) return;
    answered = true;
    writeFileSync(`${dir}/${name}-req-${id}.raw`, raw);
    appendFileSync(`${dir}/${name}.log`, `request ${id} at ${new Date().toISOString()} bytes=${raw.length}\n`);
    const reply = (status, headers = '') =>
      socket.end(`HTTP/1.1 ${status}\r\ncontent-length: 2\r\nconnection: close\r\n${headers}\r\n{}`);
    if (mode === 'accept') reply('200 OK');
    else if (mode === 'status') reply(`${extra} X`);
    else if (mode === 'redirect') reply('301 Moved', `location: ${extra}\r\n`);
    else if (mode === 'slow') setTimeout(() => reply('200 OK'), Number(extra) * 1000);
    else if (mode === 'hang') {
      /* never answer */
    }
  });
  socket.on('error', () => {});
  socket.on('close', () =>
    appendFileSync(`${dir}/${name}.log`, `socket ${id} closed after ${Date.now() - t0} ms\n`),
  );
});
server.listen(0, '127.0.0.1', () => {
  writeFileSync(`${dir}/${name}.port`, String(server.address().port));
});
