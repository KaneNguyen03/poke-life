import { createServer } from 'node:https';
import { readFileSync, appendFileSync, writeFileSync } from 'node:fs';

const [, , dir] = process.argv;
const server = createServer(
  { key: readFileSync(`${dir}/r2.key`), cert: readFileSync(`${dir}/r2.crt`) },
  (request, response) => {
    let bytes = 0;
    request.on('data', (chunk) => (bytes += chunk.length));
    request.on('end', () => {
      appendFileSync(`${dir}/r2.log`, `${request.method} ${request.url} bytes=${bytes} auth=${request.headers.authorization ? 'present' : 'absent'}\n`);
      response.writeHead(200).end();
    });
  },
);
server.listen(0, '127.0.0.1', () => writeFileSync(`${dir}/r2.port`, String(server.address().port)));
