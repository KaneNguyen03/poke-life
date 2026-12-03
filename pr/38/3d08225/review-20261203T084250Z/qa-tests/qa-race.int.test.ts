import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { CatalogService } from '../../src/modules/catalog/catalog.service.js';
import { useTestSchema } from '../setup/test-schema.js';
import { cashOrder, orderOf, problemOf, startOrdersApp, type OrdersClient } from '../orders/orders-client.js';

function gate() {
  let resolve!: () => void;
  const promise = new Promise<void>((r) => { resolve = r; });
  return { promise, resolve };
}

describe('QA controlled races', () => {
  const schema = useTestSchema();
  let client: OrdersClient;
  let productId: string;
  beforeAll(async () => {
    client = await startOrdersApp(schema.prisma);
    productId = (await client.productIds())['miso-soup'] ?? '';
  });
  afterAll(async () => { await client.app.close(); });

  it('reproduces same-key second request returning CART_STALE after the first commits', async () => {
    const catalog = client.app.get(CatalogService);
    const original = catalog.productById.bind(catalog);
    const aRead = gate();
    const releaseA = gate();
    const bRead = gate();
    const releaseB = gate();
    let calls = 0;
    const spy = vi.spyOn(catalog, 'productById').mockImplementation(async (id) => {
      const n = ++calls;
      const result = await original(id);
      if (n === 1) { aRead.resolve(); await releaseA.promise; }
      if (n === 2) { bRead.resolve(); await releaseB.promise; }
      return result;
    });
    const owner = await client.user();
    const key = randomUUID();
    const body = cashOrder([{ kind: 'PRODUCT', productId, quantity: 1 }], 40_000);
    const a = client.place(owner, body, key);
    await aRead.promise;
    await schema.prisma.product.update({ where: { id: productId }, data: { priceVnd: 27_000 } });
    const b = client.place(owner, body, key);
    await bRead.promise;
    releaseA.resolve();
    const ar = await a;
    expect(ar.status).toBe(201);
    releaseB.resolve();
    const br = await b;
    spy.mockRestore();
    expect(br.status).toBe(409);
    expect(problemOf(br).code).toBe('CART_STALE');
    expect(problemOf(br).totals?.totalVnd).toBe(42_000);
    expect(orderOf(ar).totalVnd).toBe(40_000);
    const replay = await client.place(owner, body, key);
    expect(replay.status).toBe(200);
    expect(orderOf(replay).id).toBe(orderOf(ar).id);
    expect((await client.rowCounts({ userId: owner.userId })).orders).toBe(1);
    console.log('QA race: A=201 total=40000, B=409 CART_STALE total=42000 after A committed; retry B=200 original order; rows=1');
    await schema.prisma.product.update({ where: { id: productId }, data: { priceVnd: 25_000 } });
  });

  it.each(['unavailable', 'archived'] as const)('an item becomes %s after pricing but before commit; order is accepted', async (edit) => {
    const catalog = client.app.get(CatalogService);
    const original = catalog.productById.bind(catalog);
    const read = gate();
    const release = gate();
    const spy = vi.spyOn(catalog, 'productById').mockImplementation(async (id) => {
      const result = await original(id);
      read.resolve();
      await release.promise;
      return result;
    });
    const owner = await client.user();
    const body = cashOrder([{ kind: 'PRODUCT', productId, quantity: 1 }], 40_000);
    const placing = client.place(owner, body);
    await read.promise;
    await schema.prisma.product.update({ where: { id: productId }, data: edit === 'unavailable' ? { isAvailable: false } : { archivedAt: new Date() } });
    release.resolve();
    const r = await placing;
    spy.mockRestore();
    expect(r.status).toBe(201);
    expect(orderOf(r).totalVnd).toBe(40_000);
    const now = await client.place(await client.user(), body);
    expect(now.status).toBe(edit === 'unavailable' ? 409 : 400);
    console.log(`QA catalog race: edit=${edit} commits before the order transaction starts; in-flight order=201, fresh order=${now.status} ${problemOf(now).code}`);
    await schema.prisma.product.update({ where: { id: productId }, data: { isAvailable: true, archivedAt: null } });
  });
});
