import { openSync, readSync, closeSync, statSync } from 'node:fs';

const file = process.argv[2];
if (!file) process.exit(2);
let fd;
try {
  const st = statSync(file);
  if (!st.isFile()) process.exit(1);
  fd = openSync(file, 'r');
} catch {
  process.exit(1);
}
let pos = 0;
const chunk = Buffer.alloc(65536 + 4);
let carry = Buffer.alloc(0);
let ok = true;
let eof = false;
while (true) {
  const n = readSync(fd, chunk, carry.length, 65536, pos);
  if (!n) {
    eof = true;
    break;
  }
  pos += n;
  const len = carry.length + n;
  carry.copy(chunk, 0);
  let i = 0;
  while (i < len) {
    const a = chunk[i];
    let need = 0;
    if (a <= 0x7f) need = 1;
    else if (a >= 0xc2 && a <= 0xdf) need = 2;
    else if (a >= 0xe0 && a <= 0xef) need = 3;
    else if (a >= 0xf0 && a <= 0xf4) need = 4;
    else {
      ok = false;
      break;
    }
    if (i + need > len) break;
    if (need >= 2 && (chunk[i + 1] < 0x80 || chunk[i + 1] > 0xbf)) {
      ok = false;
      break;
    }
    if (need >= 3 && (chunk[i + 2] < 0x80 || chunk[i + 2] > 0xbf)) {
      ok = false;
      break;
    }
    if (need === 4 && (chunk[i + 3] < 0x80 || chunk[i + 3] > 0xbf)) {
      ok = false;
      break;
    }
    if (a === 0xe0 && chunk[i + 1] < 0xa0) {
      ok = false;
      break;
    }
    if (a === 0xed && chunk[i + 1] > 0x9f) {
      ok = false;
      break;
    }
    if (a === 0xf0 && chunk[i + 1] < 0x90) {
      ok = false;
      break;
    }
    if (a === 0xf4 && chunk[i + 1] > 0x8f) {
      ok = false;
      break;
    }
    i += need;
  }
  if (!ok) break;
  carry = Buffer.from(chunk.subarray(i, len));
}
closeSync(fd);
if (ok && eof && carry.length === 0) process.exit(0);
process.exit(1);
