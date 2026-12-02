import { closeSync, openSync, readSync, statSync } from 'node:fs';

const file = process.argv[2];
if (!file) process.exit(2);
let fd;
try {
  if (!statSync(file).isFile()) process.exit(1);
  fd = openSync(file, 'r');
} catch {
  process.exit(2);
}
const decoder = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true });
const chunk = Buffer.alloc(1 << 16);
try {
  for (let n; (n = readSync(fd, chunk, 0, chunk.length, null)) > 0;)
    decoder.decode(chunk.subarray(0, n), { stream: true });
  decoder.decode();
} catch (e) {
  closeSync(fd);
  process.exit(e instanceof TypeError ? 1 : 2);
}
closeSync(fd);
process.exit(0);
