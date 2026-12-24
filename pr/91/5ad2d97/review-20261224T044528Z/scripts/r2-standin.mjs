import { createHash, createHmac } from 'node:crypto';
import { appendFileSync, readFileSync } from 'node:fs';
import { createServer } from 'node:https';

const [, , certDir, mode, log, secretFile] = process.argv;
const secret = readFileSync(secretFile, "utf8").trim();
const sha256 = (data) => createHash('sha256').update(data).digest('hex');
const hmac = (key, data) => createHmac('sha256', key).update(data).digest();

function verify(request, body) {
  const auth =
    /^AWS4-HMAC-SHA256 Credential=([^/]+)\/(\d{8})\/([^/]+)\/([^/]+)\/aws4_request, ?SignedHeaders=([^,]+), ?Signature=([0-9a-f]{64})$/.exec(
      request.headers.authorization ?? '',
    );
  if (!auth) return { ok: false, why: 'no sigv4 header' };
  const [, accessKey, date, region, service, signed, signature] = auth;
  const [path, query = ''] = request.url.split('?');
  const canonical = [
    request.method,
    path,
    query,
    signed
      .split(';')
      .map((name) => `${name}:${String(request.headers[name]).trim()}\n`)
      .join(''),
    signed,
    request.headers['x-amz-content-sha256'],
  ].join('\n');
  const scope = `${date}/${region}/${service}/aws4_request`;
  const toSign = ['AWS4-HMAC-SHA256', request.headers['x-amz-date'], scope, sha256(canonical)].join('\n');
  const key = [date, region, service, 'aws4_request'].reduce(hmac, `AWS4${secret}`);
  return {
    ok: hmac(key, toSign).toString('hex') === signature,
    accessKeyMatchesLength: accessKey.length,
    region,
    service,
    signedHeaders: signed,
    payloadHashMatches: request.headers['x-amz-content-sha256'] === sha256(body),
  };
}

const server = createServer(
  { key: readFileSync(`${certDir}/key.pem`), cert: readFileSync(`${certDir}/cert.pem`) },
  (request, response) => {
    if (mode === 'hang') return;
    const chunks = [];
    request.on('data', (chunk) => chunks.push(chunk));
    request.on('end', () => {
      const body = Buffer.concat(chunks);
      appendFileSync(
        log,
        `${JSON.stringify({
          tls: request.socket.getProtocol(),
          method: request.method,
          url: request.url,
          headerNames: Object.keys(request.headers).sort(),
          bytes: body.length,
          bodySha256: sha256(body),
          signature: verify(request, body),
        })}\n`,
      );
      if (mode === 'fail') response.writeHead(500).end('<Error>stand-in</Error>');
      else response.end();
    });
  },
);
server.listen(Number(process.env.STANDIN_PORT ?? 0), '127.0.0.1', () => {
  appendFileSync(log, `${JSON.stringify({ listening: server.address().port, mode })}\n`);
});
