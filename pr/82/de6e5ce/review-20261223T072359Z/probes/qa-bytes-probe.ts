import 'reflect-metadata';

const bodies: string[] = [];
const { message } = await import('./test/ai/fake-ai-client.js');
globalThis.fetch = (async (input: string | URL | Request, init?: RequestInit) => {
  const request = new Request(input, init);
  bodies.push(await request.text());
  return Response.json(message({ text: '{"suggestions":[]}' }));
}) as typeof fetch;

const { AppConfig } = await import('./src/modules/config/app-config.js');
const { parseEnv } = await import('./src/modules/config/config.schema.js');
const { aiClientProvider } = await import('./src/modules/ai/ai-client.js');
const { suggestionRequest, candidatesFor } = await import('./src/modules/ai/ai-prompt.js');
const { reservationFor, API_ADDED_INPUT_TOKENS } = await import('./src/modules/ai/ai-pricing.js');
const { INGREDIENTS } = await import('./prisma/seed/catalog.js');

const client = aiClientProvider.useFactory(
  new AppConfig(parseEnv({ DATABASE_URL: 'postgresql://poke:poke@127.0.0.1:1/poke', JWT_SECRET: 'x'.repeat(32), ANTHROPIC_API_KEY: 'dummy-app-key' })),
);
if (!client) throw new Error('no client');
const B = (v: unknown) => Buffer.byteLength(typeof v === 'string' ? v : JSON.stringify(v));
const uuid = (i: number) => `00000000-0000-4000-8000-${String(i).padStart(12, '0')}`;
const seed = INGREDIENTS.map((row, i) => ({ ...row, id: uuid(i), isAvailable: true }));
const extra = (n: number) =>
  Array.from({ length: n }, (_, i) => ({
    ...seed[9]!,
    slug: `x${i}`,
    id: uuid(1000 + i),
    nameEn: `Large catalog topping number ${i}`,
    nameVi: `Món phủ số ${i} của thực đơn lớn`,
    category: 'TOPPING' as const,
  }));

const cases: [string, ReturnType<typeof candidatesFor>, 'en' | 'vi'][] = [
  ['seed, no-seafood, en', candidatesFor(seed, [], ['no-seafood']), 'en'],
  ['seed, all 20, vi', candidatesFor(seed), 'vi'],
  ['seed + 300 toppings, en', candidatesFor([...seed, ...extra(300)]), 'en'],
  ['seed + 300 toppings, vi', candidatesFor([...seed, ...extra(300)]), 'vi'],
];
for (const [name, candidates, locale] of cases) {
  const request = suggestionRequest(candidates, 600, locale);
  const counted = B([request.system, request.messages, request.output_config?.format?.schema]);
  bodies.length = 0;
  await client.create(request);
  const body = bodies[0] ?? '';
  const sent = JSON.parse(body) as Record<string, unknown> & { output_config?: { format?: { schema?: unknown } } };
  const sentSchema = sent.output_config?.format?.schema;
  const textOnly = B(request.system as string) + (request.messages as { content: string }[]).reduce((s, m) => s + B(m.content), 0) + B(sentSchema);
  console.log(
    JSON.stringify({
      case: name,
      candidates: candidates.length,
      bodyKeys: Object.keys(sent),
      inferenceGeo: sent.inference_geo,
      bodyBytes: B(body),
      countedBytes: counted,
      sentSystemMessagesSchemaBytes: B(sent.system) + B(sent.messages) + B(sentSchema),
      rawTextBytes: textOnly,
      schemaSentEqualsRequestSchema: JSON.stringify(sentSchema) === JSON.stringify(request.output_config?.format?.schema),
      otherBodyFields: Object.fromEntries(Object.entries(sent).filter(([k]) => !['system', 'messages', 'output_config'].includes(k))),
      outputConfigOtherKeys: Object.keys(sent.output_config ?? {}),
      reservationMicroUsd: reservationFor(request),
      reservationIfEveryBodyByteWereAToken: (B(body) + API_ADDED_INPUT_TOKENS) * 5 * 2 + request.max_tokens * 25 * 2 + request.max_tokens * 5,
    }),
  );
}
