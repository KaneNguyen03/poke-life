// HTTPS stand-in for the R2 endpoint. The mode is read from <dir>/r2.mode at each request:
//   status:<n>[:<location>]  answer <n> (a 3xx with a location), body "answer-body-<n>"
//   close                    read the upload, then close the socket without an answer
//   hang                     read the upload, never answer
//   big                      answer 200 with a 2 MB body
//   continue                 explicit 100 Continue, then 200
import { createServer } from 'node:https';
import { readFileSync, appendFileSync, writeFileSync } from 'node:fs';

const [, , dir] = process.argv;
const mode = () => readFileSync(`${dir}/r2.mode`, 'utf8').trim();
const server = createServer({ key: readFileSync(`${dir}/r2.key`), cert: readFileSync(`${dir}/r2.crt`) });
const handle = (request, response) => {
  let bytes = 0;
  const m = mode();
  request.on('data', (chunk) => (bytes += chunk.length));
  request.on('end', () => {
    appendFileSync(`${dir}/r2.log`, `${new Date().toISOString()} ${m} ${request.method} ${request.url} bytes=${bytes} expect=${request.headers.expect ?? '-'} auth=${request.headers.authorization ? 'present' : 'absent'}\n`);
    const parts = m.split(':');
    const kind = parts[0];
    const n = parts[1];
    const location = parts.slice(2).join(':');
    if (kind === 'status') {
      response.writeHead(Number(n), location ? { location } : {});
      response.end(`answer-body-${n}`);
    } else if (kind === 'close') request.socket.destroy();
    else if (kind === 'hang') {
      /* never answer */
    } else if (kind === 'big') {
      response.writeHead(200, { 'content-type': 'text/plain' });
      response.end('answer-body-big-'.repeat(131072));
    } else response.writeHead(200).end('answer-body-after-continue');
  });
};
server.on('request', handle);
server.on('checkContinue', (request, response) => {
  appendFileSync(`${dir}/r2.log`, `checkContinue ${mode()}\n`);
  response.writeContinue();
  handle(request, response);
});
server.listen(0, '127.0.0.1', () => writeFileSync(`${dir}/r2.port`, String(server.address().port)));
