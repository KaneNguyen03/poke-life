import 'reflect-metadata';
import { createServer } from 'node:http';

const realFetch = globalThis.fetch;
let listenerHits = 0;
const server = createServer((req, res) => {
  listenerHits += 1;
  res.writeHead(500).end();
});
await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
const address = server.address();
const local = `http://127.0.0.1:${typeof address === 'object' && address ? address.port : 0}`;

const sent: { url: string; headers: Record<string, string> }[] = [];
const { message } = await import('./test/ai/fake-ai-client.js');
globalThis.fetch = (async (input: string | URL | Request, init?: RequestInit) => {
  const request = new Request(input, init);
  const url = request.url.startsWith(local) ? request.url.replace(local, '<local-listener>') : request.url;
  sent.push({ url, headers: Object.fromEntries(request.headers) });
  if (request.url.startsWith(local)) return realFetch(input, init);
  return Response.json(message({ text: '{"suggestions":[]}' }));
}) as typeof fetch;

const { default: Anthropic } = await import('@anthropic-ai/sdk');
const { AppConfig } = await import('./src/modules/config/app-config.js');
const { parseEnv } = await import('./src/modules/config/config.schema.js');
const { aiClientProvider } = await import('./src/modules/ai/ai-client.js');
const { suggestionRequest, candidatesFor } = await import('./src/modules/ai/ai-prompt.js');
const { INGREDIENTS } = await import('./prisma/seed/catalog.js');

process.env.ANTHROPIC_AUTH_TOKEN = 'dummy-ambient-token';
process.env.ANTHROPIC_BASE_URL = local;
process.env.ANTHROPIC_CUSTOM_HEADERS =
  'x-api-key: dummy-ambient-x-api-key\nAuthorization: Bearer dummy-ambient-custom\nanthropic-beta: dummy-ambient-beta';
const base = { DATABASE_URL: 'postgresql://poke:poke@127.0.0.1:1/poke', JWT_SECRET: 'x'.repeat(32) };
const mask = (h: Record<string, string>) =>
  Object.fromEntries(
    Object.entries(h).filter(([k]) =>
      ['authorization', 'x-api-key', 'anthropic-beta', 'anthropic-version', 'host'].includes(k),
    ),
  );

const candidates = candidatesFor(
  INGREDIENTS.map((row, i) => ({ ...row, id: `00000000-0000-4000-8000-0000000000${String(i).padStart(2, '0')}`, isAvailable: true })),
  [],
  ['no-seafood'],
);
const request = suggestionRequest(candidates, 600, 'en');

console.log('case 1: ANTHROPIC_API_KEY unset, ambient token, base URL and custom headers set to dummies');
for (const key of [undefined, '', '   ']) {
  const client = aiClientProvider.useFactory(new AppConfig(parseEnv({ ...base, ...process.env, ANTHROPIC_API_KEY: key })));
  console.log(`  key=${JSON.stringify(key)}: AI_CLIENT is ${client === null ? 'null (no SDK client built)' : 'BUILT'}`);
}
console.log(`  requests sent: ${sent.length}, local listener hits: ${listenerHits}`);

console.log('case 2: ANTHROPIC_API_KEY=dummy-app-key, same ambient dummies');
const client = aiClientProvider.useFactory(new AppConfig(parseEnv({ ...base, ...process.env, ANTHROPIC_API_KEY: 'dummy-app-key' })));
if (!client) throw new Error('no client');
const sdk = (client as unknown as { sdk: InstanceType<typeof Anthropic> }).sdk;
console.log('  client options:', JSON.stringify({ baseURL: sdk.baseURL, apiKey: sdk.apiKey, authToken: sdk.authToken, maxRetries: sdk.maxRetries, timeout: sdk.timeout }));
await client.create(request);
console.log('  request:', JSON.stringify({ url: sent.at(-1)?.url, headers: mask(sent.at(-1)?.headers ?? {}) }));
console.log(`  ANTHROPIC_CUSTOM_HEADERS restored after construction: ${process.env.ANTHROPIC_CUSTOM_HEADERS?.startsWith('x-api-key: dummy-ambient') === true}`);
console.log(`  requests sent: ${sent.length}, local listener hits: ${listenerHits}`);

console.log('contrast: a bare `new Anthropic()` in the same environment');
sent.length = 0;
const bare = new Anthropic({ maxRetries: 0 });
await bare.beta.messages.create(request).catch((e: Error) => console.log(`  bare client error: ${e.name}`));
console.log('  bare request:', JSON.stringify({ url: sent.at(-1)?.url, headers: mask(sent.at(-1)?.headers ?? {}) }));
console.log(`  local listener hits: ${listenerHits}`);

const body = JSON.stringify({ system: request.system, messages: request.messages, schema: request.output_config?.format });
console.log(`seed prompt (no-seafood, 600 kcal): ${candidates.length} candidates, ${body.length} characters of system + message + schema`);
server.close();
