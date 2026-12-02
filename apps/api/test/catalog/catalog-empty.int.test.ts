import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { useTestSchema } from '../setup/test-schema.js';
import { startCatalogApp, type CatalogClient } from './catalog-client.js';

describe('empty catalog', () => {
  const schema = useTestSchema();
  let client: CatalogClient;
  beforeAll(async () => {
    client = await startCatalogApp(schema.prisma, { seeded: false });
  });
  afterAll(async () => {
    await client.app.close();
  });
  it.each(['/ingredients', '/products', '/admin/ingredients', '/admin/products'])(
    '%s returns 200 [] [v1:C4]',
    async (path) => {
      const reply = await client.admin('GET', path);
      expect(reply.status).toBe(200);
      expect(reply.body).toEqual([]);
    },
  );
});
