import { statsQuerySchema } from '<scratch>/clone/packages/contracts/dist/index.js';
const cases: Record<string, unknown> = {
  '1 day': { from: '2026-12-01', to: '2026-12-01' },
  '366 days': { from: '2025-12-02', to: '2026-12-02' },
  '366 days over 29 Feb': { from: '2027-03-01', to: '2028-02-29' },
  '367 days': { from: '2025-12-01', to: '2026-12-02' },
  'from after to': { from: '2026-12-03', to: '2026-12-01' },
  'malformed 2026-13-01': { from: '2026-12-01', to: '2026-13-01' },
  'malformed 2026-02-30': { from: '2026-02-30', to: '2026-03-01' },
  'non-leap 2026-02-29': { from: '2026-02-29', to: '2026-03-01' },
  'slash date': { from: '2026/12/01', to: '2026-12-02' },
  'datetime': { from: '2026-12-01T00:00:00Z', to: '2026-12-02' },
  'year 0000': { from: '0000-01-01', to: '0000-01-02' },
  'year 9999 end': { from: '9999-12-31', to: '9999-12-31' },
  'extra key': { from: '2026-12-01', to: '2026-12-02', sandbox: 'x' },
  'array from': { from: ['2026-12-01', '2026-12-02'], to: '2026-12-02' },
  'VN offset change 1975-06-13': { from: '1975-06-12', to: '1975-06-14' },
};
for (const [name, input] of Object.entries(cases)) {
  const r = statsQuerySchema.safeParse(input);
  console.log(`${name}: ${r.success ? 'accepted' : 'refused ' + r.error.issues.map((i) => `${i.path.join('.')}:${i.message}`).join('; ')}`);
}
