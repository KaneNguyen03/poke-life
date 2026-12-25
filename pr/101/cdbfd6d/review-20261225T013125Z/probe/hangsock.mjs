import { createServer } from 'node:net';
import { appendFileSync } from 'node:fs';

const [, , path, log] = process.argv;
createServer((socket) => {
  appendFileSync(log, `connection at ${new Date().toISOString()}\n`);
  socket.on('data', () => {});
  socket.on('error', () => {});
}).listen(path);
