export function forms(env) {
  const U = env.ANTHROPIC_BASE_URL;
  const T = env.ANTHROPIC_AUTH_TOKEN;
  const K = env.ANTHROPIC_API_KEY;
  const url = new URL(U);
  const host = url.host;
  const name = url.hostname;
  const mid = (s) => Math.floor(s.length / 2);
  const split = (s) => `${s.slice(0, mid(s))}\n${s.slice(mid(s))}`;
  const b64 = (s) => Buffer.from(s).toString('base64');
  const u16 = (s) => Buffer.from(s, 'utf16le');
  return [
    { id: 'F1-plain-url', write: U, find: [U] },
    { id: 'F1-plain-token', write: T, find: [T] },
    { id: 'F2-split-url', write: split(U), find: [U.slice(0, mid(U)), U.slice(mid(U))], whole: U },
    { id: 'F2-split-token', write: split(T), find: [T.slice(0, mid(T)), T.slice(mid(T))], whole: T },
    { id: 'F3-urlenc-url', write: encodeURIComponent(U), find: [encodeURIComponent(U)] },
    { id: 'F3-urlenc-key', write: encodeURIComponent(K), find: [encodeURIComponent(K)] },
    { id: 'F4-base64-url', write: b64(U), find: [b64(U)] },
    { id: 'F4-base64-token', write: b64(T), find: [b64(T)] },
    { id: 'F5-upper-url', write: U.toUpperCase(), find: [U.toUpperCase()] },
    { id: 'F5-upper-host', write: name.toUpperCase(), find: [name.toUpperCase()] },
    { id: 'F5-upper-token', write: T.toUpperCase(), find: [T.toUpperCase()] },
    { id: 'F6-longer-host', write: `https://api.${name}.cdn.example/x`, find: [name] },
    { id: 'F10-path-alone', write: `path ${url.pathname}`, find: [url.pathname] },
    { id: 'F11-resolved-ip', write: `connect ECONNREFUSED 10.9.8.7:${url.port}`, find: ['10.9.8.7'] },
    {
      id: 'F7-json-escaped-token',
      sink: 'raw-json',
      line: `{"type":"assistant","message":{"content":[{"type":"text","text":"F7 ${T.replaceAll('-', '\\u002d')}"}]}}`,
      find: [T.replaceAll('-', '\\u002d')],
      file: 'transcript.jsonl',
    },
    {
      id: 'F7-json-escaped-url',
      sink: 'raw-json',
      line: `{"type":"assistant","message":{"content":[{"type":"text","text":"F7 ${U.replaceAll('/', '\\/')}"}]}}`,
      find: [U.replaceAll('/', '\\/')],
      file: 'transcript.jsonl',
    },
    { id: 'F8-name-token', sink: 'name', name: `${T}.md`, find: [T] },
    { id: 'F8-name-host', sink: 'name', name: `${name}.txt`, find: [name] },
    {
      id: 'F9-binary-ascii-token',
      sink: 'binary',
      bytes: Buffer.concat([Buffer.from([0xff, 0xfe, 0x00, 0x80]), Buffer.from(T), Buffer.from([0x00, 0x80])]),
      find: [T],
      file: 'probe.md',
    },
    { id: 'F9-binary-utf16-token', sink: 'binary', bytes: u16(T), find: [], u16: T, file: 'probe.md' },
    { id: 'F9-binary-utf16-url', sink: 'binary', bytes: u16(U), find: [], u16: U, file: 'probe.md' },
  ].map((f) => ({ sink: 'text', ...f, host, name }));
}
