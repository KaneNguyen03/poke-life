import { randomBytes } from 'node:crypto';
import { writeFileSync } from 'node:fs';

const [envPath, valuesPath] = process.argv.slice(2);
const values = {
  JWT_SECRET: randomBytes(48).toString('base64'),
  POSTGRES_PASSWORD: randomBytes(32).toString('hex'),
  TUNNEL_TOKEN: `dummy-${randomBytes(24).toString('hex')}`,
};
writeFileSync(
  envPath,
  Object.entries(values).map(([k, v]) => `${k}=${v}`).join('\n') + '\nAI_MONTHLY_BUDGET_USD=5\n',
  { mode: 0o600 },
);
writeFileSync(valuesPath, Object.values(values).join('\n') + '\n', { mode: 0o600 });
console.log(`wrote ${Object.keys(values).join(', ')} (random) and AI_MONTHLY_BUDGET_USD=5; no ANTHROPIC_API_KEY`);
