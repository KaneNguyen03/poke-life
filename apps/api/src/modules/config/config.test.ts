import { spawnSync } from 'node:child_process';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { InvalidEnvironmentError, parseEnv } from './config.schema.js';

const VALID = {
  DATABASE_URL: 'postgresql://poke:poke@127.0.0.1:5432/poke',
  JWT_SECRET: 'a-test-secret-that-is-long-enough-0123',
};

describe('parseEnv', () => {
  it('parses a valid environment and applies the non-secret defaults', () => {
    expect(parseEnv(VALID)).toEqual({
      ...VALID,
      NODE_ENV: 'development',
      PORT: 3000,
      TRUSTED_PROXY_IPS: [],
      REGISTRATION_ENABLED: false,
      WEB_ORIGINS: ['http://localhost:5173'],
    });
  });

  it('splits TRUSTED_PROXY_IPS and rejects a value that is not an IP', () => {
    expect(parseEnv({ ...VALID, TRUSTED_PROXY_IPS: '172.30.0.2, ::1' }).TRUSTED_PROXY_IPS).toEqual([
      '172.30.0.2',
      '::1',
    ]);
    expect(() => parseEnv({ ...VALID, TRUSTED_PROXY_IPS: 'cloudflared' })).toThrow(
      'TRUSTED_PROXY_IPS is invalid',
    );
  });

  it('parses REGISTRATION_ENABLED and WEB_ORIGINS, and rejects a path as an origin', () => {
    const env = parseEnv({
      ...VALID,
      REGISTRATION_ENABLED: 'true',
      WEB_ORIGINS: 'https://poke.example.com, http://localhost:5173',
    });
    expect(env.REGISTRATION_ENABLED).toBe(true);
    expect(env.WEB_ORIGINS).toEqual(['https://poke.example.com', 'http://localhost:5173']);
    expect(() => parseEnv({ ...VALID, REGISTRATION_ENABLED: 'yes' })).toThrow(
      'REGISTRATION_ENABLED is invalid',
    );
    expect(() => parseEnv({ ...VALID, WEB_ORIGINS: 'https://poke.example.com/app' })).toThrow(
      'WEB_ORIGINS is invalid',
    );
  });

  it('names every missing variable', () => {
    expect(() => parseEnv({})).toThrow(
      'Invalid environment: DATABASE_URL is not set; JWT_SECRET is not set',
    );
  });

  it('names an invalid variable', () => {
    const error = (() => {
      try {
        parseEnv({ ...VALID, JWT_SECRET: 'short' });
      } catch (caught) {
        return caught;
      }
    })();
    expect(error).toBeInstanceOf(InvalidEnvironmentError);
    expect((error as InvalidEnvironmentError).variables).toEqual(['JWT_SECRET']);
  });
});

describe('booting the API', () => {
  it('exits non-zero and names JWT_SECRET when it is unset [v1:S5]', () => {
    const env: NodeJS.ProcessEnv = { ...process.env, ...VALID, PORT: '0' };
    delete env.JWT_SECRET;
    const result = spawnSync(
      process.execPath,
      [
        '--conditions=@poke-life/source',
        '--import',
        '@swc-node/register/esm-register',
        'src/main.ts',
      ],
      { cwd: resolve(import.meta.dirname, '../../..'), env, encoding: 'utf8', timeout: 30_000 },
    );
    expect(result.status).not.toBe(0);
    expect(result.status).not.toBeNull();
    expect(result.stderr + result.stdout).toContain('JWT_SECRET is not set');
  }, 30_000);
});
