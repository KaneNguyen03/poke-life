import { isIP } from 'node:net';
import { z } from 'zod';

/**
 * Every variable the API reads, parsed once at boot (design §6.1). No secret has a default, so a
 * missing one stops the process with an error that names it.
 */
export const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(0).max(65535).default(3000),
  DATABASE_URL: z.url({ protocol: /^postgres(ql)?$/ }),
  JWT_SECRET: z.string().min(32),
  // Comma-separated TCP peers allowed to set CF-Connecting-IP (design §6.1). Empty in development.
  TRUSTED_PROXY_IPS: z
    .string()
    .default('')
    .transform((value) =>
      value
        .split(',')
        .map((ip) => ip.trim())
        .filter(Boolean),
    )
    .refine((ips) => ips.every((ip) => isIP(ip) !== 0), 'must be a comma-separated list of IPs'),
});

export type Env = z.infer<typeof envSchema>;

export class InvalidEnvironmentError extends Error {
  constructor(
    readonly variables: string[],
    details: string,
  ) {
    super(`Invalid environment: ${details}`);
    this.name = 'InvalidEnvironmentError';
  }
}

export function parseEnv(source: Record<string, string | undefined>): Env {
  const result = envSchema.safeParse(source);
  if (result.success) return result.data;
  const issues = result.error.issues;
  const variables = [...new Set(issues.map((issue) => issue.path.join('.')))];
  const details = issues
    .map((issue) => {
      const missing = source[issue.path.join('.')] === undefined;
      return `${issue.path.join('.')} ${missing ? 'is not set' : `is invalid (${issue.message})`}`;
    })
    .join('; ');
  throw new InvalidEnvironmentError(variables, details);
}
