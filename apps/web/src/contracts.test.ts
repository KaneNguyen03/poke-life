import { healthResponseSchema } from '@poke-life/contracts';
import { describe, expect, it } from 'vitest';

// The web parses API responses with the shared contracts; this guards that it resolves them from source.
describe('@poke-life/contracts in the web app', () => {
  it('parses the API health response', () => {
    expect(healthResponseSchema.parse({ status: 'ok' })).toEqual({ status: 'ok' });
  });
});
